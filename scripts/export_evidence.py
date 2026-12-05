"""Regenerate measured SVG figures from the immutable saved summary, without overrides."""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from aegis.evaluation.charts import export_charts

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--result", type=Path)
    args = parser.parse_args()
    result = args.result
    if result is None:
        latest = json.loads((ROOT / "evidence" / "benchmark" / "latest.json").read_text(encoding="utf-8"))
        result = ROOT / "evidence" / "benchmark" / latest["directory"]
    summary = json.loads((result / "summary.json").read_text(encoding="utf-8"))
    traces = json.loads((result / "curated-traces.json").read_text(encoding="utf-8"))
    export_charts(summary, result / "charts", traces)
    print("Generated six evidence-derived SVG figures in " + str(result / "charts"))
