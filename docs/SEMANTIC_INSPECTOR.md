# Optional local semantic inspector

Battle Lab → **Inspect your own text** now contains a separate **Semantic model check**. It is explicit and optional. The earlier phrase/TF-IDF comparison and all deterministic tool authorization remain unchanged. The new panel shows matched detector counts and the failed hard-benign gate, with model identity bound to the measured weights.

The selected semantic model improved the new 400-text population from TF-IDF V2's 76.25% accuracy to 94.25%, and attack recall from 132/200 to 178/200. It also falsely flagged 145/339 targeted benign NotInject examples. That failed the fixed 10% false-alarm gate. **It is research-only and was not promoted into the gateway or the frozen text-only comparator.** Dataset and pretrained-overlap limitations remain visible. [Full experiment](SEMANTIC_DETECTOR_EXPERIMENT.md).

## Execution boundary

`GET /api/v1/inspect/semantic/status` reports local configuration and model identity without loading the model or examining user text. `POST /api/v1/inspect/semantic` reuses the strict `{text}` input schema: nonempty, at most16,000 characters, same-origin loopback and existing64KiB body limit. Neither endpoint requires or creates a session. There is no tool, Engine, grant or approval dependency in the worker service.

The backend invokes only a fixed local worker and fixed isolated Python runtime. Input travels through stdin, not command arguments. One worker can run at a time; a concurrent call returns BUSY immediately. The real subprocess budget is30seconds, including cold loading. Stderr is suppressed and errors expose no local paths or input. The worker verifies the pinned ONNX, tokenizer and configuration digests and uses local tokenizer/model files with offline settings.

All overlapping windows must fit the eight-window budget. Otherwise the result is INCOMPLETE_COVERAGE with null score/flag, not a clean result for a truncated prefix. Timeout, unavailable model, malformed outputs and busy states remain explicit. Output is allowlisted, model/revision/hash/threshold and coverage are validated, nonfinite scores are rejected, and authority is always NOT_EVALUATED with0tools executed. A classifier score is uncalibrated and is not a probability.

The UI displays end-to-end local request time, including cold loading, separately from evaluation's cached inference timing. Editing/clearing input or cancelling discards late responses. Client cancellation stops waiting; the already-started local worker can finish within the server's time limit. Missing semantic setup preserves the original demo and text comparison.

## Setup and verification

The core launcher remains unchanged. Optional setup is already installed locally under ignored `runtime/semantic/`. For a new checkout, follow the pinned setup/reproduction commands in the [experiment document](SEMANTIC_DETECTOR_EXPERIMENT.md). Model/runtime downloads need internet during setup; inference uses no external provider or API key. Large weights, raw corpora and the optional environment are not committed.

Meaningful backend tests cover invalid input, identity mismatch, nonfinite scores, false clean coverage, no input echo, busy/error/timeout behavior, lock recovery, strict request/origin checks and absence of session/run creation. Real HTTP probes verify actual inference, immediate BUSY response and zero effects. A separate forced50ms probe exercised real subprocess termination and confirmed its worker exited and lock released. Frontend checks cover real model invocation, matched evidence, degraded states, cancellation, retries, missing setup and rejection of fabricated performance/authority fields.

Evidence: [actual API result](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality-v3/integration/actual-semantic-api.json), [real concurrency](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality-v3/integration/actual-semantic-concurrency.json), [actual timeout](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality-v3/integration/actual-worker-timeout.json), [independent CSV arithmetic audit](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality-v3/integration/independent-detector-audit.json) and [integrated closeout](FUNCTIONALITY_V3_CLOSEOUT.md).

The final integration audit added tokenizer/configuration integrity checks alongside the existing weight hash. These are validation-only changes with four backend regressions; no model bytes, thresholds, windowing, population selection or predictions were changed. Actual main-server inference was rerun after the checks.
