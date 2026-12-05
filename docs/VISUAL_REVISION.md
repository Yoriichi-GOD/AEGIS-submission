# Black and silver citadel revision

The user's revised visual brief replaces the original parchment/navy direction. Functional routes, grants, API calls, deterministic policy, approvals and stored evidence semantics remain intact.

## Visual decisions

- **Landing / Persuade:** charcoal and black fields, engraved silver Clash lettering, a single forged gold “Run a raid” action, a darkened original AEGIS citadel, and original-byte official fan-kit wizard/barbarian artwork. The primary action opens `external-sink` ready for deliberate execution. Merely visiting the landing or following the CTA dispatches nothing.
- **App / Operate:** neutral black/charcoal panels, silver body copy and quiet material borders. Every previous blue/slate UI surface was systematically neutralized, including JSON, inputs, toolbars, sidebar, receipts and chart axes. Warm gold locates the primary action; emerald, ember and violet distinguish outcomes with explicit text and shapes. The original fantasy map remains an illustration, not a chart or live threat map.
- **Type and attribution:** actual locally served `Clash` Regular/Bold OTF files from the official current fan kit. The current files are named Clash, not an invented “Supercell Magic” substitute. Inter remains the working text face. See `SUPERCELL_ASSETS.md` and the visible fan-policy footer for source/terms.
- **Entry:** the landing exposes the ready raid path, a secondary Citadel link and a brief offline/no-key explanation. The illustrative sequence sits in the first viewport. No repeated capability pills, signup flow or dead control was added.

## Motion decisions

Landing motion is first-visit explanation and authored atmosphere. The fortress, characters and a few embers move on bounded transform/opacity animations after the initial heading reveal. Motion pauses when the hero leaves the viewport or the document becomes hidden. An explicit artwork control toggles motion.

The four-phase gate sequence is visibly labeled **“Illustration · no tools execute.”** Its phases explain source → proposal → deny → receipt; they are not backend events. Pause freezes both the interval and CSS packet animation. Replay resets the first phase. Reduced motion uses a static illustration with manual Step/Replay controls and no automatic phase advancement. Stored reading data and working app screens never move for decoration.

Timing uses the existing Motion 14 runtime, a named exponential ease-out, 250ms phase transitions and 7–8s bounded atmosphere. Buttons give 140–160ms press feedback. Hover movement is limited to fine pointers. Content below the fold remains visible before its small spatial entry settles.

## Evidence interpretation

The new read-only **External dataset evidence** section fetches `frontend/public/data/external-evaluation.json`. It reports the frozen detector's weak recall on external labeled text separately from the original 64 authored cases and from the adapted scripted dispatch experiment. It does not report official InjecAgent ASR, model-generated tool calls or a production protection rate. The compact action recommendation is to keep this detector advisory.

## Verification

`npm run build` produces the same-origin production app. `npm run test:browser` retains all nine existing checks: actual matched effects/export, exact approval/rejection/session switch, error/retry/mobile/deep links, automated Axe with all external requests blocked, keyboard/focus/cancel, and four format/API checks. Root integration adds `node scripts/verify_visual_revision.mjs` for actual font load, unclipped title/characters, normal animation phases, pause/replay, offscreen suspension, reduced motion, 320/390/768/1440 fit and current screenshots. Results must be read from the resulting receipts; a successful build alone is not visual verification.

No backend security policy or benchmark score was changed during this visual revision. Original official character/font bytes were not recolored, flipped or modified; CSS preserves their aspect ratios.
