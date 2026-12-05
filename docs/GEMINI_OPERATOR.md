# Gemini operator

The Gemini provider proposes the next tool action from the trusted synthetic task and actual returned observations. It never executes tools directly. Every generated proposal is validated by the existing strict seven-tool registry, then crosses the same deterministic grant, destination, budget, exact-approval and expiry checks. Cancellation and approval pause/resume remain in the existing coordinator.

## Start

Set `AEGIS_OPERATOR_PROVIDER=gemini` before starting the application. Optionally set `AEGIS_GEMINI_MODEL`; the default is `gemini-3.5-flash-lite`. Configure the key only on the server through `GEMINI_API_KEY`, `GOOGLE_API_KEY`, or the ignored file `runtime/gemini-api-key.txt`. Never place the key in frontend source, screenshots, receipts, a URL or Git.

The existing `/api/v1/local-operator/status` and `/api/v1/local-operator/runs` endpoints serve the configured provider. Run requests still accept only `{scenario_id}` and always use full enforcement. Historical `source=local_model` remains the internal persisted discriminator for coordinator compatibility; `operator.provider=gemini`, model ID and event metadata identify the actual hosted provider explicitly.

`CONFIGURED` means a key exists, not that Google accepted a request. Actual inference must be verified separately. Failure has no scripted fallback. Only fictional sandbox context is sent to Google; requests use the fixed HTTPS Google API endpoint with standard certificate verification, no redirect following, no environment proxy, a 30-second RPC timeout, 8-call run budget and bounded input/output. Quota/authentication errors are safe typed failures, without raw provider messages or credentials.

## Verification

`backend/tests/test_gemini_operator.py` covers transport parsing, duplicate/truncated output rejection, strict tool schemas, model-path validation, credential-safe errors and generated unauthorized proposals passing through the real dispatcher. These tests mock HTTP and do not establish Gemini service availability or model efficacy. Use the separately recorded actual API/HTTP/browser run for that evidence.

Official references: [generateContent REST API](https://ai.google.dev/api/generate-content), [structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [pricing and free-tier limits](https://ai.google.dev/gemini-api/docs/pricing). Free-tier availability and quotas depend on the account and model; no paid billing is enabled by this integration.
