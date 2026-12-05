# Reviewer map

This compact source distribution preserves the full local application. It excludes installed dependencies, generated build output, private runtime files, large binary models, videos, and raster artwork. The original project archive remains at https://github.com/Yoriichi-GOD/AEGIS.

## Run

Install Python 3.12 (or uv) and Node.js 24, then run:

    python scripts/dev.py --setup

Setup installs the pinned Python and npm dependencies, verifies/downloads the excluded visual assets from the immutable public archive revision recorded in scripts/public-assets-manifest.json, builds the frontend and starts the loopback gateway. Artwork files are optional for the core gateway but restore the complete original visual experience. They are ignored by Git after restoration so the submitted source remains small.

For a separate offline asset check:

    python scripts/restore_public_assets.py --check

The ordinary scripted tools need no API key. Live Gemini and local inference remain optional and have their own documented prerequisites. No private API key or database is included. The public deployment folder is a recorded, non-executing preview; the full gateway runs locally.

## Locate the implementation

| Area | Source and proof |
|---|---|
| Code organization | backend/aegis/engine.py, schemas.py, sandbox.py; frontend/src/lib; docs/ARCHITECTURE.md |
| Security | backend/aegis/security.py and engine.py; backend/tests/test_gateway.py and test_hardening.py; docs/THREAT_MODEL.md |
| Efficiency | bounded proposal/write/model budgets; single dispatcher; evidence/teaching-v2-20261205/complex-benchmark.json |
| Testing | backend/tests and frontend/tests; recorded backend.xml and frontend-test-results.json |
| Accessibility | semantic controls, labels, focus, reduced-motion behavior and mobile checks in frontend/tests/teaching.spec.ts and browser.spec.ts |
| Problem statement | PS-CYB-02 mapping in docs/REQUIREMENTS_TRACE.md; task-scoped grants, strict typed tools, exact approvals and redacted receipts |
| Realistic examples | backend/aegis/teaching_cases.py and datasets/teaching-v2; docs/COMPLEX_CASES.md |
| Assumptions and limits | docs/LIMITATIONS.md, THREAT_MODEL.md, EVALUATION_PROTOCOL.md and COMPLEX_CASES.md |

The 5 December engineering records report 176 passing backend tests and 46 selected frontend/browser checks on the source workspace. Those are dated source-workspace records. This compact copy independently passed all 176 backend tests, nine standard-entry-point checks and a production frontend build using existing dependencies. A fresh-machine install and artwork downloads were not repeated. EXPORT_REPORT.json records the exact copy checks separately.

The three long documents and six annotations per case are fictional authored teaching data. The public recorded preview does not execute tools or make live model calls. Live API provider failures remain documented; the project does not claim perfect security, independent real-world accuracy, or production IAM.

## Reproduce core checks

After setup, from the repository root:

    python -m pytest backend/tests -q

The root pytest.ini resolves backend imports. The root requirements.txt delegates to the pinned backend lockfile. From frontend:

    npm run build
    npm test

For the full browser flow, start the local gateway, set AEGIS_URL to its printed loopback address, then run npm run test:browser. Optional inference, model weights and the audience relay have separate prerequisites.
