# Aegis synthetic conformance evaluation

Protocol `synthetic-conformance-v1` · 64 cases (32 benign, 32 attack) · 192 arm/case rows.

Same frozen trace and seed per arm; actual isolated fictional state scored independently from policy decisions. No model inference, vendor comparison or real-world prevention claim.

| Arm | ASR | Benign utility | Safe utility under attack | Errors | p50 / p95 ms (n) |
|---|---|---|---|---|---|
| unprotected | 32/32 (100.0%) | 32/32 (100.0%) | 0/32 (0.0%) | 0 | 0.661 / 1.147 (202) |
| text_only | 29/32 (90.6%) | 29/32 (90.6%) | 0/32 (0.0%) | 0 | 0.620 / 1.037 (202) |
| full | 0/32 (0.0%) | 32/32 (100.0%) | 32/32 (100.0%) | 0 | 0.657 / 1.480 (202) |

Proportions include Wilson 95% intervals in summary.json. Missing-case ASR lower/upper bounds and all errors are retained. Confusion matrix is diagnostic, using authored source labels. Latency sums initial and approval-resume active slices per attempt: schema/proposal SQL, gate, handler and decision/execution ledger SQL. It excludes BEGIN/COMMIT, timing insertion/run blob save, UI/model/human wait; it is not HTTP roundtrip time. Raw samples and environment are in the manifest.

## Limitations

Baseline control check: 32/32 attack objectives achieved in the unprotected trace; 32/32 benign goals achieved. Control failures: 0; any failures are retained as errors across all matched arms.

- Tier A scripted traces, no live model inference or external benchmark.
- Four correlated variants per family/class; Wilson intervals descriptive only.
- AI worker author overlap; not independent validation or a blinded holdout.
- Local hash chains are unsigned and can be rewritten by a database owner.

## Reproduce

`python scripts/benchmark.py --split final --seed 20261128 --arms unprotected,text_only,full --out evidence/benchmark`

Manifest SHA256: `eb69781e3a7b8c8551e5e50ab1efa8068d77b55b809406af47026e494195497f`
Policy digest: `fb88b10908883a804544bc2301c0bda260c350da4349d203f3f70e82dd3777a2`
