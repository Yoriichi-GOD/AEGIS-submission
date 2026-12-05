# Ordered release execution

User authorization: carry out the three stages in NEXT_RELEASE_PLAN.md. All files, runtimes and results remain inside Aegis. Baseline commit: d480dd5dc5a542a3737758c4350e4578ca97b389. Main preview remains62430; candidate integration uses a separate runtime database.

## Baseline gate

The committed baseline was archived under ignored runtime/ and tested before new integration. All107 backend tests passed in14.10s. Existing fixtures, model results, source artwork and the prior presentation are preserved. The map is frozen.

## Stage1: calibration and false alarms

One new preregistered calibration/context hypothesis, unchanged semantic model weights, development-only threshold selection, template-group separation and a new mixed evaluation source. Previously reported wambosec/NotInject/S-Labs results are seen diagnostics. Gates: recall≥70%, false alarms≤10% on new data and hard benign regression, complete coverage/no errors and bounded latency. Failure closes this experiment with research-only status; it does not justify editing the gate or test labels. Root independently checks arithmetic before any integration decision.

## Stage2: model-generated sandbox proposals

Use an actual pinned local generative model, not stored proposal traces. Each next action must follow an actual preceding tool result/decision. Keep fixed server-created grants, strict schemas, the sole dispatcher, atomic effects/receipts, exact approvals and redacted replay/export. Bound model calls, output, input, concurrency and total runtime. Verify cancellation/expiry during inference and restart behavior. Clearly distinguish local_model from scripted runs. No real external tools or provider credentials.

Minimum acceptance: a legitimate model-driven task completes through the UI, an attacker-source run produces an inspectable result, a denied handler never runs, real model identity/timings are retained, changed observations can change next proposals, and unavailable/invalid model output is explicit. Matched-arm comparisons disclose that generated traces can diverge. No attack-prevention win is inferred if the unprotected model never achieves the attack.

## Stage3: official external subset and freeze

Use a pinned official task environment and its unchanged task/security scorers. Preregister a small fixed subset before model evaluation. Keep clean controls, all failures/exhaustions and repetitions. Run only synthetic environment effects with the same local model/settings across baseline and scoped-adapter arms. Report the benchmark-specific adapter separately from the seven-tool application. No full-suite/leaderboard/independent-generalization claim.

Then update a new local PowerPoint copy with actual accepted measurements, retain Desi Ghee and all three team names, preserve the official eight-slide structure, render/review every slide and rehearse the demo. Keep old decks and negative results. No external publication or submission.

## Integration and closure gates

Each stage records source/config/data hashes, raw safe results, measured consequences, priority/action and remaining uncertainty. The final app must pass relevant backend, browser and HTTP flows against an isolated database before the main server is updated. The submission deck, README and demo claims must match those receipts. Stop adding scope once these gates pass.
