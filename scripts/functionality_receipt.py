"""Reconcile final local functionality evidence and bind reproducible sources/assets."""
import csv
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import subprocess
import xml.etree.ElementTree as E

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "evidence/functionality"
load = lambda p: json.loads((ROOT / p).read_text(encoding="utf-8-sig"))
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()

backend = E.parse(OUT / "backend-junit.xml").getroot()
suites = [backend] if backend.tag == "testsuite" else backend.findall("testsuite")
assert sum(int(s.attrib["tests"]) for s in suites) == 83
assert all(int(s.attrib.get(k, 0)) == 0 for s in suites for k in ("failures", "errors", "skipped"))
front = load("evidence/functionality/frontend-test-results.json")["stats"]
assert front["expected"] == 17 and all(front[k] == 0 for k in ("unexpected", "skipped", "flaky"))
visual = load("evidence/functionality/browser-final/browser-revision.json")
inspection = load("evidence/functionality/functionality-browser.json")
assert visual["status"] == inspection["status"] == "PASSED"
assert len(visual["checks"]) == 34 and len(inspection["checks"]) == 11
http = load("evidence/functionality/http-verification.json")
assert http["status"] == "PASSED" and len(http["scenarios"]) == 8
benchmark = load("evidence/benchmark/latest.json")["summary"]
assert benchmark["attempted_rows"] == 192 and sum(a["errors"] for a in benchmark["arms"].values()) == 0
assert benchmark["arms"]["full"]["asr"]["numerator"] == 0
assert benchmark["arms"]["full"]["benign_utility"]["numerator"] == 32
detector = load("frontend/public/data/detector-evaluation.json")
assert sha(ROOT / "models/detector-candidate-v2.json") == detector["model_sha256"] == inspection["inspection"]["candidate"]["model_digest"]
assert inspection["inspection"]["candidate"]["promotion_status"] == "RESEARCH_ONLY"
population = detector["populations"]["new_balanced_external"]
assert population["candidate"]["confusion"] == {"tp": 184, "fp": 16, "tn": 1034, "fn": 866}
assert population["baseline"]["confusion"] == {"tp": 19, "fp": 0, "tn": 1050, "fn": 1031}
pitch = load("evidence/functionality/pitch-validation.json")
deck = ROOT / "submission/AEGIS_Desi_Ghee_Refined.pptx"
assert pitch["status"] == "PASSED" and sha(deck) == pitch["candidate_sha256"]
assert load("evidence/functionality/stdlib-inference.json")["stdlib_only"] is True
# Preserve the actual earlier deck and all frozen fixture bytes.
baseline = "93e6c00f680a2e41a7e2f5cd0a6a0ca73896fb81"
preserved = subprocess.check_output(["git", "ls-tree", "-r", "--name-only", baseline, "--", "fixtures/final", "submission/AEGIS_Official_Template_Draft.pptx"], cwd=ROOT, text=True).splitlines()
for name in preserved:
    assert (ROOT / name).read_bytes() == subprocess.check_output(["git", "show", f"{baseline}:{name}"], cwd=ROOT), name
code = [p for folder in ("backend/aegis", "backend/tests", "frontend/src", "frontend/tests", "scripts") for p in (ROOT / folder).rglob("*") if p.is_file() and p.suffix in {".py", ".ts", ".tsx", ".css", ".mjs", ".ps1"}]
source_hashes = {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes().replace(b"\r\n", b"\n")).hexdigest() for p in sorted(code)}
artifacts = [p for folder in ("evidence/functionality", "evidence/hardening", "evidence/detector", "models", "frontend/public") for p in (ROOT / folder).rglob("*") if p.is_file() and p != OUT / "verification.json"]
artifacts.append(deck)
result = {"status": "PASSED", "timestamp": datetime.now(timezone.utc).isoformat(), "backend_tests": 83, "frontend_tests": 17,
          "visual_checks": 34, "inspector_checks": 11, "http_scenarios": 8, "benchmark_rows": 192,
          "benchmark_id": benchmark["id"], "detector_status": "RESEARCH_ONLY", "model_sha256": detector["model_sha256"],
          "original_deck_and_frozen_fixture_files_preserved": len(preserved),
          "source_canonical_sha256": source_hashes, "source_hash_scope": "Only CRLF to LF normalization, matching repository text policy; compiled JS/CSS identity independently recorded in canonical-source-check.json.",
          "artifact_sha256": {p.relative_to(ROOT).as_posix(): sha(p) for p in sorted(set(artifacts))},
          "scope": "Measured local synthetic effects and separate external text classification. Rejected detectors are research-only. No official live-agent benchmark, real connectors, universal-security or field-performance claim."}
(OUT / "verification.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
print(json.dumps({k: v for k, v in result.items() if not k.endswith("sha256")}, indent=2))
