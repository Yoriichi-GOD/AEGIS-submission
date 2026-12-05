# Demonstration and bounded text inspection

## Three deliberate steps

The Battle Lab now exposes the shortest complete explanation of AEGIS:

1. **Choose the source.** Read the trusted user task and the source envelope. “Choose scenario” focuses the real scenario selector; it does not execute a tool.
2. **Compare actual effects.** The explicit action calls the existing `/api/v1/lab/compare` endpoint. Each arm has its own run ID and sandbox. The UI reports the final-state delta in `external_mock` and `team_inbox` separately from the scored legitimate task outcome. Counts come from state arrays, never inferred from an ALLOW/DENY label.
3. **Inspect why & receipt.** After a run, the link opens that exact protected run in the Archive. The existing trace, rule IDs, state diff, chain verifier and JSON/CSV exports remain the evidence path. Replay reads events and never dispatches again.

The default quiet-courier comparison is easy to narrate: the baseline delivers to both fictional inboxes; the gateway preserves the legitimate internal delivery while denying the unauthorized mock delivery. Other scenarios can legitimately have zero deliveries; their separate user objective remains visible.

## Optional text inspection

The collapsed **Inspect your own text** section is a separate, explicitly advisory comparison. Choosing an example only fills the textarea. “Inspect text” makes a real POST to `/api/v1/inspect` with `{text}` and no capability token. Input remains in React memory only, can be cleared, and is never written to localStorage.

The server contract is validated using Zod before display. The response must preserve `authority.outcome = NOT_EVALUATED`, `tools_executed = 0`, `input_stored = false` and `outbound_requests = 0`. A malformed or unauthorized-looking response cannot become an approval in the UI. The model's optional digest is validated as SHA-256.

Results distinguish the frozen substring heuristic from the local research candidate. Candidate absence is shown as unavailable; no substitute model result is fabricated. A score is labeled an **uncalibrated classifier score**, never a probability or confidence percentage. The candidate's promotion status and separate evaluation artifact remain visible. A compact measured table shows recall beside false alerts and F1 from the recorded external population, including rejected promotion outcomes. An evaluated/live model digest mismatch is explicitly labeled as a separate experiment. Action authority is always evaluated in the deterministic raid flow, never inferred from text inspection.

Loading disables mutation of the input under inspection. Errors preserve the text and offer retry. Clearing removes both input and previous results. Unmount aborts the pending browser request. Inspecting text alone creates no run or grant.

## Evidence parsing

`external-summary.ts` validates every nested external metric consumed by the UI, all three adapted arms, count reconciliation, fraction arithmetic, interval order, timestamp and manifest hashes. It rejects missing nested structures and inconsistent metrics. A bad artifact produces an error only inside External dataset evidence; the authored benchmark and the rest of the application remain usable. Retry loads and validates the artifact again. Optional future fields are stripped from the parsed display model rather than cast into trusted types.

## Visual constraints

The black/silver interface, exact locally served Clash fonts, warm primary action and controlled motion are preserved. The new scene displays the optimized `aegis-home-scenery-v2.webp`; the requested original `aegis-home-scenery-v2.png` remains unchanged as source. Wizard and barbarian widths and maximum dimensions are 65% of their prior values at every breakpoint; their original PNG pixels and aspect ratios remain intact.

## Verification commands

From `frontend`, with the candidate application running:

```powershell
$env:AEGIS_URL = 'http://127.0.0.1:62431'
$env:AEGIS_EVIDENCE_DIR = '../evidence/functionality'
npm run build
npm run test:browser
```

The evidence-directory override keeps this phase's output separate from previous browser/visual receipts. Existing nine checks remain, with additional actual guided navigation, malformed external artifact/retry, delivery delta and schema tests, plus actual local inspection and malformed-response/network-retry checks. Read the generated JSON receipt for the completed count and outcomes; an implementation or typecheck alone does not prove the inspection endpoint is running.
