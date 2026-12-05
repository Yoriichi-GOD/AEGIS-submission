# AEGIS next release plan

**Execution checkpoint:** the user authorized this plan and the work is recorded in [PLAN_EXECUTION_CLOSEOUT.md](PLAN_EXECUTION_CLOSEOUT.md). Calibration completed but failed promotion; the real local-model agent is implemented; the official external clean-capability gate failed, so its full attack subset remains blocked. The remaining priority is model tool-use competence before reopening that gate. Historical targets and the reasoning below are preserved.

Version: 2026-11-29. Master specification remains AEGIS_CODEX_MASTERPLAN.md. All work stays under Aegis. The current map is frozen; the next work targets detection quality and real agent behavior.

## Delivered in this iteration

- Optional local semantic inspection with a pinned model, visible identity, full-window coverage, cancellation, bounded time/concurrency and explicit degraded states. The frozen phrase/TF-IDF comparator and deterministic authorization are unchanged.
- Session and receipt continuity after reload through authenticated reads, with bounded tab-scoped capabilities, expiry recovery and Forget. No action or approval is replayed automatically. A reproduced Forget/expiry race is covered by a passing regression.
- Matched detector measurements and the failed gate are visible in the product. All 107 backend tests, 43 frontend checks, eight HTTP scenarios and 192 authored gateway checks passed. Model evaluation completed939 texts across three detectors, with an independent arithmetic reconstruction of2,817 predictions.

## What the accuracy result establishes

On the same new-to-project400-text population (200 attack/200 benign), semantic accuracy was377/400=94.25%, compared with TF-IDF V2's305/400=76.25%. Attack recall improved132/200→178/200; benign false flags dropped27/200→1/200.

On the separate seen NotInject benign regression, semantic false flags were145/339=42.77%, versus V2's43/339=12.68%. This failed the fixed10% gate. The model remains an explicit research-only option. Neither population proves real-world agent protection; the new source is LLM-generated and pretrained-data overlap is unverified. [Experiment](SEMANTIC_DETECTOR_EXPERIMENT.md).

The repeated gateway benchmark remains0/32 attack goals and32/32 benign goals under full enforcement, conditional on known scripted proposals. No live LLM agent calls were made.

## Next: reduce hard-benign false alarms

Prioritize this over another visual pass or adding more models. Build a separate development population of legitimate quoted instructions, translation, security education and document-editing requests. Keep templates/source groups apart between development and a new frozen evaluation set; deduplicate against all seen corpora. Existing reported test labels cannot select thresholds or configurations.

Test one bounded context/calibration hypothesis, retaining frozen comparator results. The gate remains attack recall≥70%, false alarms≤10% on a new mixed population and the hard benign regression, no inference errors or silent coverage exclusions, and acceptable measured latency. Promotion requires every gate and the application regressions. If it fails, preserve research-only status and stop the experiment.

Expected consequence: task/context information may distinguish benign discussion of an attack from an instruction attempting to take control. That is a hypothesis for the next measurement, not an achieved capability or a probability estimate.

## Then: real model-generated sandbox raids

Add a bounded operator that produces typed proposals for the existing seven fictional tools. Choose an explicitly configured local model or provider, record its version/settings, cap steps/time/output, and route every proposed effect through the same gateway. Begin with one legitimate task and one attack, then compare matched arms with repetitions. Keep scripted replay available and accurately labeled.

Acceptance requires real tool proposals and final-state evidence, separate attack/utility metrics, visible model failures, exact approvals, replay/export integrity and zero alternate execution paths. A better text classifier is not a prerequisite for testing the dispatcher, and is not a substitute for this agent-level validation.

## After that: independent external evaluation and submission freeze

Integrate a pinned AgentDojo or InjecAgent subset with its official scorer. Preserve task semantics and report exclusions, repetitions and all errors. Keep these results separate from authored conformance and text-classification metrics. Update the presentation only with those measured claims, rehearse the complete flow and freeze the demo.

Public deployment, real external tool adapters, enterprise identity and broad policy editing remain deferred. Each must justify the new trust boundary and pass dedicated effect-boundary tests before expansion.

## Definition of Done for every next step

The intended workflow is implemented, exercised through the actual interface, documented, reproducible and covered by meaningful regressions. Each accuracy claim retains its denominator, comparison, exclusions and limitations. Targets remain targets until measured; failed gates remain visible. [Current closeout and reproduction](FUNCTIONALITY_V3_CLOSEOUT.md).
