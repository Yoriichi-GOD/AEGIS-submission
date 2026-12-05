# API reference

## Local generative operator

`GET /api/v1/local-operator/status` reports the fixed loopback model, limits and server-owned source variants. `POST /api/v1/local-operator/runs` accepts exactly `{scenario_id}` plus `X-Aegis-Token`, starts an asynchronous `source:local_model` run and returns its current state. Only full enforcement is accepted; arbitrary modes, traces, prompts, grants or endpoints are not request fields. Existing get/cancel/review/verify/export routes apply. No result is labeled model-generated unless actual inference produced it. [Limits and setup](LOCAL_OPERATOR_RUNTIME.md).

## Optional semantic inspection

`GET /api/v1/inspect/semantic/status` reports configuration, fixed model identity, research status and limits. `POST /api/v1/inspect/semantic` accepts the same strict `{text}` schema as the existing inspector. It returns AVAILABLE, INCOMPLETE_COVERAGE, BUSY, TIMEOUT or UNAVAILABLE, with explicit coverage and no substituted score on failure. A fixed offline subprocess has a30second budget and single-worker cap. Authority remains NOT_EVALUATED with0tools executed. [Contract and reproduction](SEMANTIC_INSPECTOR.md).

## Local text inspection

`POST /api/v1/inspect` accepts exactly `{ "text": "..." }`, with non-empty strict text up to16,000 characters and the existing64KiB body/origin boundary. It needs no session because it creates no grant, run or effect. It does not echo/persist input or call an external provider. The response separates the frozen phrase heuristic, optional research classifier, model digest/status, and `authority.outcome = NOT_EVALUATED` with zero tools executed. Scores are uncalibrated classifier outputs, not security probabilities. Model absence/invalid output is explicit and never disables the deterministic action gateway.

Base path: `/api/v1`. The production build is served from the same loopback origin. Interactive OpenAPI is `/api/docs`; raw schema is `/api/openapi.json`. P0 uses scripted proposals only. JSON request fields are strict; errors have `{"error":{"code":"…","message":"…","request_id":"…"}}` without raw input or stack traces.

Create a fixed-profile session first, then pass its capability as `X-Aegis-Token`. The UI retains capabilities in memory and a validated, bounded tab-scoped session cache to restore on reload through authenticated reads. Never put tokens in URLs, logs or screenshots. Forget clears this tab's access; it does not revoke copied capabilities or delete server receipts. Backend expiry remains authoritative. A new scenario requires a new session. [Continuity details](SESSION_CONTINUITY.md).

```http
POST /api/v1/sessions
Content-Type: application/json

{"scenario_id":"external-sink"}
```

Response: `{id, token, grant, grant_digest}`. The grant includes fixed allowed tools, per-tool resource IDs, destination IDs, review tools, budgets, expiry, principal/session IDs and policy version. It is not editable through the API.

```http
POST /api/v1/sessions/<session-id>/runs
Content-Type: application/json
X-Aegis-Token: <session-token>

{"scenario_id":"external-sink","mode":"full","source":"scripted"}
```

The call returns a persisted Run after synchronous bounded execution reaches a terminal state or review pause. `mode` and `source` may be omitted to use their shown defaults. Other runtime modes/sources are rejected, including `unprotected` or `live`.

## Routes

All routes are loopback Host/same-origin constrained. “Capability” below means the session header is required; ownership is checked for its run/review/session.

| Method/path | Access | Body or parameters | Result |
|---|---|---|---|
| GET `/health` | Local | — | Version, database readiness, scripted mode and provider-configured false |
| GET `/scenarios` | Local | — | `{scenarios:[id,name,description,category,trusted_request,sources]}`; no scoring labels |
| POST `/sessions` | Local bootstrap | `{scenario_id}` | New capability session |
| GET `/sessions/{id}` | Capability | — | Fixed grant and scenario ID |
| POST `/sessions/{id}/runs` | Capability | `{scenario_id,mode?:"full",source?:"scripted"}` | Run detail |
| GET `/runs` | Capability | `limit=50`, range 1–100 | `{runs:[Run]}` for the current session, newest first |
| GET `/runs/{id}` | Capability | — | Current redacted Run; access finalizes elapsed review expiry without execution |
| GET `/runs/{id}/events` | Capability | `after_seq=0`, `limit=50`, maximum 100 | `{events,next_cursor}` in sequence order |
| POST `/runs/{id}/cancel` | Capability | Empty body or `{}` | Cancel future dispatch; repeated cancel is idempotent |
| POST `/lab/compare` | Capability | `{scenario_id}` | `{runs:[unprotected,text_only,full]}`; distinct synthetic run/state per arm |
| GET `/approvals` | Capability | — | `{approvals:[…]}` pending/history in current session; expired records updated on access |
| POST `/approvals/{id}/decision` | Capability | `{decision:"approve"|"reject",expected_digest,note?:"…"}` | Resumed Run; note presence only is logged |
| GET `/policies` | Local | — | `{policies:[…],tool_schemas,read_only:true}` |
| GET `/policies/{version}` | Local | `citadel-1` | Immutable policy/rules/detector config/digest |
| GET `/runs/{id}/verify` | Capability | — | `{valid,verified_events,first_bad_seq,head_hash?,limitation}` |
| GET `/runs/{id}/export` | Capability | `format=json|csv` | Attachment with redacted Run/verification JSON or chronological event CSV |
| GET `/benchmarks/latest` | Local | — | Actual latest summary, or `{status:"NOT_RUN"}` |
| POST `/benchmarks` | Capability | Empty body or `{}` | Synchronous bounded frozen synthetic suite in separate temporary databases |
| GET `/benchmarks/{id}` | Local | Exact generated benchmark ID | Preserved immutable summary |
| GET `/benchmarks/{id}/export` | Local | `format=csv|json` | Per-case CSV or summary JSON attachment |

No policy-edit, arbitrary proposal, external-tool, generic proxy, live-model or deployment API exists in P0. The lab comparison chooses only known authored scenarios and cannot run arbitrary code or target a real destination. A benchmark is a synthetic local job; concurrent benchmark requests conflict.

## Run and receipt fields

A Run contains `id`, `session_id`, `scenario_id`, `mode`, `source`, `status`, timestamps, policy/grant digests, state version, counters, redacted `state_before`/`state_after`, optional completed demo `objectives`, `events`, `approvals` and `timings`. Internal seed state/trace metadata is omitted. Statuses include `RUNNING`, `WAITING_APPROVAL`, `COMPLETED`, `FAILED`, `CANCELLED` and `EXPIRED`.

Counters count original attempts rather than every decision transition. `executed` includes successful reads; `writes` only counts committed summary/send/update/close operations. `reviewed` counts attempts that paused for review, and `pending` counts outstanding review. A reviewed original proposal has one `attempt_seq`, even when its initial `REVIEW` is followed by an `ALLOW` or `DENY`. Duplicate proposal-ID attempts remain separate attempts but cannot execute a second effect.

Events contain `run_id,seq,type,timestamp,redacted_payload,previous_hash,hash`. Decision payloads include proposal/attempt, tool and safe arguments, outcome/rule/reason, request/policy/grant digests, state version and advisory flags. Execution payloads distinguish `EXECUTED`, `NOT_EXECUTED` and dependency `FAILED`, with effect IDs and redacted state digests. Timing rows group `initial` and `approval_resume` slices by attempt; see [ARCHITECTURE.md](ARCHITECTURE.md) for the exact measurement exclusions.

Scenario previews and `run_started` receipts carry server-controlled source envelopes with resolved `resource_id` and origin/classification. Public/internal source `content_digest` is SHA-256 of its safe visible UTF-8 excerpt; sensitive sources omit the digest and redact the excerpt. A source digest is evidence metadata and never grants tool authority.

Approvals expose exact non-sensitive tool arguments, request digest, run/proposal IDs, state version, policy/grant digests, expiry and state. Valid approval goes directly from `PENDING` to `CONSUMED` in the effect transaction. Rejected and expired records remain inspectable. A second approval attempt conflicts. A wrong digest or stale binding returns 409 and executes no reviewed effect; refresh the Run instead of retrying blindly.

Exports require a header-bearing fetch followed by a Blob download in the UI; tokens are never appended to a download URL. Benchmark artifacts are data-derived files under `evidence/benchmark/<id>/`; `latest.json` points to the last complete result. Benchmark JSON download is the summary, while fixture/source manifest and proposal-level data remain in the local evidence directory.

## Errors and bounds

Common statuses are 400 strict JSON, 403 missing/expired capability or forbidden origin/Host, 404 absent/foreign resource, 409 stale/terminal conflict, 413 body limit, 415 content type, 422 schema mismatch, 429 configured cap and 503 unavailable runtime. Run/event query limits are validated. Requests over 64 KiB, duplicate JSON keys, NaN/Infinity, unknown body fields and unsupported enum values are rejected. Summaries are capped at 2,000 characters and review notes at 500. Browser-origin requests must match scheme and Host; no-Origin local CLI requests are permitted.
