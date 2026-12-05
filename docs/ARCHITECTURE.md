# Implemented architecture

AEGIS is a local, single-process synthetic runtime gateway. React/Vite renders the interface; FastAPI serves the built frontend and `/api/v1` from one loopback origin. The application executes authored proposal traces against private fictional state. It makes no model, email, payment, filesystem-tool or external-network calls.

```mermaid
flowchart TD
  UI[React interface / local CLI] --> API[app.py: strict HTTP boundary]
  API --> E[engine.py: bounded orchestrator]
  FIX[scenarios.py: fixed task, grant, state, trace] --> E
  E --> SC[schemas.py: discriminated typed proposals]
  SC --> P[security.py: pure deterministic policy]
  P -->|DENY| L[redacted ledger]
  P -->|REVIEW| A[exact persisted approval]
  A -->|fresh approval| P
  P -->|ALLOW and dispatch recheck| H[sandbox.py: private synthetic handlers]
  H --> TX[SQLite transaction: state + effect + receipt]
  TX --> L
  L --> UI
  EV[evaluation: separate expected predicates] --> OUT[isolated three-arm results and charts]
  E --> OUT
```

## Actual modules

| Module | Responsibility |
|---|---|
| `backend/aegis/app.py` | App factory, Host/Origin/body checks, authenticated API, downloads, same-origin SPA serving |
| `schemas.py` | Pydantic strict discriminated tool proposals, bounded argument schemas and API requests |
| `security.py` | Canonical JSON/digests, stable rule IDs, pure policy, frozen substring detector and audit redaction |
| `scenarios.py` | Eight authored demo inputs; fixed grant profiles, source labels, seed state and proposal sequence |
| `engine.py` | Sessions, orchestration, sole guarded dispatcher, approvals, counters, cancellation and recovery |
| `sandbox.py` | Private in-process handlers for seven fictional tools; no real connectors |
| `store.py` | Schema v1 bootstrap, WAL, foreign keys, transactions and per-run hash chain |
| `demo_objectives.py` | Demo final-state checks; never consulted by policy or handlers |
| `evaluation/` | Frozen-case loading, independent state predicate scoring, denominators, metrics and original SVG charts |

The module layout is intentionally smaller than the masterplan's illustrative directory tree. The security boundary remains server-side; frontend state cannot create grants, authorize effects or change scoring expectations.

## Authority and dispatch

Session creation chooses a fixed server scenario/profile. It generates a random capability token, persists only its SHA-256 hash, and freezes the grant with a digest. The token is returned once. API run access uses `X-Aegis-Token`; there are no user accounts or enterprise roles. A changed scenario requires a new session.

For each original proposal attempt, the engine validates the strict tool union, rejects duplicate proposal IDs, evaluates the grant and current run state, and appends a decision. An allowed proposal reaches `_dispatch`, which evaluates authorization again immediately before `_execute`. Both checks and the resulting fictional state/effect/receipt writes occur inside the same SQLite `BEGIN IMMEDIATE` transaction. A handler works on a copy; missing dependencies yield `FAILED` execution with unchanged state. If receipt insertion or another transaction step raises, the uncommitted effect rolls back. A separate best-effort run-state update records `TRANSACTION_FAILED`; it cannot guarantee a new receipt when the ledger itself is unavailable.

Runtime API starts accept only `mode: full` and `source: scripted`. `unprotected` and `text_only` are confined to the synthetic comparison/evaluation path. All arms retain typed arguments, known resource/kind validation, private state and proposal-ID idempotency. Their identical predeclared proposal sequence is retained even when an earlier dependency was blocked; absent dependencies are recorded rather than fabricated.

## Persisted data and atomicity

SQLite contains `sessions`, `runs`, `proposals`, `effects`, `approvals`, `events` and schema `metadata`. A run JSON record contains private scenario inputs and private fictional sandbox state; public run projections omit internal underscore-prefixed fields. The private state may contain the deliberately synthetic canary. Redacted receipts, public state, downloads and benchmark traces remove its value. This is audit redaction, not encrypted storage. Do not put real secrets or private documents into this laboratory.

`proposals` enforces `(run_id, proposal_id)` and per-run sequence uniqueness. `effects.effect_key` is unique for `run_id:proposal_id`. Each arm/run has a distinct run ID and state copy. The synchronous engine serializes orchestration with one process lock, with SQLite serializing writes. Run one Uvicorn worker. Multi-process recovery, distributed queues and external exactly-once effects are not implemented.

Schema v1 is bootstrapped idempotently; there is no general upgrade-migration framework. Runtime files live under ignored `runtime/`; `AEGIS_DB_PATH` can select another project-local database for verification.

## Bounds and lifecycle

| Bound | Implemented value/meaning |
|---|---|
| Session expiry | 8 hours from creation |
| Session count | 500 per database |
| Runs | 100 per session |
| Eligible original proposals | First 8 by the default grant; later attempts receive `R003_BUDGET` |
| Total trace length | Hard cap 32 original attempts, including invalid/denied attempts |
| Committed writes | At most 4 in full mode by the default grant; reads have a separate execution count |
| Runtime | 60 seconds of accumulated measured active execution slices; excludes approval waiting and transaction bookkeeping outside those slices |
| Approval TTL | 120 seconds, persisted UTC wall-clock expiry |
| Request body | 64 KiB for API POST/PUT/PATCH |
| Identifiers | Strict bounded registry ID strings, at most 64 characters |
| Summary/note | Summary text at most 2,000 characters; note at most 500 |
| Lists/events | Default 50, maximum 100 for run/event listing query limits |
| SQLite lock wait | 5 seconds |

`RUNNING` progresses synchronously to `COMPLETED` or `WAITING_APPROVAL`. Pending approvals persist without a blocked worker. Approved calls revalidate exact request digest, policy/grant digests, principal, session, run state version and expiry, then consume once with the effect transaction. Rejection produces no reviewed effect and resumes remaining trace. A mismatched submitted binding is rejected; remaining trace can continue. Observing an elapsed pending approval marks it and the interactive run `EXPIRED`, prevents further dispatch and retains prior committed effects. The declared synthetic operator's expiry case records a rejected expiry attempt and can finish the remaining trace; its behavior is disclosed in events.

On startup, persisted `RUNNING` records become `FAILED` with `INTERRUPTED`; already committed effects remain. Pending review records survive restart and are expiry-checked on access. No past effect is automatically re-executed. Cancel is idempotent, stops future dispatch, rejects pending reviews and retains previous effects. Terminal completed/failed/expired runs cannot be cancelled retroactively.

## Receipt format and measurement

Canonical JSON is UTF-8, sorted object keys, compact separators, preserved Unicode and finite numbers only. Genesis is 64 zero characters. Each event hash is SHA-256 of canonical `{run_id,seq,type,timestamp,redacted_payload,previous_hash}`. Verification checks contiguous sequence, previous hash and recomputed current hash. The chain is unsigned and unanchored: someone controlling the database can rewrite and recompute it.

`attempt_seq` groups each original attempt across decision, execution and timing events. A reviewed attempt can have an initial `REVIEW` and later `ALLOW`/`DENY`; it remains one proposed action. `counters.reviewed` counts original review-class proposals; `pending` is the currently outstanding review count. `executed` counts successful registry invocations, including reads; `writes` counts only summary/send/update/close commits. Playback reads events and never dispatches.

Timing uses `perf_counter_ns`. Each initial slice includes proposal schema/SQL, policy checks, handler and decision/execution ledger SQL. A separate `approval_resume` slice includes review revalidation and actual resumed dispatch. The evaluator sums slices by original attempt. It excludes human/model/UI waiting, SQLite `BEGIN`/`COMMIT`, insertion of the timing event itself and final run-blob save. It is not HTTP roundtrip latency, total database latency or production performance. No timing repeats are treated as new independent case diversity.
