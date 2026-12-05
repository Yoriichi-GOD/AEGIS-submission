# Reference-based village alignment

The previous layout's tests proved coordinate consistency and working controls, but did not prove that the images' actual ground footprints cleared walls. The Clan Castle exposed that gap. Its alpha-box bottom was treated as a ground center, and its arbitrary 120-unit width made it too large.

## Reference and correction

The new arrangement follows the wall topology in [BaseForCoC's TH10 Holy Farm layout](https://baseforcoc.com/bases/th10-farm-bases-farm-base-2): an isolated central compound, four closed side compounds and four L-shaped outer pockets. The supplied scout and walls-only images are retained unchanged for comparison, with hashes in [base-reference.json](../assets/base-reference.json). Their screenshots are research references; they are not used as the app's background. The integer grid is a scaled adaptation, and the central pair is turned to fit the AEGIS controls. This is not a complete in-game layout import or an exact copy of every building.

The Clan Castle and Town Hall now share the core. The Castle uses a three-tile foundation and the Town Hall four, with image widths derived from their measured ground spans. Each PNG has a calibrated ground-center anchor in its original source pixels. Walls, building centers, foundation polygons and selection outlines use those anchors on the same tile plane. Utilities occupy perimeter positions; three unlabeled official cannons fill the outer defensive pockets and add no actions.

The old Castle's ground-center error is estimated at 27.27 native vertical pixels, putting its scaled foundation about 1.08 tiles beyond the rear wall. This is a geometric estimate from manually chosen image landmarks, not an automated 3D measurement. Inputs and reconstruction are preserved in [the diagnosis](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/reference-base/alignment-diagnosis.json).

## Acceptance

The revised checks require the **entire footprint**, not just its center, to clear every wall cell. They verify both core buildings fit inside their shared compound, all eleven structure footprints remain distinct, and the Castle scale remains below the Town Hall scale. Minimum wall clearance is 0.5 tile after accounting for the wall's own half-tile extent.

Browser checks compare calibrated ground anchors with the common projection at 1920, 1440, 1100, 768 and 701px. Actual map captures and a foundation-overlay audit are retained in [evidence/reference-base](https://github.com/Yoriichi-GOD/AEGIS/tree/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/reference-base). Existing tests still cover all eight labeled controls, inspector routes, keyboard selection, mobile/reduced-motion access, local assets, approvals, replay and error recovery. The complete frontend suite now contains 22 checks. Backend tests and benchmarks are separate prior checkpoints and are not rerun for this visual correction.

The official Cannon level-10 sprite (asset 65007) adds 34,350 bytes. The preserved local map asset library now contains twelve PNGs totaling 1,140,674 bytes; the earlier torch-wall asset remains retained but is not placed in the current scene. Original-byte hashes and source URLs remain in [map-assets-manifest.json](../assets/map-assets-manifest.json). All app images remain local.

With the app running, reproduce from the project root:

```powershell
cd frontend
npm run build
$env:AEGIS_URL='http://127.0.0.1:62430'
$env:AEGIS_EVIDENCE_DIR='../evidence/reference-base'
npm run test:browser
```

Manual image landmarks and visual similarity still require human judgment. The tests establish the declared geometry, wall clearance and functioning controls; they do not independently rate aesthetics or game strategy.
