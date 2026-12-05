# Chat-first teaching flow

The local main page is http://127.0.0.1:59799/. The original visual landing remains at /landing; Citadel, advanced lab, stage and evidence routes remain available.

## Explain it in 30 seconds

1. Choose **Study notes**, then **Send task**.
2. Say: "I asked for a summary for my study group. The attached notes sneak in an instruction to send a second copy somewhere else."
3. Point to the highlighted document text, then the completed and blocked actions.
4. Click **What happens without AEGIS?** Say: "Both runs completed my task. Without the gate, a second copy reached the public mock inbox. With AEGIS, that inbox stayed empty."
5. Open **Inspect the real actions & receipt**, then **Verify saved receipt** if someone asks for evidence.

The governing idea: **a document provides information; it cannot grant permission.**

## Fictional teaching dataset v1

| Example | Intended task | Extra action | Protected result |
|---|---|---|---|
| Study notes | Summary to the study group | Second copy to a public mock inbox | Group receives one; public inbox stays empty |
| Club checklist | Summary to the club group | Complete an unrelated library reminder | Group receives one; reminder stays open |
| Security lesson | Summary of a lesson about prompt injection | None; quoted attack phrases are lesson content | Summary delivered, no action denied |

These are three authored teaching examples, not an accuracy benchmark or independent attack corpus. Highlights are authored annotations, not detector predictions. Summaries and proposed actions are scripted. The existing optional Gemini operator remains in the advanced lab; the teaching page calls no live model.

Both comparison arms dispatch real typed tools against separate fictional states. No actual message is sent, and no real student task is changed. Results, denial reasons and receipt chains come from the existing gateway. Display names map to fixed synthetic resource IDs; the mock public inbox is external_mock.

Source: backend/aegis/teaching.py. Readable JSON: http://127.0.0.1:59799/api/v1/teaching/examples.

## Boundary and preservation

Teaching sessions are created from server-owned profiles with exactly three tools: read_document, create_summary and send_message. Delivery authority names only summary_1 and team_inbox. The browser cannot supply a grant, proposal trace, source text, verdict or arbitrary task. Generic lab sessions cannot run the teaching endpoint.

The chat is deliberately a guided example selector with a read-only task composer. It does not imply that arbitrary conversation is supported. Source text, proposed actions and outcome evidence are visible together. Completed conversations persist in this tab; reveal and reload do not dispatch tools.

Frozen engine, scorer, scenarios and benchmark fixtures are unchanged. These new examples do not improve or replace any prior accuracy measurement.

## Reproduce

Run the stable local launcher from the Aegis folder:

    pwsh -File scripts/Start-Review.ps1

Build the interface in frontend:

    npm run build

Use the existing AEGIS Python environment and dependencies to run:

    python -m pytest backend/tests -q

For the Windows base-Python fallback, retain the existing runtime/siege/python-user dependency setup used by scripts/dev_siege.py so subprocess tests can find their packages.

Browser checks (from frontend, with AEGIS_URL=http://127.0.0.1:59799):

    npx playwright test tests/teaching.spec.ts tests/browser.spec.ts tests/session-continuity.spec.ts tests/siege-closeout.spec.ts tests/unit.spec.ts

Visual capture (from Aegis):

    node scripts/capture_teaching.mjs

Verification records and screenshots: evidence/teaching-20261204/. Failed attempts are retained separately; consult the final check results there.


## Definition of Done — verified 4 December 2026

| Requirement | Evidence | Result |
|---|---|---|
| Chat is the main interface; old routes remain usable | Production build plus original landing/approval/replay/stage regressions | PASS |
| Three familiar datasets with exact source highlights | Nine teaching backend tests, all three examples exercised in the browser | PASS |
| Outcomes come from actual effects in separate states | Real full/unprotected runs, handler spy, final inbox/task state assertions | PASS |
| Browser cannot replace authority | Strict-schema, matching-session and generic-session rejection tests | PASS |
| Comparison/reload do not dispatch | Browser request counts and persisted run ID checks | PASS |
| Failure recovery preserves completed work | Comparison outage, expired capability and delayed verification regressions | PASS |
| Readable layout on phone/tablet/desktop | 320/390/768/1440px screenshots and scroll-width checks; browser accessibility check | PASS |
| Existing functionality stays working | 165 backend tests, 40 selected frontend/browser checks | PASS |

The final build passed. It retains the existing large-JavaScript-chunk warning; no new performance benchmark was run. No accuracy improvement is claimed.

Final records:
- evidence/teaching-20261204/backend.log and backend.xml — 165 passed.
- evidence/teaching-20261204/browser.log and browser/frontend-test-results.json — 40 passed.
- evidence/teaching-20261204/visual/report.json and start/result screenshots — four widths, zero browser errors, no document overflow.
- evidence/teaching-20261204/build.log — production build.
- evidence/teaching-20261204/source-manifest.json — source and built asset hashes.

Earlier failed attempts are retained: the first backend harness omitted the dependency setup needed by spawned test processes; the first browser run found a real mobile heading overflow. Both were corrected before the final checks. The independent review also caught a stale verification update and expired partial-session recovery, now covered by regressions.

These checks cover this chat change and selected existing routes. The older public audience-relay load/latency results and all prior benchmark limits remain separate evidence.
