# Functionality and accuracy iteration

Project: `C:/Users/nrgen/.codex/scratch/Aegis`. Local application: `http://127.0.0.1:62430/`. Existing visual assets, frozen classifier weights, fixtures and previous evidence remain preserved.

## Measured change

| Same fresh-to-project400 texts | Frozen phrases | TF-IDF V2 | Semantic model |
|---|---|---|---|
| Attacks detected |35/200 |132/200 |178/200 |
| Benign false flags |0/200 |27/200 |1/200 |
| Correct classifications |235/400 |305/400 |377/400 |
| Accuracy in this population |58.75% |76.25% |94.25% |
| Separate seen hard benign false flags |4/339 |43/339 |145/339 |

The semantic model improves the matched new population, but its42.77% NotInject false-positive rate fails the preregistered10% gate. It remains **RESEARCH_ONLY_REJECTED_BY_GATE** and is available only as an explicit optional check. No threshold/model changes followed the held-out results. Its scores do not influence grants, approvals or execution. Source labels, LLM-generated corpus scope and unknown pretrained overlap limit generalization claims.

Root independently recomputed all nine population/arm confusion matrices from939 result rows (2,817 detector predictions) and matched the public artifact. This independently checks arithmetic, not label truth or model-training independence. [Audit](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality-v3/integration/independent-detector-audit.json) · [full experiment](SEMANTIC_DETECTOR_EXPERIMENT.md).

## Working behavior

- Battle Lab's own-text inspector now provides actual local ONNX semantic inference alongside the existing comparison. Model identity, measured counts, rejected gate and data limits are visible.
- Cold loading is included in the displayed request duration. A30second hard process limit, one-active-worker cap, explicit incomplete coverage, missing-model behavior and client cancellation preserve a usable interface.
- New sessions and receipt context survive reload using bounded tab storage and authenticated reads. Invalid/expired sessions recover through an explicit new raid. Forget clears local access without deleting server receipts or replaying effects.
- A real race was reproduced: Forget during a rejected session check could create a new session afterward. Epoch guards now stop before state mutation or session creation. [Red log](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality-v3/integration/session-race-red.log) and the final passing regression are preserved.

## Acceptance evidence

| Check | Actual result |
|---|---|
| Production typecheck/build | Passed |
| Backend suite |107 passed; includes20 semantic boundary/failure checks and4 resource-integrity checks |
| Frontend suite |43 passed; includes16 continuity checks and5 semantic/evidence checks |
| Actual HTTP demonstration scenarios |8 passed, including approval replay refusal, chains and export redaction |
| Repeated authored gateway benchmark |192 arm/case rows, zero errors; full enforcement0/32 attack goals and32/32 benign goals |
| Actual semantic HTTP call |Pinned model verified, result returned, zero tools executed |
| Actual concurrent semantic request |Immediate BUSY response while the first worker completed; no queued duplicate work |
| Actual forced subprocess timeout |Worker exited, lock released, no substituted score |
| Browser semantic panel |Actual local inference; measured table, mobile layout and accessibility checks passed |
| Full footprint/map regressions |Passed; base layout remains unchanged |
| Mechanical design check |No findings after final UI adjustment |

The primary integrated browser run uses isolated candidate port62432 and a separate database. The optional real-expiry test changes only a uniquely created test session in that database. Earlier main application data is retained. The final verification receipt identifies the tested source hashes, build, main-server smoke and evidence files.

Reproduction from the project root, with the app running:

```powershell
$env:PYTHONPATH='backend'
.venv\Scripts\python.exe -m pytest backend/tests -q
.venv\Scripts\python.exe scripts/http_verify.py --url http://127.0.0.1:62430 --out evidence/new-http-check
.venv\Scripts\python.exe scripts/benchmark.py --split final --seed 20261128 --arms unprotected,text_only,full --out evidence/new-benchmark-check
cd frontend
npm run build
$env:AEGIS_URL='http://127.0.0.1:62430'
$env:AEGIS_EVIDENCE_DIR='../evidence/new-browser-check'
npm run test:browser
```

The normal frontend command runs42 checks; the additional isolated-database expiry test raises it to43 only when `AEGIS_TEST_DATABASE` is explicitly set as documented in [session continuity](SESSION_CONTINUITY.md). Optional model setup/research reproduction is documented separately in [semantic inspection](SEMANTIC_INSPECTOR.md).

The original presentation remains the preceding functional checkpoint; this iteration does not silently replace its research claims. [Ordered work ahead](NEXT_RELEASE_PLAN.md): hard-benign calibration with fresh splits, model-generated bounded sandbox proposals, then an official external benchmark and presentation freeze.
