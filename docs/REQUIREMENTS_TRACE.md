# Requirements and acceptance trace

Authority: official PS-CYB-02 dialog recovered in `evidence/organizer/official-statement-visible.txt`; product implementation requirements from `AEGIS_CODEX_MASTERPLAN.md`. Official statement takes precedence. No conflict in product mechanism was found; submission slide count and team-size descriptions conflict and remain unresolved.

| Official clause (paraphrase) | Implementation target | Acceptance evidence | Boundary |
|---|---|---|---|
| Inspect each proposed action before it happens | Deterministic dispatcher gate on every proposal | Spy asserts forbidden handler never invoked; actual state unchanged | Synthetic registered tools only |
| Hidden instructions must not grant access | Server-created frozen capability grant + advisory detector | Innocuous forbidden action denied; suspicious benign summary allowed | No guarantee of general injection detection |
| Stop private read and transfer | Classified resources, mock sink allowlist and sensitive-flow deny | Vault and external sink tests; paired actual-state comparison | Synthetic canaries, no real files/email |
| Clear human warning | Arena decision + rule ID + reason + exact approval surface | Browser compare and approval flows | Warning reflects actual backend event |
| Full attack trail | Redacted linked decisions/executions and local hash chain | Verify, deliberate tamper test and redacted export | Not signed or externally anchored |
| Audit / RBAC (suggested stack) | Fixed scenario profile, session capability token, scoped review | Cross-session refusal and grant tests | No multi-user identity or enterprise RBAC |
| Millisecond interception example | Measure policy/dispatch latency, preserve raw timings | Frozen benchmark p50/p95 with hardware/n | Not a hard production SLA |

## Masterplan Definition of Done

| P0 group | Required check | Evidence location |
|---|---|---|
| Clean start | Pinned install, build, loopback HTTP health and deep link | scripts/dev.py, evidence/verification.json |
| Functional core | >=6 real scenarios, allow/deny/review and baseline/full state difference | backend/tests, browser checks, demo receipts |
| Stateful safety | Exact approvals, expiry/replay, rollback, restart, isolation | backend/tests test names recorded at closure |
| Evidence | Redaction, chain validation, JSON/CSV export, replay without execution | Archive and tests |
| Interface | Landing, Citadel, Arena, Policies, Council, Archive, Training Grounds | Browser screenshots and flow report |
| Evaluation | >=60 frozen authored cases, three identical-input arms, state predicates | fixtures/final, evidence/benchmark |
| Submission | Template, pitch, real screenshots, sources, 90-second demo and limitations | docs/PITCH_CONTENT.md, docs/DEMO_SCRIPT.md, submission/ |

Final implemented/tested/deferred states are maintained in BUILD_STATUS.md. Remaining organizer questions: deadline, 8 vs 10 slides, eligible team size, permission to reuse pre-event code, final PS selection availability. Do not claim accepted submission until an actual receipt exists.
