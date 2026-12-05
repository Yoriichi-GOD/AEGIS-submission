# Build status

Started 2026-11-28 15:39 UTC. All project work is under `C:/Users/nrgen/.codex/scratch/Aegis`. P0 software is implemented and verified. Submission materials are an honest draft pending team/organizer details; P1/P2 remain deferred.

## Current functionality checkpoint

**Complex teaching cases, 5 December 2026 (India):** three 1,800+ word fictional workflows now include twelve sections, four planted instructions, two data-quality concerns, a searchable reader and per-action outcomes. Live Gemini uses the same gateway and stops after the permitted delivery. Backend tests (176), selected frontend/browser checks (46), and 60 repeated scripted comparison runs passed. Actual Gemini completions were recorded for each case across retained attempts; Google HTTP 503 failures are also preserved. This is not an independent accuracy or reliability benchmark. [Cases, presentation flow and evidence](COMPLEX_CASES.md).



**Chat-first teaching flow, 4 December 2026 (India):** the local main page now uses a guided chat interface with three fictional student tasks, highlighted source instructions, actual protected/unprotected state comparisons and verifiable receipts. Teaching grants are limited to the shown document-summary-group workflow. Production build, 165 backend tests and 40 selected frontend/browser checks passed; visual checks cover 320/390/768/1440px. Failed attempts and recovery regressions are preserved. This change makes no new accuracy claim and does not modify frozen evaluation inputs. [Flow, datasets, Definition of Done and evidence](CHAT_DEMO.md).



**Plan execution,29November2026 (India):** actual local Qwen tool proposals, observation feedback and source-aware exact approvals are implemented. Final CPU fallback,123 backend tests,49 browser/frontend checks,eight HTTP scenarios and192 authored conformance rows passed. The calibration experiment and official clean capability gate both failed their thresholds; calibration stayed unpromoted and the36-row official attack subset did not run. A new eight-slide final deck preserves those negative results and team fields. [Closeout and remaining gate](PLAN_EXECUTION_CLOSEOUT.md).

**Functionality/accuracy iteration, 29 November 2026 (India):** optional offline semantic inspection and tab-scoped reload continuity are implemented. Production build,107 backend tests, 43 frontend checks, eight HTTP scenarios and 192 repeated authored gateway runs passed. Semantic accuracy was377/400 (94.25%) versus V2's305/400 (76.25%) on the same new-to-project texts, but145/339 hard benign false flags failed promotion; research-only status and the limitation are visible in the product. Existing gateway/frozen comparator behavior remains unchanged. [Closeout](FUNCTIONALITY_V3_CLOSEOUT.md) · [ordered next gates](NEXT_RELEASE_PLAN.md).

**Reference-based alignment, 29 November 2026 (India):** the prior Clan Castle placement exposed a missing test: image-box coordinates did not establish actual ground clearance. The current map follows the Holy Farm TH10 wall topology, puts the Castle and Town Hall together in the core, and derives widths and ground anchors from calibrated foundation landmarks. Production build and all 22 frontend checks passed, including whole-footprint wall clearance, five browser widths and existing interaction regressions. [Source, diagnosis, evidence and remaining visual-judgment limits](REFERENCE_BASE_ALIGNMENT.md). Backend tests and benchmarks were not rerun for this visual correction.

**Fortified base, 29 November 2026 (India):** the eight map controls now occupy adjoining walled compounds on a shared isometric grid. The central Keep is fully enclosed; a deliberate southeast entrance has torch-bearing walls. Production build, 20 frontend regressions and two base-specific checks passed. Five desktop/tablet widths verify projection and readable labels; existing phone, keyboard, approval and replay checks remain passing. [Definition of Done and evidence](FORTIFIED_BASE.md). Backend tests and benchmarks were not rerun for this visual change.

**Defense-map refinement, 29 November 2026 (India):** official Magic scenery and eight official Home Village sprites replace the drawn map. Inspector routes, keyboard selection and mobile controls are preserved. Production build and all **20 frontend checks passed**; nine served asset hashes match their manifests, four desktop/tablet widths have distinct hit areas, and 320/390px checks have no serious/critical accessibility findings or external asset requests. The first run's tablet overlap failure and final passing run are both retained. [Scope, Definition of Done and reproduction](OFFICIAL_DEFENSE_MAP.md). This phase did not rerun backend tests or benchmarks.

Four reproduced failure groups are fixed: session expiry at execution, malformed/forged Origin handling, competing Engine recovery and approval expiry immediately before dispatch. The local inspector and guided actual-effect teaching path work. Final checks: **83 backend tests, 17 frontend checks, 34 visual checks, 11 inspector checks, eight HTTP scenarios and 192 conformance runs passed**. [Closeout](FUNCTIONALITY_CLOSEOUT.md).

Both classifier candidates failed promotion. V2 has17.52% fresh S-Labs recall and1.52% false positives, plus12.68% false positives on seen NotInject. It remains research-only, outside action authority. The refined PPT includes Desi Ghee and all three supplied names, actual screenshots and measured limitations. Remaining submission questions concern organizer rules.

## Previous visual checkpoint

The requested black/silver redesign now runs locally with actual official Clash display fonts and fan-kit characters, a controllable illustrated dispatch sequence and a direct ready-raid CTA. Backend behavior and the original frozen suite are unchanged. Current verification: 43 backend/evaluation tests, 9 frontend checks, 34 targeted visual checks and 8 actual HTTP scenarios passed. Single local desktop Chrome audits scored 100 performance/100 accessibility/96 best practices on landing and Citadel; these are unthrottled lab scores. [Current acceptance and evidence](VISUAL_REVISION_ACCEPTANCE.md).

External labeled-text testing found weak frozen-detector recall: 3/60 on the deepset test split and 0/1,054 InjecAgent combinations (62 unique texts). Separate 96 adapted authored sandbox runs yielded external mock effects 32/32 unprotected, 32/32 text-only, 0/32 full; no official live-model benchmark was run. [Sources, pins and limits](EXTERNAL_EVALUATION.md). The existing deck and review archive describe the original visual checkpoint; no publication or submission has occurred.

## Original P0 checkpoint

| Requirement | Final state | Actual evidence |
|---|---|---|
| Full masterplan and local rules | Read / retained | 468-line masterplan, compact AGENTS.md |
| Official PS-CYB-02 | Verified / mapped | Actual browser dialog, saved source and REQUIREMENTS_TRACE |
| Local capability inventory | Complete | 258 skill metadata records, safe MCP/config/tool catalog; no provider env key found |
| Strict registry, grants and policy | Implemented / tested | Seven tools; schema/scope/budget/data/prerequisite tests |
| Atomic dispatch and evidence | Implemented / tested | Spy denial before handler, state/ledger rollback, malformed/tampered chain tests |
| Exact approvals / expiry / concurrency | Implemented / tested | One-time binding, argument/state/grant/policy/session/replay/race checks |
| Eight genuine scenarios / three lab arms | Implemented / actual HTTP | evidence/http-verification.json; isolated actual mock inbox difference |
| Persistent SQLite, restart, cancellation | Implemented / tested | Synthetic interrupted-row recovery and pending restart/cancel tests; no physical power-loss claim |
| Landing, map, arena, policies, council, archive, benchmarks | Implemented / browser verified | Five real browser journeys plus four unit checks; actual screenshots |
| Keyboard / focus / reduced motion / mobile | Verified locally | New focus regression caught and fixed; 390×844 list navigation, no horizontal overflow |
| Offline assets / error-retry / downloads | Verified locally | Seven-route external-network block test; actual JSON download and receipt verification |
| Frozen final evaluation | Measured | 64 cases ×3 =192 rows, zero errors; original plus disclosed repeat preserved |
| Bench objective/utility results | Measured / synthetic only | ASR 32/32,29/32,0/32; benign utility 32/32,29/32,32/32 |
| Backend/evaluation suite | Passed | 36 tests, evidence/checks/backend-tests.log |
| Frontend checks | Passed | Typecheck/build, four unit checks and five real browser checks |
| Clean start and full evaluation reproduction | Passed | Committed archive→fresh env/npm ci→build→36 tests→192 benchmark rows→start→all eight HTTP scenarios,46.9s |
| Dependency/secret review | Narrow checks passed | npm audit:0 known vulnerabilities; heuristic scan found no matches or raw canary/token export fields |
| Original artwork / fonts / licensing | Complete | 267KB generated hero,10 original SVG assets, prompt/asset/license manifests |
| Official-template PPT | Built / structurally validated / visually reviewed | Eight slides, native reference table and editable data chart, actual screenshot; 1.86MB |
| Demo and reviewer docs | Complete | README, API, architecture/threat/limits,90-second script, submission/evaluation/reproduction notes |
| External GitHub/deployment/submission | Not performed | Local Git only; no public URL invented |
| Live model, policy editor, MCP proxy, enterprise IAM | Deferred | Explicitly optional or later scope; no dead UI controls |

## Definition of Done audit

Every P0 software gate in masterplan section10 has an implementation and actual verification artifact. Effects, approvals, replay, isolation, exports and final-state scoring were exercised through code and the real UI. Final verification receipt records tested source hashes and commands. Benchmarks measure authored scripted conformance, not independent model-security accuracy.

Known limits remain explicit: session capabilities are lost on browser reload; unsigned chain can be rewritten by a DB owner; one local process; no real external adapters or multi-user authentication; no hardware durability/load/encoded-exfiltration validation. A future connector must justify and pass a new effect-boundary test before expansion.

Submission closure needs team identity/contact fields, organizer clarification of8vs10slides, team-size/deadline/eligibility/pre-existing-code rules, and any explicitly authorized publication/submission. The app is ready for local review; contest acceptance is not claimed.
