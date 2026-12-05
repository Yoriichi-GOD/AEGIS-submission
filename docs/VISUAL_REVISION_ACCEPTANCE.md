# Requested visual revision — 28 November 2026

User direction supersedes the original navy/parchment art direction: neutral black/charcoal canvas, silver text, warm accents, Clash of Clans display font/assets where sourced, more deliberate visible motion and easier entry. Preserve routes, gateway semantics, scoped sessions, approvals, replay, exports, actual measurements and synthetic/live distinctions.

Definition of Done:
- Landing has a clearly composed first viewport, obvious primary action and useful path into a ready real raid.
- Normal motion is visibly demonstrable beyond the initial heading fade: authored enter/exit sequence, pause/replay and offscreen/hidden suspension. Illustrative motion is never presented as real execution evidence.
- Reduced motion is gentle and controlled; keyboard/mobile workflows remain usable.
- App surfaces and evidence panels use neutral dark values and silver text; blue/navy is no longer the primary UI palette.
- Actual official-font/asset provenance is recorded; no false claim that proprietary assets are original or freely licensed for all uses.
- All existing functional checks pass; add targeted motion/CTA checks and run actual desktop/mobile and Axe verification. Performance after visible animation must be measured without inflating results.
- External dataset checks use pinned source/data hashes and actual labels. Classification tests, adapted action traces and official live-agent evaluations are reported separately. Preserve weak results; do not tune the frozen detector to external test labels.
- Keep prior benchmark suite and submission draft evidence unchanged; new results/screenshots go in revision-specific locations. No publication or external connectors.

Baseline source checkpoint:157cd47bd48c9a12cf3731f58ead0126ef964ebd. Existing verified software:36 backend/evaluation tests,4 frontend unit checks,5 browser journeys;64 authored cases and192 arm/case rows. These are prior measured results, not evidence for this revised frontend until rerun.

## Closure audit

All gates above were exercised on the revised production build. [Browser receipt](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/visual-revision/browser-revision.json) records 34 passing checks and 13 actual captures: loaded Clash font, unclipped headings, visible phase changes after initial entry, pause/resume/replay, offscreen suspension, reduced motion, 320/390/768/1440px layout, no automatic POST on landing/CTA, and external-network blocking. Document-hidden suspension is implemented and reviewed; the automated receipt directly exercises viewport suspension, not a physical tab-background transition.

[Frontend regression](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/visual-revision/frontend-tests.log): 9 passed (five complete browser journeys and four unit checks), including exact approvals, rejection/session isolation, actual comparison/export, error/retry, keyboard focus and cancellation. Seven-route automated Axe had no serious/critical findings; this is not complete WCAG certification. [Backend/evaluation regression](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/visual-revision/backend-tests.log): 43 passed. The first root-directory test command omitted PYTHONPATH and failed collection; the corrected backend-directory run passed. The failed command log is retained.

[HTTP receipt](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/visual-revision/http-verification.json): all eight scenarios passed against the running local service. [Performance audit](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/visual-revision/performance/summary.json): landing and Citadel scored performance 100, accessibility 100, best-practices 96 in single unthrottled local desktop Chrome runs at 1440×900. No mobile/field performance claim. The audit retains unused CSS/JS and missing-source-map diagnostics; no risky bundler expansion was added to chase a score.

The one mechanical design-detector pass produced two warnings for the retained Inter working-text face. This is an intentional readability choice beside the explicitly requested actual Clash display face, rather than a reason to use novelty lettering for dense receipts and policy JSON. [Raw detector output](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/visual-revision/design-detector.json). Chart labels that overlapped in the first revision were replaced with a shape-coded legend, then rebuilt and rechecked.

External data: 116 deepset test texts, a separate 546-item train diagnostic and 1,054 InjecAgent combinations (62 unique instructions) were actually classified. Seven adapter regressions and independent CSV-count checks accompany the preserved run. Detector recall 3/60 on deepset is weak; the 96 adapted sandbox traces exercise a repeated authored destination boundary and are not an official external agent benchmark. [Full external evidence](EXTERNAL_EVALUATION.md). No frozen policy, schema, handler or original final fixture changed.

Current preview: `http://127.0.0.1:62430/`. All code, downloaded assets, local datasets, environments and revision evidence remain inside `C:/Users/nrgen/.codex/scratch/Aegis`. Prior submission deck/review archive and frozen benchmark evidence are preserved as their original checkpoint.

## Reproduce this revision

Keep the server running. From the Aegis root in another PowerShell terminal:

```powershell
$env:PYTHONPATH = 'backend'
.\.venv\Scripts\python.exe -m pytest backend\tests -q
Push-Location frontend
npm run build
npm run test:browser
Pop-Location
.\.venv\Scripts\python.exe scripts\http_verify.py --out evidence/visual-revision
node scripts/verify_visual_revision.mjs
$env:AEGIS_PERFORMANCE_OUT = 'evidence/visual-revision/performance'
node scripts/lighthouse.mjs
```

External source download/evaluation reproduction is separately documented in [EXTERNAL_EVALUATION.md](EXTERNAL_EVALUATION.md). `scripts/revision_receipt.py` reconciles measured CSV counts, validates official asset hashes and verifies byte-identical frozen backend/fixture/benchmark files against the baseline checkpoint. Its [receipt](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/visual-revision/verification.json) binds current source bytes to this revision's measured artifacts. The browser suite's generic `evidence/browser/qa-*` files are regenerated when rerun; the preserved baseline remains in Git and `evidence/visual-revision/baseline/`.

The review archive is checked against every source/evidence SHA256 in that receipt. This caught Git converting nine original SVG assets' CRLF bytes during export. Asset byte preservation is now explicit in `.gitattributes`, alongside the frozen evidence/public-summary rules. The rendered asset content and measured application were unchanged; the archive now retains the exact measured bytes.
