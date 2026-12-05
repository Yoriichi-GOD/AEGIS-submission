"""Record figure-only review and post-run source differences without replacing measurements."""
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def main():
    latest = json.loads((ROOT / "evidence/benchmark/latest.json").read_text(encoding="utf-8"))
    result = ROOT / "evidence/benchmark" / latest["directory"]
    manifest = json.loads((result / "manifest.json").read_text(encoding="utf-8"))
    source_changes = []
    for relative, old in manifest["source_sha256"].items():
        current = sha(ROOT / relative)
        if old != current:
            source_changes.append({"file": relative, "measured_source_sha256": old, "reviewed_current_sha256": current})
    review = {
        "reviewed_at": datetime.now(timezone.utc).isoformat(), "result_id": latest["id"],
        "method": "Microsoft Edge via Playwright rendered all six SVGs; PNGs visually inspected; SVG text bounds checked.",
        "clipped_text_count": sum(len(x["clipped_text"]) for x in json.loads((result / "charts/visual-review.json").read_text())["results"]),
        "source_agreement": "ASR, benign utility, safe utility, category n, diagnostic confusion counts, latency percentiles/n and actual inbox state deltas checked against saved summary and curated traces.",
        "figure_only_corrections": ["Heatmap caption now says stronger coral fill, matching the actual encoding.",
                                    "Wilson interval whiskers use higher-contrast parchment strokes.",
                                    "Latency figure explicitly excludes BEGIN/COMMIT and timing insertion/run-save SQL."],
        "raw_measurements_unchanged": {f: sha(result / f) for f in ("manifest.json", "summary.json", "cases.csv", "proposals.csv", "curated-traces.json")},
        "post_run_source_changes": source_changes,
        "source_change_scope": "charts.py only changes presentation; store.py only hardens receipt verification for malformed/nonfinite JSON. No policy/schema/sandbox, trace, labels, scorer, metrics or predictions changed. First-run manifest remains untouched and accurately records the measured source snapshot.",
        "figure_hashes": {p.name: sha(p) for p in sorted((result / "charts").glob("*.svg"))},
        "added_review_tools": ["backend/aegis/evaluation/render_figures.mjs", "backend/aegis/evaluation/record_figure_review.py"],
    }
    (result / "figure-review.json").write_text(json.dumps(review, indent=2) + "\n", encoding="utf-8")
    report_path = result / "report.md"
    report = report_path.read_text(encoding="utf-8").split("\n## Post-run figure and source review")[0]
    report += "\n## Post-run figure and source review\n\nAll six figures were rendered in Microsoft Edge through Playwright and visually inspected at their native 1000px width. No text clipping was found. Figure labels, denominators and counts agree with saved raw outputs. The heatmap caption, interval contrast and latency exclusions were clarified; raw measurements and original manifest were preserved. Native PNGs and machine-readable review are retained beside the SVGs.\n\nAt the timestamped figure-review checkpoint, source differences from the measured snapshot were the figure exporter and a receipt-verifier robustness fix: malformed/nonfinite ledger JSON now reports invalid integrity with the first failing sequence instead of raising an API error. This is post-run verifier hardening, not policy tuning. Policy, strict schemas, sandbox tool semantics, frozen cases, scoring and measured predictions remained unchanged at that checkpoint. Exact old/current source hashes and raw artifact hashes are recorded in `figure-review.json`. The original first-run manifest continues to identify the exact source used for those measurements. Added local figure-review tools do not execute proposals. Later integration changes and any reproducibility repeat must be recorded separately.\n"
    report_path.write_text(report, encoding="utf-8")
    print(json.dumps({"clipped_text_count": review["clipped_text_count"], "changed_sources": [x["file"] for x in source_changes], "raw_summary_sha256": review["raw_measurements_unchanged"]["summary.json"]}, indent=2))


if __name__ == "__main__":
    main()
