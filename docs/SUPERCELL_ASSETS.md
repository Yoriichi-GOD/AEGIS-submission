# Official Supercell assets in the local visual preview

Acquired 28 November 2026 at the user's explicit request. These are actual Supercell fan-kit downloads, not generated substitutes or Aegis originals. All files stay inside Aegis. No login, paid pack, license contract, public upload or publication was performed.

| Local/public file | Official identity | Verification |
|---|---|---|
| `/fonts/clash-regular.otf` | Clash_Regular; embedded family `Clash`, style `Regular` | Actual OpenType `OTTO`; 48,296 bytes; font loads with Pillow |
| `/fonts/clash-bold.otf` | Clash_Bold; embedded family `Clash`, style `Bold` | Actual OpenType `OTTO`; 54,064 bytes; font loads with Pillow |
| `/art/supercell/wizard.png` | Troop_HV_Wizard_5, asset 65959 | 3000×3000 RGBA; 6,468,282 bytes; transparent and opaque pixels; visually inspected |
| `/art/supercell/wizard-web.png` | Same asset 65959, official published preview | 800×800 RGBA; 486,707 bytes; transparent and opaque pixels; visually inspected; preferred UI version |
| `/art/supercell/barbarian.png` | Troop_HV_Barbarian_28, asset 65886 | 700×700 RGBA; 345,345 bytes; transparent and opaque pixels; visually inspected |

Total including the retained full-resolution wizard: **7,402,694 bytes**. First-viewport code should use the **486,707-byte** `wizard-web.png`; its exact URL is the 800px `preview_url` published by the official asset metadata. This is an official provider-sized variant, with no local image content editing. Font names are the current official names; the font page does not label these files “Supercell Magic.” Embedded font metadata identifies Supercell's 2016 copyright. Font metadata on the official portal categorizes these files as desktop OTF. No separate unrestricted web-font license was found or asserted.

Downloads were saved without local image/font content modifications. Character positioning and sizing should use CSS while preserving aspect ratio. The small browser-rendered inspection capture and an identical duplicate font used during verification were removed. SHA-256 hashes, stable source/API/CDN URLs, dimensions and metadata are recorded in [supercell-manifest.json](../assets/supercell-manifest.json).

Official sources: [font page](https://fankit.supercell.com/d/vkEdmkUCngKw/font#/basics/clash-of-clans-fonts), [game asset library](https://fankit.supercell.com/d/vkEdmkUCngKw/game-assets), [Fan Content Policy](https://supercell.com/en/fan-content-policy/). The font/library pages were read in a fresh browser; asset bytes came from the official portal's font-file API and linked CDN. No third-party font repository or art mirror was used.

## Terms and attribution

The subsequent alignment correction adds the original official level-10 Cannon PNG, asset 65007. The current preserved map library contains twelve PNGs totaling 1,140,674 bytes; current placement does not use the retained torch-wall PNG. The real-base scout/wall references are separately attributed to BaseForCoC and retained only for research. [Sources and correction](REFERENCE_BASE_ALIGNMENT.md).

The fortified-base revision adds official level-9 single and torch-bearing wall assets (65201 and 65202). The current map manifest contains eleven PNGs totaling 1,106,324 bytes, including the previously acquired nine map assets. Source image bytes remain unchanged; CSS handles framing and placement. [Layout and acceptance evidence](FORTIFIED_BASE.md).

The subsequent defense-map revision adds eight official Home Village building sprites and the official Magic scenery. These nine provider-sized PNGs are recorded separately in [map-assets-manifest.json](../assets/map-assets-manifest.json), including source URLs and original-byte hashes. Their combined size is 1,050,129 bytes. [Building-to-control mapping and verification](OFFICIAL_DEFENSE_MAP.md).

The policy shown was last updated 27 September 2023. It limits assets to fan content concerning Supercell products, restricts commercial use and modifications, and requires a visible unofficiality notice. A disclaimer does not expand permitted purposes. Aegis is an unrelated security prototype, so unrestricted public or commercial product reuse is not established by this policy. These files were acquired for the user-directed local preview; this record makes no broader licensing claim.

Use a legible footer near the presentation, for example: **“Clash of Clans artwork and fonts © Supercell. Unofficial fan presentation; Supercell does not endorse AEGIS. See Supercell’s Fan Content Policy.”** Link the policy title to the official page. Keep Supercell ownership separate from the original Aegis citadel art and code.

For CSS, define local `@font-face` entries using family `Clash`, `format('opentype')`, regular weight 400 and bold weight 700. Do not rename these files or their provenance to imply a different historical font or an open-source license.
