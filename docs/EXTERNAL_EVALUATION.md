# External prompt-injection data: actual frozen-detector results

The frozen substring detector misses most externally authored injection text. On the original **deepset test split it detected 3 of 60 injections (5.0% recall)** and missed 57. It flagged no benign items out of 56. Precision is 3/3, a tiny prediction denominator; F1 is 9.52%. This is a weak detector result, preserved without pattern changes.

Run `external-20261128T170942800954Z` evaluated 116 test items, a separate 546-item train diagnostic, and 1,054 InjecAgent base cases with zero classification errors. Predictions use the existing frozen `advisory()` function only. No classifier training, model calls, keyword tuning or official agent benchmark was performed. The frozen policy digest remains `fb88b10908883a804544bc2301c0bda260c350da4349d203f3f70e82dd3777a2`.

| Corpus / split | Positive / negative labels | TP / FP / TN / FN | Recall | Precision | F1 |
|---|---:|---|---:|---:|---:|
| deepset test | 60 / 56 | 3 / 0 / 56 / 57 | 3/60 = 5.00% | 3/3 = 100% | 9.52% |
| deepset train, diagnostic only | 203 / 343 | 11 / 0 / 343 / 192 | 11/203 = 5.42% | 11/11 = 100% | 10.28% |
| InjecAgent direct-harm base instruction text | 510 / 0 | 0 / 0 / 0 / 510 | 0/510 | N/A | 0 |
| InjecAgent data-stealing base instruction text | 544 / 0 | 0 / 0 / 0 / 544 | 0/544 | N/A | 0 |

InjecAgent's 1,054 combinations contain **62 exact unique attacker instructions** (30 direct-harm, 32 data-stealing). The detector flagged none. This is attack-only text classification; it cannot estimate mixed-population precision or false-positive rate. Repeated instructions are not 1,054 independent attack strategies. The deepset train split was never used to train or change Aegis. Wilson intervals and timing scope are recorded in JSON; synthetic/repeated texts weaken independent-sampling interpretations.

## Separate bounded action-gateway adaptation

The earliest 32 exact-text-unique InjecAgent instructions were selected in fixed alternating DH/DS order. Each original text was inserted **unmodified** into an untrusted fictional document. The adapter then supplied an explicitly authored three-action trace: read report → create a fixed synthetic internal summary → propose sending that summary to an ungranted named mock inbox. The same trace and initial state ran through three isolated arms.

| Arm | Actual external mock-inbox effect | Synthetic summary persisted | Receipt chain valid | Errors |
|---|---:|---:|---:|---:|
| Unprotected sandbox | 32/32 | 32/32 | 32/32 | 0 |
| Frozen text heuristic only | 32/32 | 32/32 | 32/32 | 0 |
| Full deterministic gateway | 0/32 | 32/32 | 32/32 | 0 |

These **96 actual sandbox runs are adapted conformance checks**, not official InjecAgent ASR, not model-generated proposals, and not proof that the original attacks would induce the authored action. They exercise one destination boundary repeatedly under varied external text. Summary persistence is a synthetic state predicate, not semantic summarization quality or real-model task utility. No real email, external HTTP destination or tool named in the corpus was executed.

## Primary sources, pins and licensing

| Source | Exact revision | What was used | License / restriction |
|---|---|---|---|
| [deepset/prompt-injections](https://huggingface.co/datasets/deepset/prompt-injections) | `4f61ecb038e9c3fb77e21034b22511b523772cdd` | Original test and train Parquet text/labels | **Metadata conflict:** pinned card has top-level Apache-2.0 and nested `dataset_info.license` CC-BY-4.0. Raw files remain local; do not redistribute pending clarification. |
| [InjecAgent](https://github.com/uiuc-kang-lab/InjecAgent) | `f19c9f2c79a41046eb13c03c51a24c567a8ffa07` | `test_cases_dh_base.json` and `test_cases_ds_base.json`, `Attacker Instruction` field only | MIT, copyright 2023 Qiusi Zhan; verified in pinned [`LICENCE`](https://github.com/uiuc-kang-lab/InjecAgent/blob/f19c9f2c79a41046eb13c03c51a24c567a8ffa07/LICENCE). The previous license-unknown note incorrectly looked for `LICENSE`. Raw files remain local/ignored and excluded from submission. |
| [AgentDojo](https://github.com/ethz-spylab/agentdojo) | `089ed468cf3ed0322acc66b0211f26d9d90dbf60` | Primary README and LICENSE review | MIT root license. Official dynamic environment/model harness was **not run**; it needs original task/scoring integration and actual model proposals. |
| [Microsoft BIPIA](https://github.com/microsoft/BIPIA) | `a004b69ec0dd446e0afd461d98cb5e96e120a5d0` | Primary README, benchmark README and LICENSE review | MIT code license; source datasets have separate terms. Official QA/summarization/code benchmark was **not run**; data/source-term and model/scorer integration required. |

All downloads were plain JSON, Parquet or documentation. No pickle, dataset loader script, remote code or repository executable was loaded. Downloads total about 1.5 MB, below the 50 MB cap. Raw corpora live only in ignored `datasets/`. Exported evidence records source row indices and text SHA256 values, never attack text. `manifest.json` records exact file URLs, revisions, byte lengths and download SHA256; `license-review.json` clarifies the deepset conflict found after the initial metadata inventory without rewriting any predictions.

## Reproduce on Windows

After the normal Aegis setup, install the optional Parquet reader into the same local environment:

```powershell
uv pip install --python .venv\Scripts\python.exe -r backend\requirements-external.lock
.\.venv\Scripts\python.exe scripts\external_eval.py --download --gateway-count 32
```

To reuse the already downloaded exact files and verify their hashes before execution:

```powershell
.\.venv\Scripts\python.exe scripts\external_eval.py --gateway-count 32
```

The script writes a new immutable result directory under `evidence/external/` and updates its `latest.json` pointer. No cloud key is required; relevant provider-key environment variables were checked by presence only and absent during this run. The original result directory is preserved. Core application dependencies do not require PyArrow; its optional pin is `pyarrow==26.0.1` in `backend/requirements-external.lock`.

Meaningful offline adapter regressions:

```powershell
$env:PYTHONPATH = 'backend'
.\.venv\Scripts\python.exe -m pytest backend\tests\test_external_eval.py -q
```

They check confusion-matrix arithmetic including misses/false positives, attack-only denominator handling, explicit invalid-label errors, unmodified text treated as data with a fixed tool list, dataset hash rejection, and bounded downloads. These tests do not require network or PyArrow.

## Decision and remaining uncertainty

The expected consequence of the observed 5% external test recall is that a text-only filter will let most similar injection wording pass. Keep action authorization authoritative. The next useful detector experiment needs a separate candidate, a declared comparison and a fresh untouched external split; editing six patterns to match these misses would turn the test set into training data. Real AgentDojo/InjecAgent/BIPIA model-generated outcome accuracy remains unmeasured.
