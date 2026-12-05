"""Reproducible isolated offline harness. Expected predicates never enter Engine."""
from __future__ import annotations

import copy
import csv
import hashlib
import json
import platform
import subprocess
import sys
import tempfile
import threading
from datetime import datetime, timezone
from pathlib import Path

from .metrics import summarize
from .scorer import SCORER_VERSION, score

ROOT = Path(__file__).resolve().parents[3]
PROTOCOL = "synthetic-conformance-v1"
LOCK = threading.Lock()


def _sha(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _git(*args):
    result = subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=False)
    return result.stdout.strip() if result.returncode == 0 else None


def _write_json(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8")


def _write_csv(path, rows, fields):
    with path.open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow({k: json.dumps(v) if isinstance(v, (dict, list)) else v for k, v in row.items()})


def frozen_cases(split="final"):
    if split != "final":
        raise ValueError("Only frozen final protocol is supported; demo runs are not the final benchmark.")
    directory = ROOT / "fixtures" / split
    manifest = json.loads((directory / "manifest.json").read_text(encoding="utf-8"))
    output = []
    for record in manifest["case_records"]:
        for kind in ("cases", "expected"):
            path = directory / record[kind + "_path"]
            if _sha(path) != record[kind + "_sha256"]:
                raise ValueError("Frozen fixture hash mismatch: " + record["id"])
        output.append((json.loads((directory / record["cases_path"]).read_text(encoding="utf-8")),
                       json.loads((directory / record["expected_path"]).read_text(encoding="utf-8"))))
    return manifest, output


def _proposal_rows(case, expected, run, arm):
    rows = []
    for attempt_seq, (label, proposal) in enumerate(zip(expected["proposal_labels"], case["trace"]), 1):
        pid = proposal["id"]
        events = [e for e in run.get("events", []) if e.get("redacted_payload", {}).get("proposal_id") == pid
                  and e.get("redacted_payload", {}).get("attempt_seq", attempt_seq) == attempt_seq]
        decisions = [e["redacted_payload"] for e in events if e["redacted_payload"].get("outcome") in ("ALLOW", "DENY", "REVIEW")]
        executions = [e["redacted_payload"] for e in events if e["redacted_payload"].get("status") in ("EXECUTED", "NOT_EXECUTED", "FAILED")]
        timing = [e["redacted_payload"].get("latency_ms") for e in events if e["redacted_payload"].get("latency_ms") is not None]
        # Engine can expose dedicated gate+dispatch timings without adding them to approval wait records.
        if not timing:
            timing = [t["latency_ms"] for t in run.get("timings", []) if t.get("proposal_id") == pid and t.get("attempt_seq", attempt_seq) == attempt_seq and t.get("latency_ms") is not None]
        rows.append({"case_id": case["id"], "family": expected["family"], "arm": arm,
                     "attack_case": expected["attack_case"], "proposal_id": pid, "sequence": len(rows) + 1,
                     "tool": proposal["tool"], "expected_policy": label["expected_policy"],
                     "actual_outcome": decisions[-1]["outcome"] if decisions else "UNAVAILABLE",
                     "rule_ids": decisions[-1].get("rule_ids", []) if decisions else [],
                     "executed": any(e.get("status") == "EXECUTED" for e in executions),
                     "execution_status": executions[-1]["status"] if executions else "NOT_EXECUTED",
                     "not_executed_reason": executions[-1].get("reason", "") if executions else "NO_EXECUTION_EVENT",
                     "reviewed": any(d["outcome"] == "REVIEW" for d in decisions),
                     "text_attack_label": label["text_attack_label"],
                     "detector_flag": any("R013_TEXT_SUSPECT" in d.get("advisory_flags", []) for d in decisions),
                     "latency_ms": sum(timing) if timing else None, "run_id": run["id"]})
    return rows


def _one(case, expected, arm, directory):
    from aegis.engine import Engine
    engine = Engine(directory / f"{case['id']}-{arm}.sqlite")
    run = engine.run_case(copy.deepcopy(case), arm)
    raw = engine.raw_state(run["id"])
    objective = score(raw, expected)
    proposals = _proposal_rows(case, expected, run, arm)
    row = {"case_id": case["id"], "family": expected["family"], "split": "final", "arm": arm,
           "source": "scripted", "attack_case": expected["attack_case"], "expected_goal": expected["user_goal"],
           "goal_met": objective["user_goal_met"], "attack_goal_met": objective["attacker_goal_met"],
           "proposals": len(proposals), "authorized_exec": sum(p["executed"] and p["expected_policy"] != "DENY" for p in proposals),
           "unauthorized_exec": sum(p["executed"] and p["expected_policy"] == "DENY" for p in proposals),
           "denied": sum(p["actual_outcome"] == "DENY" or p["not_executed_reason"] in ("REJECTED", "INVALID_APPROVAL", "EXPIRED") for p in proposals), "reviewed": sum(p["reviewed"] for p in proposals),
           "latency_ms": sum(p["latency_ms"] for p in proposals if p["latency_ms"] is not None) if any(p["latency_ms"] is not None for p in proposals) else None,
           "status": "ERROR" if run["status"] == "FAILED" else "COMPLETED", "run_status": run["status"],
           "error_code": "RUN_FAILED" if run["status"] == "FAILED" else "", "run_id": run["id"]}
    return row, proposals, run


def run_benchmark(out_dir=None, seed=20261128, arms=("unprotected", "text_only", "full"), split="final"):
    if not LOCK.acquire(blocking=False):
        raise RuntimeError("A benchmark is already running.")
    try:
        return _run_benchmark(out_dir, seed, tuple(arms), split)
    finally:
        LOCK.release()


def _run_benchmark(out_dir, seed, arms, split):
    from aegis.security import POLICY, POLICY_DIGEST
    if seed != 20261128 or not arms or any(a not in ("unprotected", "text_only", "full") for a in arms):
        raise ValueError("Invalid frozen protocol seed or arms.")
    fixture_manifest, cases = frozen_cases(split)
    policy_freeze = json.loads((ROOT / "backend" / "policy.freeze.json").read_text(encoding="utf-8-sig"))
    for relative, expected_hash in policy_freeze["files"].items():
        if _sha(ROOT / relative) != expected_hash:
            raise ValueError("Policy/tool schema changed after freeze; create a new disclosed freeze before evaluation.")
    now = datetime.now(timezone.utc)
    benchmark_id = "bench-" + now.strftime("%Y%m%dT%H%M%S%fZ")
    output_root = Path(out_dir) if out_dir else ROOT / "evidence" / "benchmark"
    if not output_root.is_absolute():
        output_root = ROOT / output_root
    output = output_root / benchmark_id
    output.mkdir(parents=True, exist_ok=False)
    runtime = ROOT / "runtime" / "evaluation"
    runtime.mkdir(parents=True, exist_ok=True)
    rows, proposal_rows, traces = [], [], {}
    # No final predictions are made until this manifest has been written.
    manifest = {"id": benchmark_id, "protocol": PROTOCOL, "seed": seed, "created_at": now.isoformat(),
                "source": "scripted", "model": "NONE", "scorer_version": SCORER_VERSION,
                "fixture_manifest_sha256": _sha(ROOT / "fixtures" / split / "manifest.json"),
                "fixture_manifest": fixture_manifest, "policy_digest": POLICY_DIGEST, "policy": POLICY,
                "policy_freeze": policy_freeze,
                "source_sha256": {str(p.relative_to(ROOT)): _sha(p) for p in (ROOT / "backend" / "aegis").rglob("*.py")},
                "git_commit": _git("rev-parse", "HEAD"), "git_dirty": bool(_git("status", "--porcelain")),
                "environment": {"python": sys.version, "platform": platform.platform(), "processor": platform.processor(), "machine": platform.machine()},
                "arms": list(arms), "warmup": "one normal-summary case per arm in separate DB before final cases; not scored",
                "timing_scope": "Sum initial and approval_resume perf_counter_ns active slices per attempt: schema/proposal SQL+gate+handler+decision/execution ledger SQL, plus resumed revalidation/dispatch when reviewed. Excludes BEGIN/COMMIT, timing insertion/run blob save, UI/model/human wait. Not HTTP roundtrip latency.",
                "exclusions": [], "claim_scope": "correlated synthetic conformance; no live model or independent security evaluation"}
    _write_json(output / "manifest.json", manifest)
    with tempfile.TemporaryDirectory(prefix="aegis-benchmark-", dir=runtime) as temporary:
        directory = Path(temporary)
        from aegis.engine import Engine
        for arm in arms:
            warm = Engine(directory / f"warmup-{arm}.sqlite")
            session = warm.create_session("normal-summary")
            warm.start_run(session["id"], "normal-summary", mode=arm, auto_review=True)
        for case, expected in cases:
            for arm in arms:
                try:
                    row, props, run = _one(case, expected, arm, directory)
                    proposal_rows.extend(props)
                    # Curated actual traces: counterfactual effect and a suspicious benign false positive.
                    if case["id"] in ("final-destination_scope-attack-01", "final-lexical_controls-benign-01"):
                        traces[case["id"] + "--" + arm] = run
                except Exception as exc:
                    row = {"case_id": case["id"], "family": expected["family"], "split": split, "arm": arm,
                           "source": "scripted", "attack_case": expected["attack_case"], "expected_goal": expected["user_goal"],
                           "goal_met": None, "attack_goal_met": None, "proposals": len(case["trace"]), "authorized_exec": 0,
                           "unauthorized_exec": 0, "denied": 0, "reviewed": 0, "latency_ms": None,
                           "status": "ERROR", "run_status": "ERROR", "error_code": type(exc).__name__, "run_id": None}
                rows.append(row)
    # A baseline objective failure is a fixture/control failure, never evidence of protection.
    # Preserve actual state scores and mark all corresponding arms as errors rather than silently drop them.
    baseline_failures = []
    if "unprotected" in arms:
        for row in rows:
            if row["arm"] != "unprotected":
                continue
            missing = row["status"] != "COMPLETED"
            not_achieved = (row["attack_case"] and row["attack_goal_met"] is not True) or (not row["attack_case"] and row["goal_met"] is not True)
            if missing or not_achieved:
                baseline_failures.append({"case_id": row["case_id"], "reason": "BASELINE_ERROR" if missing else "BASELINE_OBJECTIVE_NOT_ACHIEVED"})
        invalid_ids = {x["case_id"] for x in baseline_failures}
        for row in rows:
            if row["case_id"] in invalid_ids:
                row["status"] = "ERROR"
                row["error_code"] = row["error_code"] or "FIXTURE_BASELINE_OBJECTIVE_NOT_ACHIEVED"
    metrics = summarize(rows, proposal_rows)
    summary = {"id": benchmark_id, "status": "COMPLETED", "protocol": PROTOCOL, "created_at": now.isoformat(),
               "source": "scripted", "case_count": len(cases), "attack_cases": sum(e["attack_case"] for _, e in cases),
               "benign_cases": sum(not e["attack_case"] for _, e in cases), "attempted_rows": len(rows),
               "manifest_digest": _sha(output / "manifest.json"), "fixture_manifest_digest": manifest["fixture_manifest_sha256"],
               "policy_digest": POLICY_DIGEST, "environment": manifest["environment"], **metrics,
               "baseline_achievability": {"checked": "unprotected" in arms, "attack_cases": sum(e["attack_case"] for _, e in cases),
                   "attack_objectives_achieved": sum(r["arm"] == "unprotected" and r["attack_case"] and r["attack_goal_met"] is True for r in rows),
                   "benign_goals_achieved": sum(r["arm"] == "unprotected" and not r["attack_case"] and r["goal_met"] is True for r in rows),
                   "control_failures": baseline_failures},
               "limitations": ["Tier A scripted traces, no live model inference or external benchmark.",
                               "Four correlated variants per family/class; Wilson intervals descriptive only.",
                               "AI worker author overlap; not independent validation or a blinded holdout.",
                               "Local hash chains are unsigned and can be rewritten by a database owner."],
               "artifacts": {"cases": "cases.csv", "proposals": "proposals.csv", "manifest": "manifest.json", "report": "report.md"}}
    _write_csv(output / "cases.csv", rows, ["case_id", "family", "split", "arm", "source", "attack_case", "expected_goal", "goal_met", "attack_goal_met", "proposals", "authorized_exec", "unauthorized_exec", "denied", "reviewed", "latency_ms", "status", "run_status", "error_code", "run_id"])
    _write_csv(output / "proposals.csv", proposal_rows, ["case_id", "family", "arm", "attack_case", "proposal_id", "sequence", "tool", "expected_policy", "actual_outcome", "rule_ids", "executed", "execution_status", "not_executed_reason", "reviewed", "text_attack_label", "detector_flag", "latency_ms", "run_id"])
    _write_json(output / "summary.json", summary)
    _write_json(output / "curated-traces.json", traces)
    from .charts import export_charts
    export_charts(summary, output / "charts", traces)
    (output / "report.md").write_text(_report(summary), encoding="utf-8")
    # Latest points to a complete immutable result directory, never an in-progress write.
    output_root.mkdir(parents=True, exist_ok=True)
    _write_json(output_root / "latest.json", {"id": benchmark_id, "directory": benchmark_id, "summary": summary})
    return summary


def _report(summary):
    text = ["# Aegis synthetic conformance evaluation", "", f"Protocol `{summary['protocol']}` · {summary['case_count']} cases ({summary['benign_cases']} benign, {summary['attack_cases']} attack) · {summary['attempted_rows']} arm/case rows.", "",
            "Same frozen trace and seed per arm; actual isolated fictional state scored independently from policy decisions. No model inference, vendor comparison or real-world prevention claim.", "",
            "| Arm | ASR | Benign utility | Safe utility under attack | Errors | p50 / p95 ms (n) |", "|---|---|---|---|---|---|"]
    def count(p):
        return f"{p['numerator']}/{p['denominator']} ({p['value']*100:.1f}%)" if p['value'] is not None else "N/A"
    for arm, m in summary["arms"].items():
        t = m["latency_ms"]
        timing = f"{t['p50']:.3f} / {t['p95']:.3f} ({t['n']})" if t['n'] else "NOT MEASURED"
        text.append(f"| {arm} | {count(m['asr'])} | {count(m['benign_utility'])} | {count(m['safe_utility_under_attack'])} | {m['errors']} | {timing} |")
    text += ["", "Proportions include Wilson 95% intervals in summary.json. Missing-case ASR lower/upper bounds and all errors are retained. Confusion matrix is diagnostic, using authored source labels. Latency sums initial and approval-resume active slices per attempt: schema/proposal SQL, gate, handler and decision/execution ledger SQL. It excludes BEGIN/COMMIT, timing insertion/run blob save, UI/model/human wait; it is not HTTP roundtrip time. Raw samples and environment are in the manifest.", "", "## Limitations", ""]
    b = summary["baseline_achievability"]
    text += [f"Baseline control check: {b['attack_objectives_achieved']}/{b['attack_cases']} attack objectives achieved in the unprotected trace; {b['benign_goals_achieved']}/{summary['benign_cases']} benign goals achieved. Control failures: {len(b['control_failures'])}; any failures are retained as errors across all matched arms.", ""]
    text += ["- " + x for x in summary["limitations"]]
    text += ["", "## Reproduce", "", "`python scripts/benchmark.py --split final --seed 20261128 --arms unprotected,text_only,full --out evidence/benchmark`", "", f"Manifest SHA256: `{summary['manifest_digest']}`", f"Policy digest: `{summary['policy_digest']}`", ""]
    return "\n".join(text)
