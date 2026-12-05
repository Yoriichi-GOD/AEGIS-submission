# Tab session continuity

The user-authorized continuity change preserves access after a page reload. It deliberately changes the original memory-only browser-capability choice: capabilities may now live in a bounded **sessionStorage** entry for the current origin/tab. The server still creates and validates authority; browser cache metadata cannot expand a grant.

## Observed problem and resulting behavior

The original production application was exercised in a real browser: a protected synthetic run produced an inspectable receipt, but reloading its `/archive/run_…` URL removed the active session and receipt context. `evidence/functionality-v3/sessions/baseline-reload.json` and its screenshot retain that observation.

The Store now restores the session's current server grant and run list using authenticated GET requests. It also retrieves a selected/deep-linked run directly when it is outside the recent list. It validates response/session/scenario ownership before making a capability active. A deep link selects its owning cached session; subsequent explicit session switching stays isolated. Receipt state is fetched anew; it is not reconstructed from browser-stored verdicts.

Reload does **not** start a raid, replay an effect, approve a request or submit inspected text. A waiting review remains waiting until an explicit decision, unless the server finalizes its elapsed expiry on observation. Server expiry observation may append expiry receipts but never executes the reviewed tool. The browser tests check that restoration emits no API POSTs and preserves the run's effect counters.

## Cache contract and bounds

`frontend/src/lib/session-cache.ts` owns key `aegis.tab-sessions.v1`:

```text
version: 1
savedAt: timestamp in milliseconds
sessions: [{id, token, scenario_id}]
activeSessionId: id or null
selectedRun: {id, sessionId} or null
```

Only capability metadata and the selected run reference are cached. No grant body, trace, receipts, raw text, source excerpt, model output or sandbox state is stored. **localStorage is not used.** Tokens are passed in the existing request header, never URLs, notices or evidence files.

The cache accepts at most 12 sessions and 16 KiB of serialized metadata. Values use strict bounded ID/token formats, known version/fields, distinct session IDs and valid active/selected owner references. Metadata older than eight hours or more than one minute into the future is discarded. Backend expiry is independent and remains authoritative; updating a cache timestamp does not extend a server session. When more sessions exist in memory, the active/selected owner is retained before older cached entries.

Malformed cache data is cleared before any authenticated restoration call. A structurally valid but rejected/expired capability is removed. Valid surviving sessions can still restore. Transport/server failures retain metadata and present a Retry state rather than silently deleting usable access. On an explicit later raid action, an existing session is checked with the backend before reuse; a rejected session can be replaced by a fresh one only as part of that user action. Storage denial falls back to memory with a visible continuity-unavailable notice.

## Forget and isolation semantics

The Store exposes `forgetSessions(): void`. It clears this tab's capability cache, sessions, selected receipt and in-memory run list; generation checks keep late asynchronous responses from rehydrating forgotten state. The root UI owns the **Forget sessions in this tab** button. Forgetting does not call a server mutation, delete receipts, revoke a copied capability or undo committed effects. A request already dispatched before forgetting can still finish on the server. A new explicit raid creates a new session.

An independently opened new tab has no session entry from the original tab. This is browser storage scoping, not cryptographic isolation: browsers may copy sessionStorage when duplicating a tab or opening a tab with an opener, and same-origin scripts/extensions with sufficient access can read it. Browser session-restore settings may retain a tab beyond a browser restart. Use Forget before handing over a shared browser; backend expiry still limits surviving tokens. No enterprise login or capability-recovery service is claimed.

## Verification

The new Playwright file is `frontend/tests/session-continuity.spec.ts`. Traces and automatic failure screenshots are disabled for these capability-bearing tests so headers/cache values cannot leak into retained artifacts. Curated screenshots show the actual UI, without tokens. Assertions and JSON evidence record counts, IDs, status and verification outcomes only.

Checks cover real receipt reload/verify/export; pending-review reload; owning-session deep links and manual switching; a fresh independent tab; broken/unknown/oversized/duplicate/token-malformed/locally expired caches; real backend rejection; temporary restore outage and retry; Forget with unchanged server state; and metadata limits/no grant persistence. An additional opt-in case expires only the uniquely created test session in the isolated candidate database and proves a real backend expiry response removes cached access before explicit recovery.

Start an isolated candidate in a separate terminal before the optional expiry test (the ordinary app can keep running on62430):

```powershell
cd C:\Users\nrgen\.codex\scratch\Aegis
$env:PYTHONPATH='backend'
$env:AEGIS_DB_PATH='C:\Users\nrgen\.codex\scratch\Aegis\runtime\functionality-v3.sqlite3'
.venv\Scripts\python.exe -m uvicorn aegis.app:app --host 127.0.0.1 --port 62432 --no-access-log
```

Run the complete 16-case continuity check against that isolated candidate, after the frontend production build:

```powershell
cd C:\Users\nrgen\.codex\scratch\Aegis\frontend
npm run build
$env:AEGIS_URL='http://127.0.0.1:62432'
$env:AEGIS_EVIDENCE_DIR='../evidence/functionality-v3/sessions'
$env:AEGIS_TEST_DATABASE='C:\Users\nrgen\.codex\scratch\Aegis\runtime\functionality-v3.sqlite3'
npx playwright test tests/session-continuity.spec.ts
```

The expiry case is registered only when `AEGIS_TEST_DATABASE` is explicitly set. It resolves the actual database path, checks it remains beneath Aegis/runtime, verifies the created session's scenario, and changes only that test session's expiry. Never point this optional case at the user's ordinary demo database. Without the variable, 15 tests run and no database expiry mutation is attempted.

The backend baseline for this phase was independently rerun: **83 tests passed in 15.19 seconds**, with JUnit retained under `evidence/functionality-v3/backend/`. That result is a snapshot before root's current detector changes. Current continuity results and source hashes are recorded under `evidence/functionality-v3/sessions/`; root performs the final integrated backend/frontend checks after its separate changes settle.

A later integrated regression also reproduces and fixes Forget during an expired-session check: after the access is cleared, the rejected in-flight GET must not cause a new session POST. Epoch guards now stop before cache mutation or session creation. The red log and final passing regression are retained in evidence/functionality-v3/integration.
