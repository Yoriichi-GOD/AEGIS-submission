# Reviewer map

This compact source distribution preserves the full local application. It excludes installed dependencies, generated build output, private runtime files, large binary models, videos, and raster artwork. The original project archive remains at https://github.com/Yoriichi-GOD/AEGIS.

## Run

Install Python 3.12 (or uv) and Node.js 24, then run:

    python scripts/dev.py --setup

Setup installs the pinned Python and npm dependencies, verifies/downloads the excluded visual assets from the immutable public archive revision recorded in scripts/public-assets-manifest.json, builds the frontend and starts the loopback gateway. Artwork files are optional for the core gateway but restore the complete original visual experience. They are ignored by Git after restoration so the submitted source remains small.

For a separate offline asset check:

    python scripts/restore_public_assets.py --check

The ordinary scripted tools need no API key. Live Gemini and local inference remain optional and have their own documented prerequisites. No private API key or database is included. The [live public preview](https://aegis-three-topaz.vercel.app) and public deployment folder are recorded, non-executing demonstrations; the full gateway runs locally.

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

The 5 December engineering records report 176 passing backend tests and 46 selected frontend/browser checks on the source workspace. Those are dated source-workspace records. This compact copy independently passed all 176 backend tests, nine standard-entry-point checks and a production frontend build using existing dependencies. A subsequent [clean Ubuntu GitHub Actions run](https://github.com/Yoriichi-GOD/AEGIS-submission/actions/runs/47470690112) completed fresh pinned pip and npm installs, downloaded and SHA256-verified the archived artwork, passed all 176 backend tests, and passed the production build and frontend unit checks. Local artwork restoration also passed. This verifies that CI environment; it is not a hosted gateway or a full clean-machine browser test. EXPORT_REPORT.json distinguishes the earlier compact-copy checks from later verification.

The latest compact-copy hardening run passed **201 backend tests**, with no failures, errors or skips: [JUnit](../evidence/submission-20261205/backend.xml) and [hardening evidence](HARDENING_20261205.md). It uses existing local Python dependencies. The clean CI run above is the earlier 176-test baseline; post-hardening hosted CI is a separate check.

The three long documents and six annotations per case are fictional authored teaching data. The public recorded preview does not execute tools or make live model calls. Live API provider failures remain documented; the project does not claim perfect security, independent real-world accuracy, or production IAM.

## Reproduce core checks

After setup, from the repository root:

    python -m pytest backend/tests -q

The root pytest.ini resolves backend imports. The root requirements.txt delegates to the pinned backend lockfile. From frontend:

    npm run build
    npm test

For the full browser flow, start the local gateway, set AEGIS_URL to its printed loopback address, then run npm run test:browser. Optional inference, model weights and the audience relay have separate prerequisites.

## Documentation integrity

The export audit found 52 local links to intentionally excluded historical artifacts. All 52 now point to paths verified in original archive revision `a7a8115b7b8e9d5710252f3177e47b82be368082`; the [rewrite inventory](ARCHIVE_LINKS.json) preserves their old targets. No missing artifact was presented as included. Run `python scripts/check_markdown_links.py` to check every local Markdown and HTML link in README.md and docs/. The backend regression suite also exercises that check, including detection of deleted files, encoded paths, reference links and HTML images.
