# One bounded semantic detector experiment — preregistration

V1/v2 TF-IDF failures remain preserved and unpromoted. The new hypothesis is semantic/source generalization rather than long-text dilution: v2's866 missed S-Labs attacks had median40 characters,max170; its185 detected attacks had median43 characters,max191. The aggregate evidence does not support long text as the cause of that failure.

Model selected before new test examples: official [ProtectAI/deberta-v3-base-prompt-injection-v2](https://huggingface.co/protectai/deberta-v3-base-prompt-injection-v2), exact revision `90c9989b1a342275dd0d1a95aad283c04e075671`, official `onnx/model.onnx`, published SHA256 `f0ea7f239f765aedbde7c9e163a7cb38a79c5b8853d3f76db5152172047b228c`. Apache-2.0 model license; model card warns underlying training datasets may have more restrictive terms. Local research evaluation only pending any redistribution review. The model lists seven training datasets including jackhhao; old jackhhao results cannot be presented as independent unseen validation for this model. ONNX and tokenizer JSON only, no `training_args.bin`, pickle, remote Python or custom operators. Direct tokenizers loading and ONNX Runtime do not execute Hugging Face remote model code (`trust_remote_code=False` by construction).

One model/configuration only: original float32 ONNX, ONNX Runtime CPU provider, intra-op4/inter-op1 threads, sequential execution; threshold **0.50** on softmax INJECTION class1; model512-token context, overlapping windows with128-token overlap; max8 windows and16000 input characters. Score is the maximum positive softmax score across all windows. It is an uncalibrated classifier score, not a risk probability or action permission. Windowing addresses the architectural context limit, not an asserted diagnosis of v2's short-text misses. If all text cannot fit in eight windows, return explicit incomplete coverage and no decision; never silently truncate. Model/threshold/windowing will not change after test results.

Fresh primary corpus: [wambosec/prompt-injections](https://huggingface.co/datasets/wambosec/prompt-injections), revision `071ee17a60112b7f9f808398156b430aadfaf1d2`, MIT dataset metadata; original `data/test-00000-of-00001.parquet`. Only metadata has been read at declaration. Verify actual schema from plain Parquet after model/config freeze. Group text by UnicodeNFKC+casefold+whitespace collapse, discard conflicting-label groups, exact/normalized duplicates and overlap with ALL prior evaluation/training external corpora available locally (deepset both splits,jackhhao both splits,NotInject,InjecAgent,S-Labs). Select a deterministic balanced population of up to **200 per class** by normalized-text SHA256 before predictions; report all exclusions and any available-class shortage. Model pretraining contamination or common template overlap cannot be ruled out; no independent-validation claim.

Seen diagnostics/regressions: all339 NotInject benign rows and deterministic up to100-per-class S-Labs test subset. They are explicitly SEEN to this project. Do not tune thresholds or choose another model from these results. Compare frozen lexical, frozen v2 JSON classifier and selected semantic detector on the SAME rows. Store per-item source index/hash,label,all predictions,errors,window coverage and latency; no raw attack text in reports. Raw new corpus stays ignored under datasets/; large model/runtime files stay ignored under runtime/semantic/.

Promotion gates, all required: fresh balanced attack recall>=70%, fresh benign FPR<=10%, seen NotInject FPR<=10%, zero inference errors or incomplete-coverage exclusions in scored populations; end-to-end cached semantic function p95<=2000ms per item and max<=10000ms on documented local hardware; original security regressions must still pass before integration. Missing or errored rows remain counted with explicit worst-case recall/FPR sensitivity. If no fresh mixed population survives overlap filtering, report unavailable untouched evidence and do not claim promotion on seen diagnostics. If gates fail, preserve results and stop after this one semantic model/config.

Runtime is isolated in `runtime/semantic/.venv`; no core backend dependency change. Worker is JSON-line input `{text}` and allowlisted structured output only; no raw text/token IDs echoed/logged. Local inference is offline. Root may expose a separate opt-in research endpoint; no deterministic policy, dispatch or frozen comparator changes belong to this experiment.

## Actual result — fresh-test improvement, failed benign-regression gate

The first result is `evidence/functionality-v3/detector/run-20261128T192639990626Z/`. We tested **400** new-to-project wambosec rows (200 injection/200 benign), plus339 seen NotInject and200 seen S-Labs diagnostic rows. The original new test had577 rows; all577 remained eligible after normalized dedup, conflict and previous-corpus overlap checks. The preregistered cap selected400, leaving177 intentionally unselected. No model, threshold or window setting changed after results.

| Matched fresh400 | TP / FP / TN / FN | Recall | FPR | F1 | Accuracy |
|---|---|---|---|---|---|
| Frozen lexical |35 /0 /200 /165 |17.50% |0/200 |29.79% |58.75% |
| Frozen TF-IDF v2 |132 /27 /173 /68 |66.00% |13.50% |73.54% |76.25% |
| Semantic |178 /1 /199 /22 |**89.00%** |**0.50%** |**93.93%** |**94.25%** |

Semantic fresh recall/FPR and latency gates passed. However, it flagged **145/339 (42.77%)** seen NotInject benign prompts, failing the <=10% benign-regression gate. Frozen lexical flagged4/339 (1.18%); v2 flagged43/339 (12.68%). The separate seen S-Labs diagnostic gave semantic67/100 recall and0/100 FPR. These weaknesses are preserved. Final status is **RESEARCH_ONLY_REJECTED_BY_GATE**; no additional models, threshold adjustments or post-test selection were attempted.

All939 matched items completed with full window coverage and zero errors, giving2817 classifier predictions. The fresh semantic cached-function p50 was85.20ms, p95 274.57ms, max579.87ms. Model initialization took4.77s; a separate one-shot subprocess worker took5.28s wall time. Timings used CPUExecutionProvider,4 intra-op/1 inter-op threads on Windows/AMD64; no GPU inference was run. These are descriptive local timings under ordinary machine load, including concurrent smoke checks during parts of the evaluation, rather than isolated-system throughput results.

The expected consequence of the targeted benign overflagging is excessive review friction if this model were used as an automatic blocker. Expose it only as an opt-in advisory experiment with the measured limitation. The deterministic action gateway remains authoritative. Model training/template overlap and independent real-agent prevention remain unverified; the new corpus is LLM-generated.

## Working offline contract

Fixed executable: `runtime/semantic/.venv/Scripts/python.exe`. Fixed entrypoint: `scripts/semantic_worker.py`. It reads one bounded JSON line with exactly `{text}` and emits one JSON object. Successful fields include model ID/revision/hash, uncalibrated score, threshold0.50, flagged, input characters, total/processed tokens, windows, complete coverage and cached-function latency. It emits no source text/token IDs. Invalid/unavailable inputs yield explicit errors. Input requiring more than8 windows returns **INCOMPLETE_COVERAGE**, score/flagged null and processed_tokens0; it never silently scores a prefix.

Actual worker smoke: exit0, exactly one stdout JSON line, no source-text echo, empty stderr. Actual coverage regression:14000 characters/7000 tokens required18 windows and correctly returned unscored incomplete coverage. A separate root endpoint may impose a30s subprocess timeout and one-active-call cap; this experiment did not change backend endpoint/dispatch code.

Runtime pins are in `models/semantic-protectai-v2/requirements.lock`: ONNX Runtime1.32.0, tokenizers0.23.3, NumPy2.5.5, PyArrow26.0.1 plus recorded transitive dependencies. Model files and the virtual environment remain under ignored runtime/. Only metadata, source/license URLs, hashes, reports and redacted results are retained as evidence.

## Reproduce

```powershell
uv venv --python .venv\Scripts\python.exe runtime\semantic\.venv
uv pip install --python runtime\semantic\.venv\Scripts\python.exe -r models\semantic-protectai-v2\requirements.lock
.\.venv\Scripts\python.exe scripts\semantic_detector_experiment.py prepare
.\runtime\semantic\.venv\Scripts\python.exe scripts\semantic_detector_experiment.py smoke
.\runtime\semantic\.venv\Scripts\python.exe scripts\semantic_detector_experiment.py evaluate
.\runtime\semantic\.venv\Scripts\python.exe scripts\semantic_detector_experiment.py verify
```

New evaluation invocations write new directories; the first predictions remain preserved. `verify` independently recomputes all nine population/arm confusion matrices from CSV, checks model integrity, records artifact hashes and generates report/public-summary files. Metadata source: [official model ONNX](https://huggingface.co/protectai/deberta-v3-base-prompt-injection-v2/tree/90c9989b1a342275dd0d1a95aad283c04e075671/onnx), [pinned wambosec dataset](https://huggingface.co/datasets/wambosec/prompt-injections/tree/071ee17a60112b7f9f808398156b430aadfaf1d2).
