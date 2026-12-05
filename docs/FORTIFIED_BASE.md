# Fortified Citadel layout

Historical checkpoint: the user found the Clan Castle's alignment incorrect. The current [reference-based alignment correction](REFERENCE_BASE_ALIGNMENT.md) replaces the invented eight-compound grid with a real TH10 wall-plan adaptation and calibrates image ground anchors. The evidence below records this earlier version.

The user found the first official-sprite map too scattered. This revision arranges the same eight controls into a connected Clash-style base: a walled Keep at the center, adjoining compounds, a single entrance into the Gatehouse approach, official wall pieces and torch-bearing entrance walls. The map and inspector retain their existing actions and role descriptions.

## Layout and rendering

`frontend/src/lib/base-layout.ts` owns the village tile coordinates, eight compartment boundaries, connected wall network and entrance. All building feet, walls, courtyard surfaces and foundations use one isometric projection. Scene objects are painted by ground depth, so foreground walls naturally cover the foot of a building while rear walls sit behind it. Nameplates use a separate noninteractive layer to stay readable above foreground walls.

The wall network has **174 ordinary pieces and two torch-bearing entrance assets**. The Keep's core is fully enclosed. A three-tile opening in the southeast perimeter leads into the larger Gatehouse approach. The original eight functions remain: Keep, Watchtower, Archive, Barracks, Vault, Training Grounds, Gatehouse and Council. Phones retain the large illustrated list controls.

The geometry is an authored visual arrangement. It does not add gameplay or alter the AEGIS authorization model.

Two new, unmodified official PNGs are `Building_HV_Wall_level_09_1` (asset 65201) and `Building_HV_Wall_level_09_2` (asset 65202), from [Supercell's official fan kit](https://fankit.supercell.com/d/vkEdmkUCngKw/game-assets). The app now serves **11 map PNGs, totaling 1,106,324 bytes**. Stable source URLs and original-byte hashes are in [the map manifest](../assets/map-assets-manifest.json). Sanitized wall discovery metadata is retained in [base-layout-discovery.json](../assets/base-layout-discovery.json). The original sprite checkpoint and its evidence remain preserved.

## Definition of Done and evidence

| Requirement | Actual verification |
|---|---|
| A coherent base with walls, sections and a defended core | Actual desktop/tablet captures; eight occupied compounds, one continuous wall network and complete core wall ring |
| One deliberate entrance | Geometry check verifies exactly three missing southeast perimeter tiles and flanking entrance walls |
| Shared ground plane | Browser measurements match building feet to the common projection within 0.1 native map unit |
| Readable names | Label bounds are distinct and above wall depth at 1920, 1440, 1100, 768 and 701px |
| Existing eight controls preserved | Clicks, keyboard selection, inspector images and route targets verified across four widths |
| Phone accessibility and reduced motion | All eight controls at 390/320px; no serious/critical accessibility findings or horizontal overflow |
| Local original assets | All 11 HTTP-served PNG hashes match local source bytes; no external asset requests required |
| Existing functionality protected | All 20 frontend regression checks passed, including approvals, replay, exports, errors and detector panels |
| Structural regressions | Two additional base-specific checks passed; source geometry and real browser projection verified |
| Build and design checks | Production build passed; mechanical design detector returned no findings |

Results: [regression log](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/fortified-base/tests.log), [base check log](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/fortified-base/structure-tests.log), [layout measurements](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/fortified-base/structure/base-structure.json), [desktop map](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/fortified-base/map-1440.png) and [verification receipt](https://github.com/Yoriichi-GOD/AEGIS/blob/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/fortified-base/verification.json). Backend tests and benchmarks were not rerun for this scoped UI revision.

With the app running, reproduce from the project root:

```powershell
cd frontend
npm run build
$env:AEGIS_URL='http://127.0.0.1:62430'
$env:AEGIS_EVIDENCE_DIR='../evidence/fortified-base'
npm run test:browser
```

The full command now discovers all 22 checks. The stored acceptance run consists of the 20 regression checks followed by the two new structural checks in a separate result folder.
