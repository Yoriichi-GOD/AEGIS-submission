# Official Clash of Clans defense map

This records the initial sprite-migration checkpoint. The current [fortified base revision](FORTIFIED_BASE.md) adds connected walls, compartments, a defended core and an entrance. Its manifest includes two additional wall PNGs and its acceptance evidence is stored separately.

The user requested official Clash of Clans assets for the Citadel defense map. This scoped revision replaces the drawn map with the official Magic Home Village scenery and eight transparent building sprites. Each building still selects the same AEGIS control and opens its existing inspector and route. Backend authorization, approvals and evaluation semantics are unchanged.

| AEGIS control | Official fan-kit asset | Inspector route |
|---|---|---|
| Keep | Town Hall level 10 | Policies |
| Watchtower | Wizard Tower level 6 | Policies |
| Archive | Clan Castle level 6 | Archive |
| Barracks | Barracks level 6 | Policies |
| Vault | Gold Storage level 12 | Policies |
| Training Grounds | Laboratory level 7 | Benchmarks |
| Gatehouse | X-Bow level 1 | Policies |
| Council | Builder Hut level 5 | Approvals |

These names describe AEGIS controls; the game buildings are visual navigation metaphors. The current state and policy details come from the existing application.

## Sources and rendering

Source: [Supercell's official game asset library](https://fankit.supercell.com/d/vkEdmkUCngKw/game-assets). The nine provider-sized PNGs total 1,050,129 bytes. Their official titles, IDs, stable CDN URLs and SHA-256 hashes are recorded in [the map manifest](../assets/map-assets-manifest.json). Sanitized public discovery metadata is retained in [the source catalog](../assets/map-asset-discovery.json).

Original downloaded bytes remain unchanged. CSS frames the scenery and hides transparent export padding around sprites. It preserves their aspect ratios. The same sprite component serves the world map, mobile list and inspector. A warm ground ring identifies selection; native buttons preserve keyboard activation and focus. On widths of 700px and below, large labeled list buttons replace the world map.

All assets are served from the local app. Asset ownership remains Supercell's; see [the existing provenance and terms record](SUPERCELL_ASSETS.md). A visible unofficiality notice links the official policy below the map. The original SVG remains preserved in the repository.

## Verification and Definition of Done

The targeted regression suite is [defense-map.spec.ts](../frontend/tests/defense-map.spec.ts). It checks:

- All nine local and HTTP-served PNG hashes match the source manifest.
- All eight sprite controls select the correct inspector, retain their route and support keyboard activation.
- At 1440, 1100, 768 and 701px widths, building button bounds do not overlap and the page has no horizontal overflow.
- Hover does not shift the button's position. Map selection makes no mutation request.
- At 390 and 320px, all eight list controls have at least 44px height, load their artwork and work with reduced motion and keyboard input.
- Mobile accessibility scans have no serious or critical WCAG A/AA findings, and the map needs no external network requests.

The complete frontend suite also exercises three-arm runs, exact approval/rejection, session isolation, immutable replay, downloads, detector panels, errors and retries, route accessibility and validated response handling. Results, layout measurements, asset hashes and actual browser captures are retained under [evidence/official-map](https://github.com/Yoriichi-GOD/AEGIS/tree/a7a8115b7b8e9d5710252f3177e47b82be368082/evidence/official-map). Earlier backend and benchmark results remain separate checkpoints; this visual revision does not remeasure them.

The first regression run caught overlapping Archive and Vault hit areas at 1100px. The Archive moved upward and the map gained a minimum tablet height. The failing log remains in `tests-first-attempt.log`; final results are in `tests.log` and `frontend-test-results.json`.

With the local server running, reproduce from the project root:

```powershell
cd frontend
npm run build
$env:AEGIS_URL='http://127.0.0.1:62430'
$env:AEGIS_EVIDENCE_DIR='../evidence/official-map'
npm run test:browser
```

Windows uses the installed Microsoft Edge browser. Other platforms need Playwright Chromium installed as documented in the main README.
