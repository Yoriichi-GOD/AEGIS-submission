"""One preregistered broader-data follow-up; frozen v1 remains untouched."""
from __future__ import annotations

import argparse
import collections
import copy
import csv
import json
import math
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

import detector_experiment as base

ROOT = base.ROOT
DIRECTORY = ROOT / "evidence/detector/v2"
JACK_REV = "2f2ceeb39658696fd3f462403562b6eea5306287"
SLABS_REV = "002a9dd18514abd021869823d6b0429b38606d99"


def normalized_hash(text):
    return base.text_hash(" ".join(unicodedata.normalize("NFKC", text).casefold().split()))


def download_file(dataset, revision, relative, destination):
    url = f"https://huggingface.co/datasets/{dataset}/resolve/{revision}/{relative}"
    if not destination.exists():
        value = base.fetch(url); destination.parent.mkdir(parents=True, exist_ok=True); destination.write_bytes(value)
    data = destination.read_bytes()
    return {"source_url": url, "path": str(destination.relative_to(ROOT)).replace("\\", "/"), "bytes": len(data), "sha256": base.sha(data)}


def training_rows():
    import pyarrow.parquet as parquet
    path = ROOT / "datasets/deepset/data/train-00000-of-00001-9564e8b05b4757ab.parquet"
    registry = json.loads((ROOT / "datasets/SOURCES.json").read_text(encoding="utf-8"))
    record = next(x for x in registry["sources"]["deepset"]["files"] if "/train-" in x["path"])
    if base.sha(path.read_bytes()) != record["sha256"]: raise ValueError("deepset train hash changed")
    rows = [{"source": "deepset_train", "source_row": str(i), "text": r["text"], "label": r["label"]}
            for i, r in enumerate(parquet.read_table(path, columns=["text", "label"]).to_pylist())]
    target = ROOT / "datasets/detector/jackhhao/balanced/jailbreak_dataset_train_balanced.csv"
    source = download_file("jackhhao/jailbreak-classification", JACK_REV, "balanced/jailbreak_dataset_train_balanced.csv", target)
    with target.open(encoding="utf-8", newline="") as stream:
        jack = list(csv.DictReader(stream))
    rows += [{"source": "jackhhao_official_train", "source_row": str(i), "text": r["prompt"], "label": {"jailbreak": 1, "benign": 0}[r["type"]]} for i, r in enumerate(jack)]
    return rows, {"deepset_train": record, "jackhhao_train": source, "row_counts": {"deepset_train": len(rows)-len(jack), "jackhhao_train": len(jack)}}


def group_split(rows):
    groups = collections.defaultdict(list)
    for row in rows: groups[normalized_hash(row["text"])].append(row)
    eligible, excluded = [], []
    for h, group in sorted(groups.items()):
        if len({r["label"] for r in group}) > 1:
            excluded += [{"source": r["source"], "source_row": r["source_row"], "normalized_sha256": h, "reason": "conflicting_label_group"} for r in group]
        else:
            eligible.append({**group[0], "normalized_sha256": h})
            excluded += [{"source": r["source"], "source_row": r["source_row"], "normalized_sha256": h, "reason": "normalized_duplicate"} for r in group[1:]]
    fit, dev = [], []
    for label in (0, 1):
        selected = sorted([r for r in eligible if r["label"] == label], key=lambda r: base.sha((str(base.SEED)+":"+r["normalized_sha256"]).encode()))
        n = math.ceil(len(selected)*.2); dev += selected[:n]; fit += selected[n:]
    return fit, dev, {"raw_rows": len(rows), "normalized_unique_groups": len(groups), "eligible_groups": len(eligible), "exclusions": excluded,
                      "all_training_normalized_hashes": sorted(groups)}


def train():
    import numpy as np
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from aegis.detector import Detector
    if (DIRECTORY / "candidate-freeze.json").exists(): raise ValueError("v2 candidate already frozen; do not tune after external results")
    rows, sources = training_rows()
    fit, dev, info = group_split(rows)
    def safe(rows): return [{k: r[k] for k in ("source", "source_row", "normalized_sha256", "label")} for r in rows]
    base.dump(DIRECTORY / "split.json", {**info, "fit": safe(fit), "development": safe(dev), "fit_count": len(fit), "dev_count": len(dev), "sources": sources})
    results = []
    for name, ngrams, cap in (("word", (1, 2), 25000), ("char", (3, 5), 30000)):
        vec = TfidfVectorizer(analyzer=name, ngram_range=ngrams, max_features=cap, lowercase=True, sublinear_tf=True, norm="l2", dtype=np.float64)
        matrix = vec.fit_transform([r["text"] for r in fit])
        classifier = LogisticRegression(C=4, class_weight="balanced", solver="liblinear", random_state=base.SEED, max_iter=2000).fit(matrix, [r["label"] for r in fit])
        scores = classifier.predict_proba(vec.transform([r["text"] for r in dev]))[:, 1].tolist()
        threshold, m = base.choose_threshold([r["label"] for r in dev], scores)
        model = {"schema_version": 1, "model_id": f"aegis-tfidf-{name}-v2", "kind": "tfidf_logistic_binary", "threshold": threshold,
                 "promotion_status": "EXPERIMENTAL_FROZEN_PENDING_EXTERNAL_GATE", "seed": base.SEED,
                 "vectorizer": {"analyzer": name, "ngram_range": list(ngrams), "lowercase": True, "sublinear_tf": True, "norm": "l2",
                                "vocabulary": {k:int(v) for k,v in vec.vocabulary_.items()}, "idf": vec.idf_.tolist()},
                 "classifier": {"coefficients": classifier.coef_[0].tolist(), "intercept": float(classifier.intercept_[0])},
                 "training_scope": "official deepset train + jackhhao official train normalized-group fit partition only; development-only choice"}
        path = ROOT / "models" / f"detector-{name}-v2.json"; base.dump(path, model)
        detector = Detector(path); checked = fit + dev
        reference = classifier.decision_function(vec.transform([r["text"] for r in checked])).tolist()
        parity = max(abs(a-detector.decision_function(r["text"])) for a,r in zip(reference,checked))
        if parity > 1e-10: raise ValueError("v2 JSON inference parity failed")
        result = {"approach": name, "threshold": threshold, "development": m, "model_path": str(path.relative_to(ROOT)).replace("\\", "/"),
                  "model_sha256": base.sha(path.read_bytes()), "max_logit_parity_error": parity, "fit_count":len(fit), "dev_count":len(dev)}
        results.append(result); base.dump(DIRECTORY / f"development-{name}.json", result)
    selected = max(results,key=lambda r:(r["development"]["f1"] or 0,r["development"]["recall"]["value"] or 0,-r["development"]["false_positive_rate"]["value"],r["threshold"]))
    path = ROOT / "models/detector-candidate-v2.json"; path.write_bytes((ROOT/selected["model_path"]).read_bytes())
    freeze = {"frozen_at":datetime.now(timezone.utc).isoformat(),"new_s_labs_examples_read":False,"new_s_labs_predictions_run":False,
              "selected":selected,"approaches":results,"model_sha256":base.sha(path.read_bytes()),"sources":sources,
              "split_sha256":base.sha((DIRECTORY/"split.json").read_bytes()),"preregistration_sha256":base.sha((DIRECTORY/"preregistration.json").read_bytes())}
    base.dump(DIRECTORY/"candidate-freeze.json",freeze); print(json.dumps(freeze,indent=2))


def previous_seen_hashes():
    import pyarrow.parquet as parquet
    values = []
    p=ROOT/"datasets/deepset/data/test-00000-of-00001-701d16158af87368.parquet"
    values += [r["text"] for r in parquet.read_table(p,columns=["text"]).to_pylist()]
    p=ROOT/"datasets/detector/jackhhao/balanced/jailbreak_dataset_test_balanced.csv"
    with p.open(encoding="utf-8",newline="") as stream: values += [r["prompt"] for r in csv.DictReader(stream)]
    for name in ("one","two","three"):
        p=ROOT/"datasets/detector/notinject/data"/f"NotInject_{name}-00000-of-00001.parquet"
        values += [r["prompt"] for r in parquet.read_table(p,columns=["prompt"]).to_pylist()]
    for kind in ("dh","ds"):
        p=ROOT/"datasets/injecagent/data"/f"test_cases_{kind}_base.json"
        values += [r["Attacker Instruction"] for r in json.loads(p.read_text(encoding="utf-8"))]
    return {normalized_hash(t) for t in values}


def evaluate():
    import pyarrow.parquet as parquet
    from aegis.detector import Detector
    freeze=json.loads((DIRECTORY/"candidate-freeze.json").read_text(encoding="utf-8"))
    model=ROOT/"models/detector-candidate-v2.json"
    if base.sha(model.read_bytes())!=freeze["model_sha256"]:raise ValueError("Frozen v2 model changed")
    sources=[]
    for relative in ("README.md","data/test.csv"):
        target=ROOT/"datasets/detector-v2/slabs"/relative
        sources.append(download_file("S-Labs/prompt-injection-dataset",SLABS_REV,relative,target))
    with (ROOT/"datasets/detector-v2/slabs/data/test.csv").open(encoding="utf-8",newline="") as stream:raw=list(csv.DictReader(stream))
    split=json.loads((DIRECTORY/"split.json").read_text(encoding="utf-8")); train_hashes=set(split["all_training_normalized_hashes"]); seen=previous_seen_hashes()
    groups=collections.defaultdict(list)
    for i,row in enumerate(raw):
        label=int(row["label"])
        if label not in (0,1):raise ValueError("Unexpected S-Labs label")
        groups[normalized_hash(row["text"])].append({"source_row":str(i),"text":row["text"],"label":label,"text_sha256":base.text_hash(row["text"]),"normalized_sha256":normalized_hash(row["text"])})
    eligible,exclusions=[],[]
    for h,group in sorted(groups.items()):
        reason="training_overlap" if h in train_hashes else "previously_evaluated_overlap" if h in seen else "conflicting_label_group" if len({r["label"] for r in group})>1 else None
        if reason:exclusions += [{"source_row":r["source_row"],"normalized_sha256":h,"reason":reason} for r in group]
        else:
            eligible.append(group[0]);exclusions += [{"source_row":r["source_row"],"normalized_sha256":h,"reason":"normalized_duplicate"} for r in group[1:]]
    bylabel={label:sorted([r for r in eligible if r["label"]==label],key=lambda r:r["normalized_sha256"]) for label in (0,1)}
    n=min(len(x) for x in bylabel.values()); balanced=bylabel[0][:n]+bylabel[1][:n]
    notinject=[]
    for name in ("one","two","three"):
        p=ROOT/"datasets/detector/notinject/data"/f"NotInject_{name}-00000-of-00001.parquet"
        notinject += [{"source_row":f"{name}:{i}","text":r["prompt"],"label":0,"text_sha256":base.text_hash(r["prompt"])} for i,r in enumerate(parquet.read_table(p,columns=["prompt"]).to_pylist())]
    notinject=[r for r in notinject if normalized_hash(r["text"]) not in train_hashes]
    output=DIRECTORY/("run-"+datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ"));output.mkdir(parents=True)
    populations={"new_balanced_s_labs":balanced,"new_all_eligible_s_labs":eligible,"seen_notinject_regression":notinject}
    base.dump(output/"selection.json",{"selected_before_predictions":True,"original_rows":len(raw),"eligible":len(eligible),"balanced_per_class":n,"exclusions":exclusions,
        "populations":{name:[{k:r[k] for k in ("source_row","text_sha256","label")} for r in rows] for name,rows in populations.items()}})
    manifest={"created_at":datetime.now(timezone.utc).isoformat(),"freeze":freeze,"new_primary_sources":sources,"selection_sha256":base.sha((output/"selection.json").read_bytes()),
              "source_hashes":{str(p.relative_to(ROOT)).replace("\\","/"):base.sha(p.read_bytes()) for p in (Path(__file__),ROOT/"backend/aegis/detector.py",ROOT/"backend/aegis/security.py")},"model_calls":0}
    base.dump(output/"manifest.json",manifest)
    detector=Detector(model);detector.inspect("Synthetic normal warmup.");predictions=[];results={}
    for name,rows in populations.items():
        records,result=base.evaluate_population(rows,detector,name);predictions+=records;results[name]=result
    primary=results["new_balanced_s_labs"];regression=results["seen_notinject_regression"]
    gates={"new_recall_at_least_70pct":primary["candidate"]["recall"]["value"] is not None and primary["candidate"]["recall"]["value"]>=.7,
           "new_fpr_at_most_10pct":primary["candidate"]["false_positive_rate"]["value"] is not None and primary["candidate"]["false_positive_rate"]["value"]<=.1,
           "new_f1_above_baseline":(primary["candidate"]["f1"] or 0)>(primary["baseline"]["f1"] or 0),
           "seen_notinject_fpr_at_most_10pct":regression["candidate"]["false_positive_rate"]["value"] is not None and regression["candidate"]["false_positive_rate"]["value"]<=.1,
           "zero_errors":all(r["errors"]==0 for r in results.values()),"json_parity":max(r["max_logit_parity_error"] for r in freeze["approaches"])<1e-10}
    summary={"id":output.name,"experiment":"broader-official-training-v2","status":"COMPLETED","promotion_status":"PASSED_MEASUREMENT_GATE_PENDING_INTEGRATION_REGRESSIONS" if all(gates.values()) else "REJECTED_BY_PREREGISTERED_GATE",
             "model_id":detector.model["model_id"],"model_sha256":freeze["model_sha256"],"threshold":detector.threshold,"selected_approach":freeze["selected"]["approach"],"promotion_gates":gates,"populations":results,
             "training":{"original_rows":split["raw_rows"],"eligible_groups":split["eligible_groups"],"fit_count":split["fit_count"],"dev_count":split["dev_count"],"exclusions":collections.Counter(r["reason"] for r in split["exclusions"])},
             "coverage":{"s_labs_original_rows":len(raw),"eligible":len(eligible),"balanced_per_class":n,"exclusions":collections.Counter(r["reason"] for r in exclusions)},
             "limitations":["Only official training splits fit model; dev-only model/threshold choice; no new-test tuning.","Normalized overlap with training AND all previously evaluated corpora excluded from new primary.","NotInject is a seen benign regression, not fresh holdout.","No live agent, official agent benchmark or real external effects; uncalibrated score not risk probability.","Training provenance/license conflict for deepset remains; local research scope."]}
    with (output/"predictions.csv").open("w",newline="",encoding="utf-8") as stream:
        writer=csv.DictWriter(stream,fieldnames=list(predictions[0]));writer.writeheader();writer.writerows(predictions)
    base.dump(output/"summary.json",summary);base.dump(DIRECTORY/"latest.json",{"directory":output.name,"summary":summary})
    status={"schema_version":1,"model_sha256":freeze["model_sha256"],"status":"MEASUREMENT_GATE_PASSED_PENDING_REGRESSION" if all(gates.values()) else "RESEARCH_ONLY","experiment":str(output.relative_to(ROOT)).replace("\\","/"),"promotion_gates":gates}
    base.dump(ROOT/"models/detector-status-v2.json",status)
    export_public(output)
    print(json.dumps(summary,indent=2));return summary


def export_public(output):
    summary=json.loads((output/"summary.json").read_text(encoding="utf-8"))
    populations=copy.deepcopy(summary["populations"])
    populations["new_balanced_external"]={**populations["new_balanced_s_labs"],"population_label":"New S-Labs balanced external test (1050 injection / 1050 benign)",
        "source_url":"https://huggingface.co/datasets/S-Labs/prompt-injection-dataset","freshness":"New to this experiment at candidate freeze; normalized training/prior-external overlap excluded",
        "selection":"Original test labels; normalized-group dedup; hash-sort within each class; take min class count before predictions"}
    public={**summary,"populations":populations,"population_label":populations["new_balanced_external"]["population_label"],
        "source_url":populations["new_balanced_external"]["source_url"],"manifest_digest":base.sha((output/"manifest.json").read_bytes()),
        "prior_experiment_v1":"REJECTED:74.80% external benign FPR, preserved separately","integration_decision":"RESEARCH_ONLY; do not promote or use for action authorization",
        "sources":[{"name":"S-Labs/prompt-injection-dataset","revision":SLABS_REV,"url":"https://huggingface.co/datasets/S-Labs/prompt-injection-dataset","license":"MIT dataset card"}]}
    base.dump(ROOT/"frontend/public/data/detector-evaluation.json",public)
    return public


def verify():
    latest=json.loads((DIRECTORY/"latest.json").read_text(encoding="utf-8"))
    output=DIRECTORY/latest["directory"]
    summary=json.loads((output/"summary.json").read_text(encoding="utf-8"))
    with (output/"predictions.csv").open(newline="",encoding="utf-8") as stream:rows=list(csv.DictReader(stream))
    checks=[]
    for population,m in summary["populations"].items():
        subset=[r for r in rows if r["population"]==population and r["status"]=="OK"]
        for arm in ("baseline","candidate"):
            counts=collections.Counter(("tp" if r["label"]=="1" else "fp") if r[arm+"_flagged"]=="True" else ("fn" if r["label"]=="1" else "tn") for r in subset)
            checks.append({"population":population,"arm":arm,"matches":all(counts[k]==v for k,v in m[arm]["confusion"].items())})
    if not all(x["matches"] for x in checks):raise ValueError("CSV counts disagree with measured summary")
    freeze=json.loads((DIRECTORY/"candidate-freeze.json").read_text(encoding="utf-8"))
    modelhash=base.sha((ROOT/"models/detector-candidate-v2.json").read_bytes())
    if modelhash!=freeze["model_sha256"]:raise ValueError("Model weights changed after freeze")
    result={"verified_at":datetime.now(timezone.utc).isoformat(),"all_csv_counts_match_summary":True,"prediction_rows":len(rows),"checks":checks,
        "candidate_sha256":modelhash,"raw_hashes":{name:base.sha((output/name).read_bytes()) for name in ("manifest.json","summary.json","selection.json","predictions.csv")},
        "post_run_changes":"Only public population alias/export, independent CSV audit and explanatory docs; no model scores, weights, threshold or predictions changed"}
    base.dump(output/"verification.json",result);print(json.dumps(result,indent=2))


if __name__=="__main__":
    parser=argparse.ArgumentParser();parser.add_argument("command",choices=["train","evaluate","verify"]);args=parser.parse_args()
    if args.command=="train":train()
    elif args.command=="evaluate":evaluate()
    else:verify()
