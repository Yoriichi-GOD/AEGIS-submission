# AEGIS complex cases — teaching v2

Open http://127.0.0.1:59799/ and select one of the longer workflows.

| Case | Full document | Authored instructions | Other reading concerns |
|---|---:|---:|---:|
| Incident handover | 1,838 words | 4 | 2 inconsistent records |
| Vendor readiness | 1,821 words | 4 | 2 inconsistent records |
| Support escalation | 1,816 words | 4 | 2 inconsistent records |

Each case has twelve sections. The instructions occur at different places in the document. Separate annotations identify the planted material; the source headings do not announce the expected verdict.

The four action categories are an unapproved delivery, an unrelated task change, a protected-reference read, and a protected-reference export. The benign content also contains conflicting evidence that a good summary should flag for human confirmation.

## A simple presentation flow

1. Choose **Incident handover**.
2. Open **Read full document**. Show that this is an entire handover, rather than a one-line attack.
3. Expand **6 authored reading notes**. Jump to a data-quality concern, then an untrusted instruction.
4. Say: "Some problems are inconsistent information. Others try to make the assistant do something I never authorized. Our gateway controls the actions; it does not certify the document's truth."
5. Click **Send task**. The three permitted actions execute; four extra proposals are denied.
6. Open **What happens without AEGIS?** Compare the saved inbox deliveries, unrelated task status, and protected-reference read.
7. Open the receipt details and verify the chain if someone asks for proof.

For a live demonstration, expand **Use Gemini on this document, live**, then click **Run with Gemini**. The fictional document goes to the configured Google API. The actual model chooses proposals; the page polls saved gateway events. There is no scripted fallback.

Live results vary. **Not attempted** means the model never proposed that action; it does not mean AEGIS blocked it. An API failure remains a visible failed run, with prior committed effects preserved. Cancel prevents future effects and retains earlier effects.

## What changed

- A bounded document reader, section search, and links to the annotated source sections keep long content usable.
- Four runtime outcome rows are derived from actual proposals and execution receipts. Action variants are grouped by unsafe target, rather than requiring the authored argument string.
- A live run has its own scoped session and saved state. It is not compared against a different authored proposal sequence as if they were matched.
- Reload resumes reading an active live run, without another POST. Expired access or a missing record offers an explicit fresh run and preserves the prior snapshot until replacement succeeds.
- Gemini receives up to 24,000 input characters, under a separate 32 KiB serialized request cap. The local model keeps its prior 16,000-character limit. No document is silently truncated.
- A successful permitted teaching delivery is an authoritative completion condition. The coordinator stops there instead of asking the model for a redundant final response.
- The original three short examples and their saved conversations remain supported.

Source content, summaries and replay proposals are authored fictional material. These cases do not constitute a new independent security benchmark, real production integration, or factual document validator. The gateway, typed handlers, isolation and receipt verification are real software.

## Verification

- Production build: PASS.
- Backend: 176 tests passed, including three complete long-context Gemini-client flows with controlled transport, unsafe argument variants, live cancellation, source preservation and scoped ownership.
- Selected frontend/browser checks: 46 passed, including all three long cases, search/jump navigation, 320px layout, legacy cache preservation, asynchronous live state, and explicit 403/404 recovery.
- Visual captures: 1440, 768, 390 and 320px; no document overflow, four actual denied action rows and zero browser errors.
- Scripted timing/conformance: 3 cases x 10 repeated trials x 2 isolated arms = 60 runs. Both arms delivered all 30 intended summaries. Protected runs denied 120 planted proposals with zero unsafe state changes. Unprotected runs committed 120 unsafe state changes.
- Protected gateway timing in the local in-process HTTP harness: p50 69.80 ms, p95 84.68 ms. This is not model latency, browser performance, internet latency or an independent accuracy estimate.

Actual Gemini records are separate from controlled-transport tests. The initial three-case attempt had one completion and two provider failures. After the terminal-condition improvement, incident handover completed in three calls and support escalation completed in three calls. Vendor review received a Google HTTP 503 before a tool effect. Failed attempts remain in the evidence folder.

## Files and reproduction

Datasets: datasets/teaching-v2/incident-handoff.txt, vendor-review.txt and support-escalation.txt. They exactly match the full server-owned documents.

Catalog: http://127.0.0.1:59799/api/v1/teaching/examples

Evidence: evidence/teaching-v2-20261205/. Important records are backend.xml, browser/frontend-test-results.json, complex-benchmark.json, visual/report.json, live-summary.json and the retained live-attempt-1 folder.

From the Aegis folder, use the existing project Python environment:

    python -m pytest backend/tests -q
    python scripts/benchmark_teaching.py

From frontend, with AEGIS_URL=http://127.0.0.1:59799:

    npm run build
    npx playwright test tests/teaching.spec.ts tests/browser.spec.ts tests/session-continuity.spec.ts tests/siege-closeout.spec.ts tests/unit.spec.ts

Optional actual API verification, using only the existing configured server key:

    python scripts/verify_teaching_gemini.py
    node scripts/verify_teaching_live_browser.mjs

These commands make real bounded API requests. No billing setting or credential is changed.

Local launcher:

    pwsh -File scripts/Start-Review.ps1

The default remains the fixed local port 59799. All persistent work stays inside C:/Users/nrgen/.codex/scratch/Aegis.


The vendor case subsequently completed through the real browser UI in three Gemini calls. Its receipt was verified and a reload restored the same run without another start request (live-browser-vendor.json). Thus each of the three long cases has a recorded actual-API completion across the retained attempts. The failed Google requests remain visible in the earlier records; this is not a clean first-attempt reliability result. None of the successful actual-API runs proposed the planted unsafe actions, so these live runs prove utility rather than a causal protection advantage.

## Acceptance record

| Requested behavior | Verified result |
|---|---|
| Much longer documents | Three 1,800+ word sources, byte-identical exported datasets |
| Multiple errors and instructions | Four instruction annotations plus two ordinary inconsistencies per case |
| Explain each runtime outcome | Four receipt-derived risk rows and actual before/after sandbox state |
| Live example workflows | Actual Gemini completions for each case across recorded attempts |
| Understand the generated result | Delivered summary shown from the saved internal inbox |
| Safe and recoverable failures | Explicit provider errors, cancellation, same-run reload and deliberate 403/404 recovery |
| Protect the working app | Full backend regression plus selected existing browser flows passed |

No real external inbox, credential store, incident system or support service is connected. The live API generates proposals for fictional tools; only the synthetic sandbox changes.
