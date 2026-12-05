"""Run the frozen offline evaluation with no provider credentials."""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
from aegis.evaluation.runner import run_benchmark

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--split", default="final", choices=["final"])
    parser.add_argument("--seed", default=20261128, type=int)
    parser.add_argument("--arms", default="unprotected,text_only,full")
    parser.add_argument("--out", default="evidence/benchmark")
    args = parser.parse_args()
    result = run_benchmark(out_dir=args.out, seed=args.seed, arms=tuple(args.arms.split(",")), split=args.split)
    print(json.dumps({"id": result["id"], "status": result["status"], "case_count": result["case_count"], "arms": result["arms"]}, indent=2))
