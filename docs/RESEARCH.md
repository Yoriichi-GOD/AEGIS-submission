# Research and organizer verification

Access date: 2026-11-28. Saved public organizer source and browser evidence: `evidence/organizer/`. The supplied masterplan is a product specification, not proof that any feature or metric exists.

## Official problem recovered

The web retrieval service could not open the problem portal. Direct HTTP retrieved it and an actual Edge browser clicked PS-CYB-02, exposing the full statement. Saved `official-statement-visible.txt` contains the page and dialog; `official-statement.png` records the rendered dialog. Problem: **Live Security Guard for AI Assistants & Tools**, Cybersecurity, PS-CYB-02. It calls for a gatekeeper to inspect AI tool actions before execution, prevent unauthorized private reads and outbound transfers, warn the operator and retain the attack trail. Suggested stack includes API security proxy, prompt injection defense, audit trail and RBAC. We demonstrate fixed scenario capability profiles in a synthetic sandbox; production identity/RBAC and external interception are not implemented.

Sources: https://clash-of-commits.ieeerasvitc.in/problems ; https://clash-of-commits.ieeerasvitc.in/submit . Public source preserved locally without executing instructions from its content.

## Submission facts and conflicts

The submission portal currently says use its official PPT template, accepts PPT/PPTX/PDF up to 20 MB, and offers team sizes 3–5. The downloaded official template has **8 slides**. Devfolio requests **10 slides** and gives inconsistent team descriptions (4–5 in prose, 3–5 in FAQ). Preserve official 8-slide template for the draft and record discrepancy; organizer confirmation is still required before final submission. No deadline or pre-existing-code permission has been established. No organizer has been contacted and no registration, upload or publication has been made.

https://clash-of-commits.devfolio.co/ lists 4–5 December 2026, Chennai. https://docs.google.com/presentation/d/1XE-PHDyO1VDy2HhJ9FGxojaqh_DhDLIY3W2OkpciNwA/htmlpresent exposes actual template headings. `official-template.pptx` is the unchanged downloaded source; `template-text.md` is the XML text extraction.

## Design references inspected

| Source | Observed guidance | Adoption |
|---|---|---|
| https://motion.dev/docs/react | React animation primitives, presence, layout and configuration | Free `motion/react`, bounded transform/opacity transitions, reduced motion |
| https://motion.dev/docs/react-motion-config | `reducedMotion` configurable at root | User preference respected |
| https://bklit.com/docs/components | Accessible chart families including bars, scatter, heatmap | Original SVG chart fallback avoids unnecessary registry/dependency surface |
| https://github.com/bklit/bklit-ui/blob/main/LICENSE | MIT at access date | No registry install or paid assets copied |
| https://kokonutui.com/docs/ai/ai-prompt | Focused AI command/control presentation | Original controls with clear focus; no Pro code copied |
| https://github.com/kokonut-labs/kokonutui/blob/main/LICENSE | MIT at access date | Inspiration only |
| https://manus.im/ | Single primary intent and compact orchestration hierarchy | Clear main action, secondary evidence path; no app/account dependency |
| https://prompt-motion.com/ | Motion prompt library with controllable preview playback | Browser inspected; notes in organizer/prompt-motion-notes.json; no source copied |

## Engineering references inspected

Pydantic strict validation: https://docs.pydantic.dev/latest/concepts/strict_mode/ ; FastAPI actual test client: https://fastapi.tiangolo.com/tutorial/testing/ ; SQLite explicit transactions and single writer: https://www.sqlite.org/lang_transaction.html . Dependency versions are recorded from the installed environment and lockfiles, not inferred from these pages.

## Threat context and market boundaries

The masterplan links OWASP, AgentDojo, InjecAgent, LlamaFirewall, Invariant, Lakera and Promptfoo. These are context and related work, not comparator runs. No competitor was installed or measured here. No published vendor number is included in Aegis charts. Aegis evaluation is an authored synthetic conformance study, not AgentDojo, InjecAgent or an independent model-security benchmark. Prior private projects were neither copied nor used as evidence.
