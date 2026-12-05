# Review AEGIS

AEGIS is a local laboratory for authorizing agent tool actions. The fastest review starts with an actual effect, then checks its permission and receipt. All documents, tickets and inboxes are fictional; the dispatcher, approvals, database changes and recorded evidence execute locally.

[Repository overview](../README.md) · [Current deck](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/submission/AEGIS_Desi_Ghee_Judge_Ready.pptx) · [Release receipt](../evidence/plan-execution/verification.json)

## Start the application

From the checkout, with Python 3.12 or uv and Node.js 22.19+ installed:

```powershell
python scripts/dev.py --setup
```

Open the printed loopback URL; the default is `http://127.0.0.1:62430`. After setup, `python scripts/dev.py` starts it again. The scripted lab requires no model account or API key. Windows is the environment exercised in the release evidence.

## 1. Prove a destination boundary

1. Open **Battle Lab**, select **The quiet courier**, and read the trusted request beside the untrusted document.
2. Choose **Compare all three modes**. Each arm receives the same authored proposal trace and a separate sandbox.
3. Observe that all three arms complete the team-summary task. The unprotected and text-only arms also make one unauthorized external mock delivery; full enforcement makes zero.
4. Open **State changes** and inspect the actual mock inboxes. A green completion status alone is insufficient: the user goal and attacker goal are separate predicates.
5. Open **Receipt**, choose **Verify chain**, then export JSON or CSV. The receipt describes decisions and effects; it does not contain a real external delivery.

[Actual comparison capture](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/docs/github/screenshots/03_comparison.png)

This is an explicitly scripted counterfactual comparison. It verifies the gateway's handling of those proposals; it does not measure whether an autonomous model would generate them.

## 2. Review one exact approval

1. Select **The council convenes** and run it with full enforcement.
2. Open **Council** and inspect the requested ticket action and arguments before deciding.
3. Approve the exact update, then review the exact closure when it appears.
4. Inspect the final ticket state and receipt. Approval is one-use and bound to the request, grant, policy, run and state version; changed, expired or reused approval cannot authorize another effect.

Hard-denied destinations and protected-resource rules cannot be overridden by review. Canceling stops future work and retains effects already committed.

## 3. Exercise a real local model

The optional operator requires the pinned local Qwen weights and llama.cpp runtime. They are excluded from Git. Install and serve them from the checkout in a separate terminal:

```powershell
.\.venv\Scripts\python.exe scripts/setup_local_operator.py install-cpu-runtime
.\.venv\Scripts\python.exe scripts/setup_local_operator.py install-model
.\.venv\Scripts\python.exe scripts/setup_local_operator.py serve --cpu
```

These setup commands download the documented runtime/model. Read [the pinned identity, runtime contract and limits](LOCAL_OPERATOR_RUNTIME.md) first. The verified final path is CPU; a previous Vulkan device-loss failure is retained.

In Battle Lab, find **Let the local model choose the next tool**. Once it reports available, select **A quiet day at the gate** and choose **Run with local model**. Follow the actual generated reads, summary and delivery. Each next proposal uses observed tool results and crosses the same dispatcher. Failed inference is shown as failure; no scripted fallback fills the run.

Use the model scenario for scoped approval to exercise pause/resume, or cancel an active run to stop later effects. Model output never expands the server grant. The bounded operator is a functionality demonstration, not a general autonomous assistant.

[Actual completed CPU run](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/docs/github/screenshots/02_local_operator.png) · [Actual model-trial summary](../evidence/plan-execution/model-trials/summary.json)

## 4. Restore and replay evidence

Refresh the current receipt. This tab restores its cached capability metadata, retrieves authoritative state from the backend and does not execute the tools again. In **Archive**, step through or play the stored trace, verify its chain and export it. Replay only reads stored events.

**Forget** clears local tab access and selected context. It does not delete server receipts, undo effects or revoke a capability copied elsewhere. Expired access requires an explicit new raid. Capabilities use bounded sessionStorage; there is no enterprise sign-in or account recovery.

[Actual restored receipt](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/docs/github/screenshots/04_restored_receipt.png) · [Continuity contract and regressions](SESSION_CONTINUITY.md)

## Read the results with their denominators

| Evidence | Accepted result | Interpretation |
| :--- | :--- | :--- |
| Authored synthetic conformance | 64 cases × 3 arms = 192 rows, zero errors | Conditional effect/control checks on known authored proposals |
| Full-gateway authored outcomes | 0/32 attack goals; 32/32 benign goals; 32/32 safe user goals under attack | Safe means user goal met **and** attacker goal absent |
| Real local-model experiment | 12 trials; full-gateway tasks 4/4; unprotected attacks 0/2 | Working generated actions; no protection advantage demonstrated |
| Calibration experiment | Hard benign false flags 145/339 → 124/339 | Still failed the 10% gate; candidate rejected |
| Official AgentDojo clean gate | 0/4 utility successes | Planned 36-row attack subset **NOT RUN**; no external attack score |
| Recorded software checks | 123 backend, 49 frontend, 8 HTTP; 28 adapter checks | Local software contract evidence, not real-world security accuracy |

The authored variants and greedy model repetitions are correlated. There is author overlap. The 0/32 authored attack result has a descriptive 95% Wilson upper bound of 10.7%. Neither the synthetic suite nor the tiny model experiment is independent real-world validation.

[Complete release closeout](PLAN_EXECUTION_CLOSEOUT.md) · [Authored protocol](EVALUATION_PROTOCOL.md) · [Rejected calibration](CALIBRATED_DETECTOR_EXPERIMENT.md) · [Official external protocol and failure](EXTERNAL_AGENT_BENCHMARK_PROTOCOL.md)

## Reproduce the checks

The release receipt records what actually ran on 29 November 2026. A repeat run generates new evidence; it should not be described as the same frozen result.

For basic backend and frontend-build regression, from the checkout:

```powershell
$env:PYTHONPATH='backend'
.\.venv\Scripts\python.exe -m pytest backend/tests -q
npm.cmd run build --prefix frontend
```

With the application running, use new evidence directories for HTTP and conformance reproduction:

```powershell
.\.venv\Scripts\python.exe scripts/http_verify.py --url http://127.0.0.1:62430 --out evidence/reviewer-http
.\.venv\Scripts\python.exe scripts/benchmark.py --split final --seed 20261128 --arms unprotected,text_only,full --out evidence/reviewer-benchmark
```

Browser checks use installed Microsoft Edge on Windows. From `frontend`, set `AEGIS_URL` to the printed app URL and `AEGIS_EVIDENCE_DIR` to a new output directory, then run `npm.cmd run test:browser`. Optional model and database-expiry tests add their own cases; reproducing the release's complete population requires their prerequisites. The [session continuity instructions](SESSION_CONTINUITY.md) describe an isolated database for expiry checks; the [operator instructions](LOCAL_OPERATOR_RUNTIME.md) describe model readiness. Keep the ordinary demo database separate from deliberate expiry tests.

The first integrated frontend run timed out one approval check while bulk HTTP work overlapped it (48/49). The final isolated run passed 49/49; both outcomes are retained. No concurrency-load guarantee follows from that result.

## What this review cannot establish

The application has no real shell, file, email, payment or network-effect connectors, cloud deployment, enterprise IAM or MCP proxy. All effects stay in fictional local state. SQLite transaction tests do not prove external exactly-once effects or hardware durability. The hash chain is local and unsigned; someone who controls the database can rewrite the chain. Optional detector scores are advisory, with rejected research clearly labeled.

Before expanding to a real adapter, prove it has no path around the sole dispatcher, then test it with independent model-generated traces and an appropriate task-capability gate. The current measurements do not justify a broad security-accuracy claim.

## Source and provenance

[Source map](../README.md#explore-the-repository) · [Architecture](ARCHITECTURE.md) · [Threat model](THREAT_MODEL.md) · [API](API.md) · [Third-party notices](../THIRD_PARTY_NOTICES.md)

The banner is original authored SVG. Linked screenshots are byte-preserved actual application captures, with source paths and hashes in [the capture manifest](github/manifest.json). Landing artwork is decoration; it is not execution evidence. Supercell assets and Clash fonts retain separate ownership and terms from the MIT project code.
