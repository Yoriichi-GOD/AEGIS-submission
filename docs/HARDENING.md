# Local gateway hardening: reproduced failures and fixes

This pass began from commit `93e6c00f680a2e41a7e2f5cd0a6a0ca73896fb81`. The existing **43 tests passed** before changes. Additional tests deliberately exercised local authority timing, malformed HTTP inputs, competing database users, review expiry and export isolation. The work changes application contracts with evidence; it is not a security certification or an exhaustive audit.

## Reproduced counterexamples

| Failure before the fix | Observed evidence | Smallest resulting change |
|---|---|---|
| The session database expiry could pass between API authentication and runtime execution. Internal run creation checked only the grant's later expiry. | An expired session row still completed a normal run and committed 3 registry operations. | Recheck session expiry at run creation and reload current session/grant validity immediately before every dispatch. |
| Malformed Origin parsing happened outside structured exception handling. Query/fragment suffixes were ignored. | `Origin: http://[` returned unstructured 500; matching-host Origins with query/fragment returned 200. | Parse and validate complete Host/Origin authority safely; reject malformed ports, credentials, paths, query/fragment and mismatched origins with structured 403. |
| Each Engine had its own recovery/orchestration lock. Constructing a second Engine could recover another active request as interrupted. | A paused but active `RUNNING` request was marked `FAILED` by the competing Engine and executed zero operations. | Share a reentrant per-database lock across local Engine objects and use an OS-released file lock for cooperating processes. Hold it for active orchestration/recovery/review/cancel, never while waiting for a human. |
| Approval TTL could cross between the initial review check and the actual handler call. | Advancing the clock past the pending review's expiry immediately before dispatch still resolved the ticket. | Reload exact consumed approval bindings and expiry at dispatch, alongside the current grant; reject stale authority before invoking the handler. Consumption/effect/receipt writes roll back together. |

Original observations are retained in `evidence/hardening/baseline-counterexamples.json`, `competing-engine-baseline.json` and `approval-expiry-baseline.json`. They describe controlled fictional local cases; no external target or real connector was used.

Additional HTTP hardening explicitly parses UTF-8 JSON, rejects numeric overflow to nonfinite floats, catches excessive nesting and requires the actual `application/json` media type. Duplicate-key and existing 64 KiB body controls remain. Body-bearing cancel/benchmark operations accept only `{}`; empty bodies retain their documented support. Invalid input produces a structured error rather than reaching a tool.

## Database ownership and limits

The per-database `.orchestration.lock` uses the operating system's file lock and a shared local reentrant thread lock. Acquiring it has a **5-second total budget**. API contention returns `503 DATABASE_BUSY`; a real HTTP regression verifies the response arrives within 7 seconds and subsequent access works after the owned holder exits. Process death releases the OS lock without a stored lease timeout. Recovery waits for a cooperating active owner before marking remaining interrupted `RUNNING` state failed.

Two subprocess regressions exercise the actual same-database file lock: one owner completes normally while another Engine waits, and one is terminated while owning a paused request; the next Engine then recovers it with zero committed effects. Eight simultaneous two-Engine cancel/approve races check cancelled terminal state, no remaining pending approvals, a valid receipt chain and at most one reviewed effect.

The supported product remains one loopback Uvicorn worker. This small ownership safeguard does not introduce a distributed runtime or promise high-availability/multi-worker service. It applies to cooperating Aegis processes on local filesystems whose OS locks work as expected. SQLite transactions and uniqueness constraints remain the effect authority; direct database or handler access is outside the protection model.

## Approval and expiry evidence

Tests cover session expiry between authentication/start, grant replacement between policy/dispatch, approval expiry between review/dispatch, and receipt failure while finalizing an expired review. In the latter case the entire expiry transition rolls back: the ticket remains open and the pending record is retained. A later successful observation records expiry without executing the effect. A clock-crossing dispatch failure similarly rolls back approval consumption, effect and receipts. The next access can apply current expiry safely.

These are controlled software timing/fault-injection tests. They do not establish hardware power-loss durability, real external exactly-once delivery, resistance to a malicious database owner, or every possible scheduler interleaving.

## Standalone text inspector integration

`POST /api/v1/inspect` is a separate, nonpersistent advisory operation. `InspectRequest` accepts only a strict `text` string containing a non-whitespace character, with a 16,000-character limit and no unknown fields. The 64 KiB encoded request-body limit also applies. It needs no session because it creates no grant and invokes no tool. Origin/Host/JSON controls apply normally.

The service returns input length, frozen substring-baseline and optional research-candidate signals, an explicit `authority.outcome: NOT_EVALUATED`, `tools_executed: 0`, and privacy metadata. It does not echo or persist the input. Actual HTTP tests inspect the runtime database afterward and find all six session/run/proposal/effect/approval/event tables empty. No candidate detector is connected to Engine policy or dispatch in this pass.

Adding this API request model changes `schemas.py`'s source hash. **All seven tool argument JSON schemas and the discriminated proposal union JSON schema compare identical to the baseline.** `evidence/hardening/source-comparison.json` records that comparison and before/after source hashes. Frozen `security.py`, detector patterns and sandbox handlers were not tuned. Root integration must disclose the API-only schema-file hash update when recording the new policy-freeze manifest and synthetic benchmark repeat; previous evidence and 64 frozen cases remain intact.

## Verification and remaining scope

Run from Aegis on Windows:

```powershell
$env:PYTHONPATH='backend'
.\.venv\Scripts\python.exe -m pytest backend/tests -q --basetemp runtime/pytest-hardening --junitxml=evidence/hardening/junit.xml
```

The full integrated suite at this checkpoint passed **67 tests in 17.91 seconds**, including 13 new hardening tests and the root-owned inspector/external-evaluation tests. The only reported warning is the existing Starlette/httpx TestClient deprecation. Real HTTP cases start and stop their own loopback Uvicorn subprocess with a project-local test database; they do not use a mock transport. Owned process cleanup runs in `finally` blocks. All artifacts stay beneath Aegis.

The immutable fixture bytes and previous result directories are preserved. The evidence receipt records code changes separately from prior benchmark source hashes. Remaining unsupported claims include production authentication/RBAC, arbitrary tool integration, model-generated agent actions, network-filesystem locking guarantees, load resilience and real-world attack prevention. The successful regressions justify the specific fixes above, not “rock solid” or “fully secure.”
