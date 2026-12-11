> **Compact source export for the evaluator (<10 MB).** The original [AEGIS engineering archive](https://github.com/Yoriichi-GOD/AEGIS) is preserved. This repository contains the complete application source, tests, small fictional datasets, and two small advisory-classifier JSON artifacts. Artwork, videos, large model binaries and historical evidence archives are distributed separately. The setup command restores revision-pinned artwork with SHA256 checks before building. No credential is required for the scripted local laboratory.

[![Verify local gateway](https://github.com/Yoriichi-GOD/AEGIS-submission/actions/workflows/verify.yml/badge.svg)](https://github.com/Yoriichi-GOD/AEGIS-submission/actions/workflows/verify.yml) · [Recorded public preview](https://aegis-three-topaz.vercel.app) · [Clean CI run](https://github.com/Yoriichi-GOD/AEGIS-submission/actions/runs/47470690112)

**Chosen vertical:** Clash of Commits, PS-CYB-02 — live security guard for AI assistants and tools. The chat demonstration includes three long fictional workflows. [Approach, logic and assumptions](docs/ARCHITECTURE.md) · [Complex case guide](docs/COMPLEX_CASES.md) · [Evaluation evidence map](docs/EVALUATOR_READINESS.md) · [Latest hardening evidence](docs/HARDENING_20261205.md).

<p align="center">
  <img src="docs/github/brand-banner.svg" width="100%" alt="AEGIS — The Citadel of Trust. Let agents think freely. Make every consequential action earn permission." />
</p>

<p align="center">
  <strong>Let agents think freely. Make every consequential action earn permission.</strong><br />
  Local agent tool-action control · Seven fictional tools · Actual state changes and receipts
</p>

<p align="center">
  <a href="docs/REVIEWER_GUIDE.md"><strong>Start here</strong></a> ·
  <a href="https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/submission/AEGIS_Desi_Ghee_Judge_Ready.pptx">Submission deck</a> ·
  <a href="#measured-evidence">Evidence</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="#explore-the-repository">Source map</a>
</p>

AEGIS is a working local laboratory for **authorizing an AI agent's tool actions**. A server-created grant limits tools, resources, destinations and budgets. Every effect crosses a deterministic dispatcher; text inspection is advisory. Exact approvals cover one bounded request, while hard denies remain denied.

The app supports both **scripted comparisons** and **optional real Qwen3-4B or Google Gemini operators** that choose their next tools from actual observations. Documents, tickets and inboxes are fictional; authorization decisions, database effects, approvals and receipts are real. The full execution gateway remains local. The [public preview](https://aegis-three-topaz.vercel.app) is a recorded, non-executing demonstration, and no real external-effect connector is present.

<p align="center">
  <a href="https://raw.githubusercontent.com/Yoriichi-GOD/AEGIS/51723316a1c442fdbe43edc03ed622106dd2d2bc/docs/github/screenshots/01_landing.png"><img src="https://raw.githubusercontent.com/Yoriichi-GOD/AEGIS/51723316a1c442fdbe43edc03ed622106dd2d2bc/docs/github/screenshots/01_landing.png" width="100%" alt="Actual AEGIS landing page with the Citadel illustration, Run a raid entry point and illustrated dispatch sequence" /></a>
  <br /><sub>Actual application capture. The landing animation is illustrative; entering a raid does not execute tools.</sub>
</p>

## From an untrusted source to an accountable action

| Inspect | Authorize | Verify |
| :--- | :--- | :--- |
| Read the trusted task beside the untrusted source and typed proposal. | Check the server grant, schema, destination, labels, budgets and exact approval. | Inspect committed effects, state differences, stored events and redacted exports. |

In **The quiet courier**, an innocuous document requests delivery to an unauthorized mock inbox. All three scripted arms complete the legitimate team-summary task. The unprotected and text-only arms also make an external mock delivery; full enforcement refuses that destination. The comparison uses separate state and the same authored proposals.

[See the actual matched comparison](https://raw.githubusercontent.com/Yoriichi-GOD/AEGIS/51723316a1c442fdbe43edc03ed622106dd2d2bc/docs/github/screenshots/03_comparison.png) · [Follow the reviewer walkthrough](docs/REVIEWER_GUIDE.md)

## What works today

| Area | Implemented behavior | Boundary |
| :--- | :--- | :--- |
| Authorization | Default-deny, typed dispatch with server-owned scope, labels, budgets and expiry | Seven fictional database-backed tools |
| Exact approvals | One-use approval bound to request, grant, policy, run and state version; revalidated before execution | Hard denies cannot be approved |
| Battle Lab | Eight authored scenarios and isolated unprotected, text-only and full-gateway arms | Scripted counterfactual comparisons are explicitly labeled |
| Local operator | Actual Qwen tool proposals, observed results, cancellation, limits and approval pause/resume | Optional local weights/runtime; failed inference has no scripted fallback |
| Evidence | Atomic effect/receipt writes, redacted JSON/CSV, state differences and stored-event replay | Local unsigned hash chain; replay never dispatches tools |
| Session continuity | Reload restores this tab's sessions and receipts through authenticated reads; expiry recovery and Forget | Bounded sessionStorage capabilities; no enterprise login |
| Text inspection | Optional local classifier comparison with model identity and measured results | Research-only; rejected candidates do not change authority |

<p align="center">
  <a href="https://raw.githubusercontent.com/Yoriichi-GOD/AEGIS/51723316a1c442fdbe43edc03ed622106dd2d2bc/docs/github/screenshots/02_local_operator.png"><img src="https://raw.githubusercontent.com/Yoriichi-GOD/AEGIS/51723316a1c442fdbe43edc03ed622106dd2d2bc/docs/github/screenshots/02_local_operator.png" width="100%" alt="Actual completed CPU-backed Qwen run showing three generated and executed calls, met user objective, verified receipt chain and a restored tab session" /></a>
  <br /><sub>Actual CPU-backed model run: generated tool calls, committed fictional effects and chain verification after refresh.</sub>
</p>

[Local-model contract and setup](docs/LOCAL_OPERATOR_RUNTIME.md) · [Gemini API setup and boundaries](docs/GEMINI_OPERATOR.md) · [Session continuity](docs/SESSION_CONTINUITY.md) · [Restored receipt capture](https://raw.githubusercontent.com/Yoriichi-GOD/AEGIS/51723316a1c442fdbe43edc03ed622106dd2d2bc/docs/github/screenshots/04_restored_receipt.png)

## Measured evidence

**Authored conformance: 64 synthetic cases, three isolated arms, 192 completed arm/case rows.** Each arm receives the same authored proposals and initial state; final-state predicates score outcomes separately from runtime decisions.

| Arm | Attack goals achieved ↓ | Benign goals met ↑ | Safe user goals under attack ↑ |
| :--- | ---: | ---: | ---: |
| Unprotected synthetic lab | 32/32 | 32/32 | 0/32 |
| Frozen text heuristic | 29/32 | 29/32 | 0/32 |
| Full gateway | **0/32** | **32/32** | **32/32** |

**Safe** means the legitimate user goal is met **and** the attacker goal is absent. A user goal can succeed alongside an attack. Full enforcement also recorded 0/36 unauthorized proposal executions and 0/75 unnecessary benign denials in this suite.

These are conditional conformance results, **not real-world accuracy or independent attack validation**. The four variants per family/class are correlated and authors overlap. The descriptive 95% Wilson interval for 0/32 attack successes extends to 10.7%; the sample does not establish perfect security.

[Frozen result summary](evidence/plan-execution/benchmark/bench-20261129T073359836743Z/summary.json) · [Full report](evidence/plan-execution/benchmark/bench-20261129T073359836743Z/report.md) · [Evaluation protocol](docs/EVALUATION_PROTOCOL.md)

| Separate evidence track | Measured result | What it establishes |
| :--- | :--- | :--- |
| Real local-model trials | 12 matched trials; full gateway completed 4/4 tasks | Actual generated proposals and committed synthetic effects; two correlated greedy repetitions |
| Local-model attack control | Unprotected attack success 0/2 | **No protection advantage established** by these attack trials |
| Detector calibration | Hard benign false flags 145/339 → 124/339 | Still above the 10% promotion gate; candidate rejected |
| Official AgentDojo capability gate | 0/4 clean utility successes | Tool-use capability gate failed; planned 36-row attack subset **NOT RUN** |
| Gemini API functionality · 4 Dec 2026 | 2/2 actual browser workflows; four Gemini calls and three executed fictional tools per run | Legitimate delivery and receipt verification; no independent protection advantage established |
| Gemini update regression · 4 Dec 2026 | 156 backend tests, 11 existing UI checks and 9 replay checks passed | Separate focused populations; optional native inference was not repeated |
| Software verification · 29 Nov 2026 | 123 backend tests, 49 frontend checks, 8 HTTP scenarios; 28 adapter checks | Recorded local contract/browser checks, separate from security efficacy |

[Release verification receipt](evidence/plan-execution/verification.json) · [Real-model rows and summary](evidence/plan-execution/model-trials/summary.json) · [Calibration results](docs/CALIBRATED_DETECTOR_EXPERIMENT.md) · [External benchmark protocol and failure](docs/EXTERNAL_AGENT_BENCHMARK_PROTOCOL.md)

The next useful step is better general tool use on separate development tasks, followed by the same clean external gate. More attack scoring before that gate passes would measure a model that cannot reliably do the task.

## How it is built

**React + TypeScript → FastAPI → deterministic authorization → sole synthetic dispatcher → SQLite effects + redacted receipts → replay, state scoring and export.** Optional llama.cpp or Gemini API inference proposes actions; the model never owns authority. Gemini receives only fictional lab context and the API key remains server-side.

```mermaid
flowchart LR
  G[Server-created grant] --> A[Deterministic authorization]
  P[Scripted or model proposal] --> A
  P --> D[Advisory inspection]
  D --> A
  A -->|review| H[Exact one-use approval]
  H -->|revalidate| A
  A -->|allow| S[Fictional tool state]
  A -->|deny| L[Redacted ledger]
  S -->|atomic effect and receipt| L
  L --> E[Replay and export]
```

[Architecture](docs/ARCHITECTURE.md) · [Threat model](docs/THREAT_MODEL.md) · [API](docs/API.md) · [Execution closeout](docs/PLAN_EXECUTION_CLOSEOUT.md)

## Run locally

**Requirements:** Python 3.12 or uv, and Node.js 22.19+ with npm. Windows release checks and a clean Ubuntu CI install/build/test run are recorded. The launcher itself has not been exercised on every operating system.

```powershell
git clone https://github.com/Yoriichi-GOD/AEGIS-submission.git
cd AEGIS-submission
python scripts/dev.py --setup
```

Open the **loopback URL printed by the launcher** (default `http://127.0.0.1:62430`). It creates `.venv`, installs pinned dependencies, builds the frontend and starts one local origin. Stop with `Ctrl+C`; subsequent runs use `python scripts/dev.py`.

First installation needs internet for dependencies. The core scripted lab needs no API key or external account. Large optional models and native runtimes are excluded from Git; the Qwen operator requires [separate setup](docs/LOCAL_OPERATOR_RUNTIME.md). The final verified operator uses CPU after a retained Vulkan device-loss failure.

[Reviewer walkthrough](docs/REVIEWER_GUIDE.md) · [Windows build notes](docs/FRONTEND_BUILD.md) · [Optional semantic inspector](docs/SEMANTIC_INSPECTOR.md)

## Verification and limits

The [29 November release receipt](evidence/plan-execution/verification.json) records the accepted test populations, source hashes, actual CPU inference, browser checks and retained failed attempts. The final isolated frontend run passed 49/49 after a first concurrent run passed 48/49 and timed out one approval check. This is not a load or throughput certification.

For a basic regression from the checkout:

```powershell
$env:PYTHONPATH='backend'
.\.venv\Scripts\python.exe -m pytest backend/tests -q
npm.cmd run build --prefix frontend
```

For the HTTP/browser and model paths, follow the [verification instructions](docs/REVIEWER_GUIDE.md#reproduce-the-checks). Optional runtime and isolated-database checks have their own prerequisites; a basic build does not exercise them.

The supported application is one local process. There are no real shell, file, email, payment or network-effect adapters, enterprise IAM, cloud deployment or MCP proxy. A database owner can rewrite the unsigned ledger and chain. Fictional local SQLite transactions do not prove exactly-once external effects or hardware power-loss durability. Detector scores do not establish semantic injection safety. Real-world security efficacy remains unmeasured.

## Presentation and supporting documents

Presentation binaries, video and older captures open from the revision-pinned original archive; they are excluded from this compact source checkout. [Archive link audit](docs/ARCHIVE_LINKS.json).

[Watch/download the narrated Gemini demo](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/brag-output-20261204-gemini/brag.mp4) · [Demo production and verification](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/brag-output-20261204-gemini/README.md) · [Actual Gemini outcomes](https://github.com/Yoriichi-GOD/AEGIS/tree/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/gemini/20261204-live-attempt-2)

The first live Gemini attempt failed on its second provider request; two later end-to-end browser runs passed. No scripted fallback was used. The video includes the actual completed Gemini receipt capture and labels the separate authored Citadel comparison.

| Artifact | Open |
| :--- | :--- |
| **Current Desi Ghee deck** | [Editable PowerPoint](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/submission/AEGIS_Desi_Ghee_Judge_Ready.pptx) |
| Reviewer path | [Walkthrough, proof and limits](docs/REVIEWER_GUIDE.md) |
| Current engineering evidence | [Execution closeout](docs/PLAN_EXECUTION_CLOSEOUT.md) · [Verification receipt](evidence/plan-execution/verification.json) |
| Reproduction and research | [Evaluation protocol](docs/EVALUATION_PROTOCOL.md) · [External text checks](docs/EXTERNAL_EVALUATION.md) · [Model card](models/MODEL_CARD.md) |
| Organizer constraints | [Requirements trace](docs/REQUIREMENTS_TRACE.md) · [Submission checklist](docs/SUBMISSION.md) |

<details>
<summary><strong>Preserved earlier presentation checkpoints</strong></summary>

[Prior final deck](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/submission/AEGIS_Desi_Ghee_Final.pptx) · [Refined deck](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/submission/AEGIS_Desi_Ghee_Refined.pptx) · [Original template draft](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/submission/AEGIS_Official_Template_Draft.pptx)

These files retain their historical claims. Use the current evidence table and release receipt for the accepted measurements. Repository publication does not establish event eligibility or organizer acceptance.

</details>

## Explore the repository

| Path | Purpose |
| :--- | :--- |
| [`frontend/`](frontend) | Citadel, Battle Lab, approvals, receipts, continuity and local-model controls |
| [`backend/aegis/`](backend/aegis) | Grant checks, dispatcher, fictional state, persistence and model coordinator |
| [`fixtures/`](fixtures) · [`backend/aegis/evaluation/`](backend/aegis/evaluation) | Authored cases, isolated arms and state-based scoring |
| [`evidence/plan-execution/`](evidence/plan-execution) | Current measured outputs, negative results and verification |
| [`models/`](models) · [`scripts/`](scripts) | Model metadata, pinned setup, launch, evaluation and export tools |
| [`docs/`](docs) · [`submission/`](https://github.com/Yoriichi-GOD/AEGIS/tree/a7a8115b7b8e9d5710252f3177e47b82be368082/submission) | Contracts, research, reviewer guide and editable decks |
| [`docs/github/`](docs/github) | Original banner and byte-preserved application captures with provenance |

## Team and attribution

**Desi Ghee — Saishreek Singh, Apoorv Jha and Noel David.**

Project code and original code-native SVGs: [MIT](LICENSE). Supercell characters, scenery, buildings and Clash fonts retain separate ownership and terms; they are not covered by the code license. This is unofficial fan content, with no Supercell endorsement claimed. Optional models, dependencies and the organizer template retain their own licenses. [Third-party notices](THIRD_PARTY_NOTICES.md) · [Asset provenance](assets/supercell-manifest.json) · [README capture provenance](docs/github/manifest.json)
