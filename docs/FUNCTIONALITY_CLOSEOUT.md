# Functionality closeout

Project: `C:/Users/nrgen/.codex/scratch/Aegis`. Preview: `http://127.0.0.1:62430/`. Team **Desi Ghee**: **Saishreek Singh, Apoorv Jha, Noel David**.

## Delivered and proved

| Requirement | Actual evidence |
|---|---|
| Reproduce before fixing | Four failure groups and counterexamples in [hardening notes](HARDENING.md) |
| Expiry, approval and concurrent recovery | 83 backend tests passed: [JUnit](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality/backend-junit.xml), [log](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality/backend-tests.log) |
| Guided comparison and malformed-data handling | 17 frontend checks: [receipt](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality/frontend-test-results.json) |
| Local inspector, matching model identity, no authority | 11 independent checks: [receipt](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality/functionality-browser.json) |
| Mobile, fonts, motion, no unintended landing execution | 34 checks and actual captures: [receipt](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality/browser-final/browser-revision.json) |
| Eight complete API scenarios | [HTTP receipt](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality/http-verification.json) |
| Gateway conformance after hardening | [192-row current run](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/benchmark/bench-20261128T175113887684Z/report.md): full attack goals0/32, benign utility32/32, zero errors |
| Separate development and fresh external testing | [V1 experiment](DETECTOR_EXPERIMENT.md), [V2 experiment](DETECTOR_EXPERIMENT_V2.md), safe JSON weights/model card |
| Reference-based home-village scenery, smaller troops | [PNG/WebP manifest](../assets/scenery-v2-manifest.json), [reference/prompt](../assets/scenery-v2-prompt.md), browser captures |
| PPT refined after functional freeze | [Deck](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/submission/AEGIS_Desi_Ghee_Refined.pptx), [PowerPoint readback](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality/powerpoint-readback.json), [chart/workbook validation](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality/pitch-validation.json) |

The new schema freeze discloses the API-only inspector request model. Tool argument and proposal-union JSON schemas remain identical. The original freeze is preserved and final fixture bytes were not changed. The current benchmark repeats known authored traces; it is conformance evidence, not an independent holdout or official agent benchmark.

## Detector decision

V1's high recall came with74.80% false positives. V2 used broader training and a new S-Labs population, freezing weights/threshold before downloading test examples. It detected184/1050 attacks and overflagged16/1050 benign items. Seen NotInject overflagged43/339. Both failed their declared promotion gates. The UI displays V2 only as **RESEARCH_ONLY**, with SHA256-bound status. Neither candidate controls grants, proposals, tool authorization or the frozen comparator.

Expected consequence: similar attacks can pass these text detectors. Prioritize explicit action scope, effect-boundary tests and independent model-generated traces before a real connector. Better detection remains unresolved. No further model/threshold experiments followed the bounded failed follow-up.

## Performance and presentation

Final single local desktop Chrome audits at1440×900 scored100 performance,100 accessibility,96 best practices on landing/Citadel. [Reports](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/functionality/performance-final/summary.json). An earlier audit during concurrent work measured Citadel89 and is preserved in `performance/`. These are unthrottled lab measurements, not mobile/field performance or WCAG certification. The original PNG remains; runtime uses a245,702-byte WebP encoding without crop, resize or content edits.

The bundled presentation renderer failed with a Skia `DrawList.opcodes` mismatch. The fallback used installed PowerPoint for native text/image editing and all eight final slide renders. The editable chart/table remain; chart caches and embedded workbook cells match the measured metrics. Package-integrity and geometry checks reported zero findings. Team fields are complete. The original deck remains unchanged.

Known limits: fictional tools, no live LLM/official agent benchmark/real connector, unsigned local chain, no enterprise IAM, session capabilities lost on reload. Subprocess crash tests do not establish hardware power-loss durability or network-filesystem locking. Organizer8-vs-10 slide and eligibility questions remain before submission. Nothing was published/submitted.

## Reproduce

Use the documented setup and backend/frontend commands. `scripts/http_verify.py --out evidence/functionality` and `AEGIS_VISUAL_OUT=evidence/functionality/browser-final` preserve separate evidence. `node scripts/verify_functionality.mjs` checks actual inspector identity and the comparison. Optional training dependencies/exact dataset commands live in the experiment docs; runtime inference uses the standard library.

The PPT's authored content lives in `scripts/build_pitch_v2.mjs`. `pitch_spec_v2.mjs` exports its data without loading the broken renderer. `refine_pitch_native.ps1`, `patch_pitch_chart.py` and `render_pitch_native.ps1` implement the native fallback. They preserve the original deck and refuse an existing final on initial creation. Select a new output filename in the private runtime spec to reproduce another copy.
