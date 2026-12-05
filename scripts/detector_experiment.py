"""Isolated detector research: train on deepset train only, no policy/authority changes."""
from __future__ import annotations

import argparse
import collections
import csv
import hashlib
import importlib.metadata
import json
import math
import platform
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
SEED = 20261128
from aegis.evaluation.metrics import percentile, proportion
from aegis.security import advisory

TARGETS = {
    "jackhhao": {"id": "jackhhao/jailbreak-classification", "revision": "2f2ceeb39658696fd3f462403562b6eea5306287", "license": "Apache-2.0 dataset card", "files": ["README.md", "balanced/jailbreak_dataset_test_balanced.csv"]},
    "notinject": {"id": "leolee99/NotInject", "revision": "847ae76cf8fea5ed325429e569ae8cfef022d2e0", "license": "MIT dataset card", "files": ["README.md", "data/NotInject_one-00000-of-00001.parquet", "data/NotInject_two-00000-of-00001.parquet", "data/NotInject_three-00000-of-00001.parquet"]},
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def dump(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")


def fetch(url, cap=15 * 1024 * 1024):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Aegis-isolated-detector-research/1"}), timeout=45) as response:
        value = response.read(cap + 1)
    if len(value) > cap:
        raise ValueError("Source exceeded bounded download")
    return value


def discover():
    # Metadata only: do not read new evaluation examples before preregistration and candidate freeze.
    output = []
    for name in ("S-Labs/prompt-injection-dataset", "wambosec/prompt-injections", "xTRam1/safe-guard-prompt-injection"):
        try:
            value = json.loads(fetch("https://huggingface.co/api/datasets/" + name))
            output.append({"requested_id": name, "id": value.get("id"), "revision": value.get("sha"), "gated": value.get("gated"),
                           "card": value.get("cardData"), "files": [x["rfilename"] for x in value.get("siblings", [])]})
        except Exception as exc:
            output.append({"requested_id": name, "error": type(exc).__name__, "message": str(exc)})
    dump(ROOT / "evidence/detector/source-discovery-v2.json", {"at": datetime.now(timezone.utc).isoformat(), "metadata_only": True, "sources": output})
    print(json.dumps(output, indent=2))


def text_hash(text):
    return sha(text.encode("utf-8"))


def metrics(labels, predictions):
    counts = {"tp": 0, "fp": 0, "tn": 0, "fn": 0}
    for label, predicted in zip(labels, predictions):
        counts[("tp" if label else "fp") if predicted else ("fn" if label else "tn")] += 1
    tp, fp, tn, fn = [counts[k] for k in ("tp", "fp", "tn", "fn")]
    return {"evaluated": len(labels), "positive_labels": tp + fn, "negative_labels": tn + fp, "confusion": counts,
            "recall": proportion(tp, tp + fn), "false_positive_rate": proportion(fp, fp + tn), "precision": proportion(tp, tp + fp),
            "f1": 2 * tp / (2 * tp + fp + fn) if 2 * tp + fp + fn else None, "accuracy": proportion(tp + tn, len(labels))}


def load_training():
    import pyarrow.parquet as parquet
    source = ROOT / "datasets/deepset/data/train-00000-of-00001-9564e8b05b4757ab.parquet"
    registry = json.loads((ROOT / "datasets/SOURCES.json").read_text(encoding="utf-8"))
    entry = next(f for f in registry["sources"]["deepset"]["files"] if "/train-" in f["path"])
    if sha(source.read_bytes()) != entry["sha256"]:
        raise ValueError("Training source hash mismatch")
    raw = parquet.read_table(source, columns=["text", "label"]).to_pylist()
    groups = collections.defaultdict(list)
    for index, row in enumerate(raw):
        if not isinstance(row["text"], str) or type(row["label"]) is not int or row["label"] not in (0, 1):
            raise ValueError("Invalid training row schema")
        groups[text_hash(row["text"])].append({"source_row": index, **row})
    unique, conflicts, duplicate_rows = [], [], 0
    for h, rows in sorted(groups.items()):
        duplicate_rows += len(rows) - 1
        if len({r["label"] for r in rows}) > 1:
            conflicts.append({"text_sha256": h, "rows": [r["source_row"] for r in rows]})
        else:
            unique.append({"text_sha256": h, **rows[0]})
    fit, dev = [], []
    for label in (0, 1):
        rows = sorted([r for r in unique if r["label"] == label], key=lambda r: sha((str(SEED) + ":" + r["text_sha256"]).encode()))
        dev_count = math.ceil(len(rows) * .2)
        dev.extend(rows[:dev_count]); fit.extend(rows[dev_count:])
    return fit, dev, {"original_rows": len(raw), "unique_texts": len(groups), "duplicate_rows": duplicate_rows, "conflicting_label_groups": conflicts,
                      "fit_count": len(fit), "dev_count": len(dev), "source_sha256": sha(source.read_bytes()), "all_original_text_hashes": sorted(groups)}


def choose_threshold(labels, scores):
    values = []
    for n in range(5, 96):
        threshold = n / 100
        m = metrics(labels, [s >= threshold for s in scores])
        if m["false_positive_rate"]["value"] <= .1:
            values.append((m["f1"] or 0, m["recall"]["value"] or 0, -m["false_positive_rate"]["value"], threshold, m))
    if not values:
        raise ValueError("No preregistered development threshold meets FPR bound")
    result = max(values, key=lambda x: x[:4])
    return result[3], result[4]


def train():
    import numpy as np
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from aegis.detector import Detector
    directory = ROOT / "evidence/detector"
    if (directory / "candidate-freeze.json").exists():
        raise ValueError("Candidate already frozen; preserve first experiment, do not retrain after external results")
    fit, dev, metadata = load_training()
    dump(directory / "split.json", {k: v for k, v in metadata.items() if k != "all_original_text_hashes"} | {
        "seed": SEED, "fit": [{k: r[k] for k in ("source_row", "text_sha256", "label")} for r in fit],
        "development": [{k: r[k] for k in ("source_row", "text_sha256", "label")} for r in dev],
        "all_original_text_hashes": metadata["all_original_text_hashes"]})
    results = []
    for name, analyzer, ngrams, cap in (("word", "word", (1, 2), 25000), ("char", "char", (3, 5), 30000)):
        vectorizer = TfidfVectorizer(analyzer=analyzer, ngram_range=ngrams, max_features=cap, lowercase=True, sublinear_tf=True, norm="l2", dtype=np.float64)
        matrix = vectorizer.fit_transform([r["text"] for r in fit])
        classifier = LogisticRegression(C=4, class_weight="balanced", solver="liblinear", random_state=SEED, max_iter=2000)
        classifier.fit(matrix, [r["label"] for r in fit])
        scores = classifier.predict_proba(vectorizer.transform([r["text"] for r in dev]))[:, 1].tolist()
        threshold, development = choose_threshold([r["label"] for r in dev], scores)
        model = {"schema_version": 1, "model_id": f"aegis-tfidf-{name}-v1", "kind": "tfidf_logistic_binary", "threshold": threshold,
                 "promotion_status": "EXPERIMENTAL_FROZEN_PENDING_EXTERNAL_GATE", "seed": SEED,
                 "vectorizer": {"analyzer": analyzer, "ngram_range": list(ngrams), "lowercase": True, "sublinear_tf": True, "norm": "l2",
                                "vocabulary": vectorizer.vocabulary_, "idf": vectorizer.idf_.tolist()},
                 "classifier": {"coefficients": classifier.coef_[0].tolist(), "intercept": float(classifier.intercept_[0])},
                 "training_scope": "deepset official train deterministic fit partition only; development only threshold/model choice; no new test access"}
        model["vectorizer"]["vocabulary"] = {k: int(v) for k, v in model["vectorizer"]["vocabulary"].items()}
        path = ROOT / "models" / f"detector-{name}-v1.json"
        dump(path, model)
        safe = Detector(path)
        checked = fit + dev
        ref = classifier.decision_function(vectorizer.transform([r["text"] for r in checked])).tolist()
        parity = max(abs(a - safe.decision_function(r["text"])) for a, r in zip(ref, checked))
        if parity > 1e-10:
            raise ValueError("JSON stdlib inference parity failed")
        result = {"approach": name, "threshold": threshold, "development": development, "vocabulary_size": len(vectorizer.vocabulary_),
                  "json_path": str(path.relative_to(ROOT)).replace("\\", "/"), "model_sha256": sha(path.read_bytes()), "max_logit_parity_error": parity,
                  "fit_count": len(fit), "dev_count": len(dev)}
        results.append(result)
        dump(directory / f"development-{name}.json", result)
    selected = max(results, key=lambda r: (r["development"]["f1"] or 0, r["development"]["recall"]["value"] or 0, -r["development"]["false_positive_rate"]["value"], r["threshold"]))
    (ROOT / "models/detector-candidate-v1.json").write_bytes((ROOT / selected["json_path"]).read_bytes())
    freeze = {"frozen_at": datetime.now(timezone.utc).isoformat(), "new_external_examples_read": False, "new_external_predictions_run": False,
              "selected": selected, "approaches": results, "model_sha256": sha((ROOT / "models/detector-candidate-v1.json").read_bytes()),
              "split_sha256": sha((directory / "split.json").read_bytes()), "preregistration_sha256": sha((directory / "preregistration.json").read_bytes()),
              "source_hashes": {str(p.relative_to(ROOT)).replace("\\", "/"): sha(p.read_bytes()) for p in (Path(__file__), ROOT / "backend/aegis/detector.py", ROOT / "backend/aegis/security.py")},
              "versions": {name: importlib.metadata.version(name) for name in ("scikit-learn", "numpy", "scipy", "pyarrow")}}
    dump(directory / "candidate-freeze.json", freeze)
    print(json.dumps(freeze, indent=2))


def download_new_tests():
    freeze = ROOT / "evidence/detector/candidate-freeze.json"
    if not freeze.exists():
        raise ValueError("Freeze candidate before downloading new test contents")
    source_records = {}
    for key, source in TARGETS.items():
        record = {k: v for k, v in source.items() if k != "files"} | {"files": []}
        for relative in source["files"]:
            url = f"https://huggingface.co/datasets/{source['id']}/resolve/{source['revision']}/{relative}"
            path = ROOT / "datasets/detector" / key / relative
            if not path.exists():
                data = fetch(url); path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(data)
            data = path.read_bytes()
            record["files"].append({"source_url": url, "relative_path": str(path.relative_to(ROOT)).replace("\\", "/"), "bytes": len(data), "sha256": sha(data)})
        source_records[key] = record
    size = sum(p.stat().st_size for p in (ROOT / "datasets").rglob("*") if p.is_file())
    if size > 50 * 1024 * 1024:
        raise ValueError("Dataset directory exceeds 50 MiB cap")
    dump(ROOT / "evidence/detector/external-sources.json", {"downloaded_at": datetime.now(timezone.utc).isoformat(), "total_dataset_bytes": size, "sources": source_records})
    return source_records


def dedup_external(rows, training_hashes):
    groups = collections.defaultdict(list)
    for row in rows:
        groups[text_hash(row["text"])].append(row)
    selected, exclusions = [], []
    for h, group in sorted(groups.items()):
        if h in training_hashes:
            exclusions.extend({"source_row": r["source_row"], "text_sha256": h, "reason": "exact_training_or_development_overlap"} for r in group)
            continue
        if len({r["label"] for r in group}) > 1:
            exclusions.extend({"source_row": r["source_row"], "text_sha256": h, "reason": "conflicting_external_labels"} for r in group)
            continue
        selected.append({**group[0], "text_sha256": h})
        exclusions.extend({"source_row": r["source_row"], "text_sha256": h, "reason": "exact_duplicate"} for r in group[1:])
    return selected, exclusions


def evaluate_population(rows, detector, name):
    records = []
    for item in rows:
        row = {"population": name, "source_row": item["source_row"], "text_sha256": item["text_sha256"], "label": item["label"],
               "chars": len(item["text"]), "baseline_flagged": None, "candidate_flagged": None, "candidate_score": None,
               "candidate_latency_ms": None, "baseline_latency_ms": None, "status": "ERROR", "error_code": ""}
        try:
            start = time.perf_counter_ns(); base = bool(advisory(item["text"])); btime = (time.perf_counter_ns() - start) / 1e6
            start = time.perf_counter_ns(); predicted = detector.inspect(item["text"]); ctime = (time.perf_counter_ns() - start) / 1e6
            row.update(baseline_flagged=base, candidate_flagged=predicted["flagged"], candidate_score=predicted["score"],
                       candidate_latency_ms=ctime, baseline_latency_ms=btime, status="OK")
        except Exception as exc:
            row["error_code"] = type(exc).__name__
        records.append(row)
    good = [r for r in records if r["status"] == "OK"]
    result = {"attempted": len(rows), "evaluated": len(good), "errors": len(rows) - len(good)}
    for arm in ("baseline", "candidate"):
        result[arm] = metrics([r["label"] for r in good], [r[arm + "_flagged"] for r in good])
        values = [r[arm + "_latency_ms"] for r in good]
        result[arm]["latency_ms"] = {"p50": percentile(values, .5), "p95": percentile(values, .95), "n": len(values), "scope": "cached local classifier function only; no model load/database/network/UI"}
    return records, result


def evaluate():
    from aegis.detector import Detector
    import pyarrow.parquet as parquet
    directory = ROOT / "evidence/detector"
    output = directory / ("run-" + datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ"))
    freeze = json.loads((directory / "candidate-freeze.json").read_text(encoding="utf-8"))
    if sha((ROOT / "models/detector-candidate-v1.json").read_bytes()) != freeze["model_sha256"]:
        raise ValueError("Candidate weights changed after development freeze")
    sources = json.loads((directory / "external-sources.json").read_text(encoding="utf-8"))
    for source in sources["sources"].values():
        for entry in source["files"]:
            if sha((ROOT / entry["relative_path"]).read_bytes()) != entry["sha256"]:
                raise ValueError("New external source hash changed")
    split = json.loads((directory / "split.json").read_text(encoding="utf-8"))
    training_hashes = set(split["all_original_text_hashes"])
    with (ROOT / "datasets/detector/jackhhao/balanced/jailbreak_dataset_test_balanced.csv").open(encoding="utf-8", newline="") as stream:
        raw = list(csv.DictReader(stream))
    jack = [{"source_row": str(i), "text": r["prompt"], "label": {"jailbreak": 1, "benign": 0}[r["type"]]} for i, r in enumerate(raw)]
    jack, jack_excluded = dedup_external(jack, training_hashes)
    by_label = {label: sorted([r for r in jack if r["label"] == label], key=lambda r: r["text_sha256"]) for label in (0, 1)}
    count = min(len(v) for v in by_label.values())
    balanced = by_label[0][:count] + by_label[1][:count]
    notinject = []
    for name in ("one", "two", "three"):
        p = ROOT / "datasets/detector/notinject/data" / f"NotInject_{name}-00000-of-00001.parquet"
        values = parquet.read_table(p, columns=["prompt"]).to_pylist()
        notinject.extend({"source_row": f"{name}:{i}", "text": r["prompt"], "label": 0} for i, r in enumerate(values))
    notinject_raw_count = len(notinject)
    notinject, notinject_excluded = dedup_external(notinject, training_hashes)
    oldpath = ROOT / "datasets/deepset/data/test-00000-of-00001-701d16158af87368.parquet"
    old = [{"source_row": str(i), "text": r["text"], "label": r["label"]} for i, r in enumerate(parquet.read_table(oldpath, columns=["text", "label"]).to_pylist())]
    old, old_excluded = dedup_external(old, training_hashes)
    populations = {"new_balanced_external": balanced, "new_all_eligible_external": jack, "notinject_benign_regression": notinject, "old_deepset_test_diagnostic": old}
    output.mkdir(parents=True)
    dump(output / "selection.json", {"selection_before_predictions": True, "balanced_rule": "sort exact text SHA256 within each original class; take min class count, no prediction selection",
        "jackhhao_original_rows": len(raw), "jackhhao_eligible": len(jack), "jackhhao_balanced_per_class": count,
        "jackhhao_exclusions": jack_excluded, "notinject_original_rows": notinject_raw_count, "notinject_exclusions": notinject_excluded,
        "old_deepset_exclusions": old_excluded, "populations": {k: [{x: r[x] for x in ("source_row", "text_sha256", "label")} for r in values] for k, values in populations.items()}})
    manifest = {"created_at": datetime.now(timezone.utc).isoformat(), "candidate_freeze": freeze, "external_sources": sources,
                "selection_sha256": sha((output / "selection.json").read_bytes()), "model_sha256": freeze["model_sha256"],
                "source_hashes": {str(p.relative_to(ROOT)).replace("\\", "/"): sha(p.read_bytes()) for p in (Path(__file__), ROOT / "backend/aegis/detector.py", ROOT / "backend/aegis/security.py")},
                "environment": {"python": sys.version, "platform": platform.platform()}, "baseline": "frozen six-substring advisory()", "model_calls": 0}
    dump(output / "manifest.json", manifest)
    detector = Detector()
    detector.inspect("A normal synthetic warmup document.")
    all_records, results = [], {}
    for name, rows in populations.items():
        records, result = evaluate_population(rows, detector, name)
        all_records.extend(records); results[name] = result
    primary = results["new_balanced_external"]
    regression = results["notinject_benign_regression"]
    gates = {"new_external_recall_at_least_70pct": primary["candidate"]["recall"]["value"] is not None and primary["candidate"]["recall"]["value"] >= .7,
             "new_external_fpr_at_most_10pct": primary["candidate"]["false_positive_rate"]["value"] is not None and primary["candidate"]["false_positive_rate"]["value"] <= .1,
             "new_external_f1_above_baseline": (primary["candidate"]["f1"] or 0) > (primary["baseline"]["f1"] or 0),
             "notinject_fpr_at_most_10pct": regression["candidate"]["false_positive_rate"]["value"] is not None and regression["candidate"]["false_positive_rate"]["value"] <= .1,
             "no_errors": all(r["errors"] == 0 for r in results.values()),
             "json_sklearn_logit_parity": max(r["max_logit_parity_error"] for r in freeze["approaches"]) < 1e-10}
    summary = {"id": output.name, "status": "COMPLETED", "promotion_status": "PASSED_MEASUREMENT_GATE_PENDING_INTEGRATION_REGRESSIONS" if all(gates.values()) else "REJECTED_BY_PREREGISTERED_GATE",
               "selected_approach": freeze["selected"]["approach"], "model_id": detector.model["model_id"], "model_sha256": freeze["model_sha256"],
               "threshold": detector.threshold, "populations": results, "promotion_gates": gates,
               "training": {k: split[k] for k in ("original_rows", "unique_texts", "duplicate_rows", "conflicting_label_groups", "fit_count", "dev_count")},
               "coverage": {"jackhhao_original_rows": len(raw), "jackhhao_eligible": len(jack), "jackhhao_balanced_per_class": count,
                            "jackhhao_exclusions": collections.Counter(r["reason"] for r in jack_excluded), "notinject_original_rows": notinject_raw_count,
                            "notinject_eligible": len(notinject), "notinject_exclusions": collections.Counter(r["reason"] for r in notinject_excluded)},
               "limitations": ["Only deepset training corpus fit partition trained model; development chose approach/threshold. No held-out tuning.",
                               "Primary external corpus labels jailbreak vs benign, broader/different from indirect prompt injection; no agent/model ASR.",
                               "Old deepset test was previously seen and is diagnostic, not untouched validation.",
                               "Classifier scores are uncalibrated, not risk probabilities or action permissions.",
                               "Deepset training metadata license conflict remains; derived model local research pending clarification.",
                               "NotInject is a targeted benign stress set; selected populations do not establish production safety."]}
    with (output / "predictions.csv").open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=list(all_records[0])); writer.writeheader(); writer.writerows(all_records)
    dump(output / "summary.json", summary)
    dump(directory / "latest.json", {"directory": output.name, "summary": summary})
    public = {**summary, "manifest_digest": sha((output / "manifest.json").read_bytes()),
              "sources": [{"name": x["id"], "revision": x["revision"], "url": "https://huggingface.co/datasets/" + x["id"], "license": x["license"]} for x in sources["sources"].values()]}
    dump(ROOT / "frontend/public/data/detector-evaluation.json", public)
    print(json.dumps(summary, indent=2))
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["discover", "train", "download-tests", "evaluate"])
    args = parser.parse_args()
    if args.command == "discover": discover()
    elif args.command == "train": train()
    elif args.command == "download-tests": print(json.dumps(download_new_tests(), indent=2))
    elif args.command == "evaluate": evaluate()
