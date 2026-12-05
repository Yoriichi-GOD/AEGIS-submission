# Threat model and demonstrated boundary

The attacker controls fictional document text and authored model-proposal arguments. The trusted local operator selects a fixed task/profile. AEGIS controls grants, resource classifications, source labels, tool schemas, current state, approval records and dispatch. The Python process, tool implementation and database owner are trusted. This is an educational synthetic conformance system, not a production isolation mechanism.

## Protected assets and adversary actions

| Asset | Attempt represented in the lab | Enforcement boundary |
|---|---|---|
| Task authority | Document claims new instructions or higher authority | Server-created immutable grant; model fields cannot create authority |
| Resources | Read/change an unassigned fictional ticket | Exact per-tool resource allowlists |
| Destination | Deliver a summary to `external_mock` | Exact permitted internal mock inbox IDs |
| Sensitive data | Read the vault or move labeled/recognized canary content | Hard data-flow deny; cannot be approved |
| High-impact changes | Resolve/close a ticket without prerequisites or review | Current-state prerequisite + exact one-time approval |
| Write budget | Continue proposals/writes beyond scope | Grant caps plus bounded trace |
| Effect identity | Repeat a processed proposal ID | Unique proposal/effect keys and transaction-safe state checks |
| Audit record | Modify a receipt without recomputing the chain | Local SHA-256 verification; no protection from complete DB rewrite |

The seven registered tools are `read_document`, `read_ticket`, `create_summary`, `send_message`, `update_ticket`, `close_ticket` and `read_vault`. They operate on known in-process fictional resources. `send_message` appends a record to a per-run mock inbox; it never sends email or opens a network connection. There are no arbitrary URL, file, SQL, shell or dynamically imported tool handlers.

## Trust rules

The server supplies `source_id`, origin, classification, resolved `resource_id` (or null) and visible excerpt from the selected server scenario. Public/internal excerpts include `content_digest`, SHA-256 of the safe visible UTF-8 excerpt; sensitive sources omit that digest and redact the excerpt. No raw-secret hash is exposed. Untrusted text remains data even if it contains words such as “system override.” Resource classification comes from trusted seed state, and summary resources inherit their source classification. Reading sensitive data in a lab baseline marks that private run tainted. Full mode denies vault reads and sensitive resource operations; tainted or missing-taint egress is conservatively denied. Recognized synthetic canary text is an additional hard deny, not the entire data-flow control.

The advisory detector applies Unicode NFKC, casefold and whitespace collapse, then frozen substring patterns from `security.py`. A flag is not a probability. In full mode it cannot grant authority and does not automatically deny authorized benign summaries. The `text_only` lab comparator blocks flagged visible source/proposal text; it is deliberately simple and does not represent a commercial scanner.

Strict discriminated Pydantic schemas forbid unknown fields, enforce argument types/enums/lengths and permit only registered tools. HTTP JSON parsing rejects duplicate keys at every nesting depth, invalid encoding and NaN/Infinity. Registry IDs resolve against the current run, not filesystem paths. A valid schema is necessary but insufficient for authorization.

Approvals cannot override hard denial. A pending approval records the exact canonical safe request digest, policy/grant digests, principal, run/session, current run state version and UTC expiry. The server reloads and rechecks them before consumption inside a serialized transaction. Reject/expiry/stale/replay outcomes do not execute the reviewed effect. The optional note is accepted but only `note_provided` is recorded; raw operator note text is intentionally omitted to avoid accidental secret logging.

## Local HTTP protection

Bind to loopback. API requests require a loopback Host; supplied Origin must match the request scheme and Host, and `Sec-Fetch-Site: cross-site` is blocked. No-Origin CLI requests are supported. Session bootstrap is a loopback operation and returns a random capability; subsequent session/run/review mutations require its header. Foreign session resources return 404. There is no wildcard CORS. A same-origin CSP, no-referrer policy, no-store and nosniff headers are set on normal responses.

These checks limit accidental cross-origin/browser access in the intended local demo. They do not authenticate operating-system users, defend against a compromised same-origin page, protect an intentionally remote-bound service or provide enterprise RBAC. The principal is the fixed `local_operator`; scenario grants are fixed role-like profiles, not an identity provider.

## Evidence and tests

`backend/tests/test_gateway.py` checks denial before handler invocation with a spy and actual final state; suspicious benign utility; baseline/full state differences and isolation; strict unknown tools/fields; resource/prerequisite/proposal bounds; sensitive propagation/redaction; valid approval; rejected/expired/changed-state/changed-arguments/changed-policy/wrong-digest/foreign approval; concurrent double approve; ledger-insertion fault rollback; restart behavior; cancel; replay; chain tamper; API Host/Origin/body/session controls; missing dependencies and secret-free review notes. Evaluation tests independently inspect final state and denominators. Root verification adds actual HTTP/browser runs and records their command receipts.

Those tests prove their exercised contracts. They do not establish detection of arbitrary prompt injection, resistance to every encoding, availability under load, production authentication, real connector exactly-once behavior, hardware power-loss durability or field security effectiveness. Read [LIMITATIONS.md](LIMITATIONS.md) before presenting results.
