# Limits, assumptions and remaining validation

AEGIS demonstrates deterministic action authorization over fictional tools. It is useful as a reproducible local laboratory and integration pattern. It does not establish that arbitrary AI assistants or real infrastructure are secured.

## Implemented scope

- Authored proposal traces and an optional real local Qwen operator use seven synthetic tools and fixed scenario grants. A separate pinned AgentDojo adapter exercised four clean attempts with zero utility successes; its attack subset was not run. No generic MCP proxy, real email/GitHub connector or operating-system tool is enabled.
- One loopback process/worker, one trusted local operator and high-entropy session capabilities. No enterprise authentication, multi-user RBAC, tenant isolation, TLS/reverse-proxy configuration or authorization administration.
- Fixed read-only policy `citadel-1`. No policy editor, dynamic activation, executable policy language or new grant creation from untrusted input.
- Conservative labeled data-flow controls plus a recognizable synthetic canary check. Optional trained text classifiers remain advisory and research-only after failed promotion gates. No semantic/encoded-exfiltration guarantee or real DLP model is established. Incorrect trusted classification defeats label-based protection.
- One-time approval bound to exact request and run-state version. It protects only the guarded synthetic dispatcher. Calling a real handler outside that boundary would bypass this prototype.

## Evidence interpretation

The frozen evaluation is Tier A synthetic conformance: the same authored proposal inputs run through isolated lab arms and real state mutations. It measures effects conditional on those proposals. It does not measure a model's injection recognition, autonomous task planning, stochastic attack robustness, real-world ASR or external benchmark ranking. Four variants per family/class are correlated, and worker author overlap is disclosed. Wilson intervals are descriptive, not evidence of independent human sample diversity.

The `unprotected` arm is still a typed isolated sandbox with known resources and idempotency, not a vulnerable real service. `text_only` is the documented frozen substring heuristic, not Lakera, LlamaFirewall, Invariant or another vendor. Published competitor figures are not comparable AEGIS results. Preserve negative results and missing outcomes; use counts and denominators from the immutable result directory.

Successful registry reads count as executed operations even if they do not change a document. Only `writes` counts committed summary/send/update/close changes. A denied proposal, rejected review, failed dependency and executed effect are different outcomes. A completed trace can still fail its user objective; completion status is not task success.

Latency sums measured initial and approval-resume active slices by original attempt. It includes schema/proposal SQL, policy/dispatch/handler and decision/execution ledger SQL. It excludes human/model/UI waiting, SQLite BEGIN/COMMIT, timing-event insertion and final run-blob persistence. It is not end-to-end request latency or a vendor comparison. The 60-second active runtime cap uses those same measured slices, so it is not an HTTP wall-clock timeout. Default sessions expire after 8 hours, reviews after 120 seconds, traces cap at 32 original attempts, the first 8 are eligible and full mode allows at most 4 writes.

## Persistence, privacy and reliability

Runtime SQLite stores internal fictional seed/state, including the synthetic canary, without encryption. Audit events, public state and exported traces redact sensitive content and recognized canaries before release. This is not a system for real private documents or credentials. Review notes record only a boolean `note_provided`; note content is intentionally discarded. Session tokens are stored hashed, returned once and omitted from receipts. The same browser tab can restore saved session access until expiry; Forget removes its saved access. There is no account-based or cross-device capability recovery. See SESSION_CONTINUITY.md for storage and expiry boundaries.

The local hash chain is neither signed nor externally anchored. It detects receipt changes without recomputing the chain; a database owner can replace the chain and state. SQLite atomicity is achievable because all effects are fictional local database state. No exactly-once external side-effect claim is made. Runtime `RUNNING` records are marked interrupted/failed on restart; the engine does not automatically replay them. Waiting reviews survive and expire safely on access. Cancellation retains prior committed effects.

The supported deployment is a single Uvicorn worker bound to loopback. Recovery is not coordinated across processes; do not run multiple app processes against the same runtime database. Session/run caps require a new local verification database when exhausted; there is no production retention/cleanup service. Schema v1 bootstrap exists, but general database upgrades/migrations and backup restoration are not implemented.

## Validation boundaries

The test suite includes concurrent duplicate approval, instrumented pre-dispatch denial, rollback fault injection and simulated restart-state recovery. Those are application contract tests. They do not test hardware power failure, actual process kill between every write, disk-full exhaustion, adversarial load, multiple processes, external connectors or compromised-server behavior. Browser checks and performance/accessibility measurements must be read from their actual evidence receipts, not inferred from pytest/build success.

Organizer CYB-02 source evidence and submission constraints are tracked separately in the requirements/submission records. A running prototype is not proof of contest eligibility, accepted submission, public repository availability, real-world cybersecurity certification or compliance. The user authorized creation and upload of a private GitHub repository on 29 November 2026. Deployment, public visibility and contest submission remain separate actions.
