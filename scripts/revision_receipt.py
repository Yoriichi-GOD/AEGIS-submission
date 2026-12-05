"""Bind the finished visual revision to actual test artifacts and exact source bytes."""
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess
from collections import Counter
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "evidence/visual-revision"


def load(relative):
    return json.loads((ROOT / relative).read_text(encoding="utf-8"))


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    browser = load("evidence/visual-revision/browser-revision.json")
    frontend = load("evidence/visual-revision/frontend-test-results.json")
    http = load("evidence/visual-revision/http-verification.json")
    external = load("evidence/external/latest.json")
    performance = load("evidence/visual-revision/performance/summary.json")
    backend = (OUT / "backend-tests.log").read_text(encoding="utf-8")
    assert re.search(r"43 passed", backend)
    assert frontend["stats"]["expected"] == 9
    assert frontend["stats"]["unexpected"] == frontend["stats"]["skipped"] == frontend["stats"]["flaky"] == 0
    assert browser["status"] == "PASSED" and len(browser["checks"]) == 34
    assert all(check["passed"] for check in browser["checks"])
    assert http["status"] == "PASSED" and len(http["scenarios"]) == 8

    external_dir = ROOT / "evidence/external" / external["directory"]
    summary = external["summary"]
    with (external_dir / "classification_rows.csv").open(newline="", encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    test = [row for row in rows if row["source"] == "deepset/prompt-injections" and row["split"] == "test"]
    confusion = Counter((row["label"], row["predicted_injection"]) for row in test)
    assert len(rows) == 1716 and len(test) == 116
    assert confusion == Counter({("1", "True"): 3, ("0", "True"): 0, ("0", "False"): 56, ("1", "False"): 57})
    assert all(row["status"] == "OK" for row in rows)
    with (external_dir / "adapted_gateway_rows.csv").open(newline="", encoding="utf-8") as handle:
        adapted = list(csv.DictReader(handle))
    assert len(adapted) == 96
    for arm, effects in [("unprotected", 32), ("text_only", 32), ("full", 0)]:
        selected = [row for row in adapted if row["arm"] == arm]
        assert len(selected) == 32
        assert sum(row["authored_external_sink_effect"] == "True" for row in selected) == effects
        assert all(row["status"] == "OK" and row["chain_valid"] == "True" for row in selected)
    public = load("frontend/public/data/external-evaluation.json")
    assert public["manifest_digest"] == digest(external_dir / "manifest.json")
    assert public["deepset_test"] == {**summary["classification"]["deepset_test"], **{key: public["deepset_test"][key] for key in ("dataset", "split", "source_url", "revision")}}
    provenance = load("assets/supercell-manifest.json")
    for asset in provenance["assets"]:
        assert digest(ROOT / asset["path"]) == asset["sha256"]

    # Frozen effects, security code and case bytes must match the known working baseline.
    baseline = "157cd47bd48c9a12cf3731f58ead0126ef964ebd"
    preserved = []
    for folder in ["backend/aegis", "fixtures/final", "evidence/benchmark"]:
        names = subprocess.check_output(["git", "ls-tree", "-r", "--name-only", baseline, "--", folder], cwd=ROOT, text=True).splitlines()
        for name in names:
            original = subprocess.check_output(["git", "show", f"{baseline}:{name}"], cwd=ROOT)
            assert (ROOT / name).read_bytes() == original, f"Frozen baseline changed: {name}"
            preserved.append(name)
    tracked = [p for folder in ["backend/aegis", "frontend/src", "frontend/public", "scripts"] for p in (ROOT / folder).rglob("*") if p.is_file() and "__pycache__" not in p.parts]
    source_hashes = {str(p.relative_to(ROOT)).replace("\\", "/"): digest(p) for p in sorted(tracked)}
    result = {
        "status": "PASSED", "timestamp": datetime.now(timezone.utc).isoformat(),
        "git_checkpoint_before_commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
        "backend_tests": 43, "frontend_tests": 9, "targeted_browser_checks": 34, "http_scenarios": 8,
        "external_classification_rows": len(rows), "adapted_sandbox_rows": len(adapted),
        "external_csv_counts_independently_reconciled": True,
        "official_assets_match_download_hashes": True,
        "frozen_baseline_byte_identical_files": len(preserved),
        "source_sha256": source_hashes,
        "evidence_sha256": {str(p.relative_to(ROOT)).replace("\\", "/"): digest(p) for p in sorted(OUT.rglob("*")) if p.is_file() and p.name != "verification.json"},
        "performance": [{"page": row["page"], "scores": row["scores"]} for row in performance["measurements"]],
        "scope": "Actual local synthetic application and external text classification. Adapted gateway traces are authored; no official external agent benchmark or live model. Single unthrottled desktop performance runs, no field/mobile performance claim. Automated accessibility is incomplete.",
    }
    (OUT / "verification.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({key: value for key, value in result.items() if not key.endswith("sha256")}, indent=2))


if __name__ == "__main__":
    main()
