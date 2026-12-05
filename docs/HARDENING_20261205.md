# Hardening verification — 5 December 2026

The compact application passed **201 backend tests**, with no failures, errors or skips, after two reproduced error-handling fixes. [JUnit](../evidence/submission-20261205/backend.xml) · [Full run log](../evidence/submission-20261205/backend.log).

| Check | Reproduced failure | Verified result |
|---|---|---|
| Response security headers | Six failures and five passes: early request rejections and an unexpected runtime failure omitted the common headers | Eleven checks pass after every response path receives the same no-store, nosniff, referrer and content-security headers |
| Gemini response containers | Nine focused new cases: seven failed and two passed; null/non-object candidate or usage containers escaped as AttributeError | All 21 Gemini transport/coordinator checks pass after explicit container validation and a safe MODEL_FORMAT error |
| Compact documentation | 52 local links pointed to excluded archived artifacts | Zero missing local targets; all 52 archival paths verified in the pinned original Git tree; five link regressions pass |

The nine focused malformed-container cases are a subset of the later 21-check Gemini run. They use mocked provider responses, not new live API calls. [Headers before](../evidence/submission-20261205/headers-red.log) · [Headers after](../evidence/submission-20261205/headers-green.log) · [Gemini before](../evidence/submission-20261205/gemini-red.log) · [Gemini after](../evidence/submission-20261205/gemini-green.log) · [Link audit](DOCUMENT_LINK_CHECK.json).

The inspected fixes are in [app.py](../backend/aegis/app.py) and [gemini_operator_client.py](../backend/aegis/gemini_operator_client.py). Their regressions are [response security](../backend/tests/test_response_security.py), [Gemini contracts](../backend/tests/test_gemini_operator.py), and [documentation integrity](../backend/tests/test_document_links.py).

The earlier [clean Ubuntu CI run](https://github.com/Yoriichi-GOD/AEGIS-submission/actions/runs/47470690112) passed fresh pinned pip/npm installation, artwork restoration, 176 baseline backend tests, the production build and frontend unit tests. Its result predates these hardening changes. The 201-check run uses existing local Python dependencies against this compact copy. A separate source-frontend `npm run typecheck` passed; CI now explicitly includes that command after its production build.

No authorization bypass was identified in this audit. These checks establish the tested response and transport behavior; real-world security efficacy remains unmeasured. The [public recorded preview](https://aegis-three-topaz.vercel.app) remains a non-executing demonstration; the full gateway runs locally.
