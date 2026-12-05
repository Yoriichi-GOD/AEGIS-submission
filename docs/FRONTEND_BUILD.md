# Frontend build and verification

The shipped frontend is React 19, TypeScript 5.9, Vite 7.3.8, Motion, React Router, Lucide and Zod. All packages are exact pinned in `frontend/package.json` with `package-lock.json`. Fontsource Inter and Baloo 2 assets are bundled locally. Original SVG charts use actual API results; Bklit/Kokonut were design references, not installed libraries or copied paid components.

## Managed Windows build diagnosis

Initial TypeScript checking passed. Vite 8.4.0's Rolldown native binding then failed with the observed message **“An Application Control policy has blocked this file.”** The native `.node` path was in the project's `node_modules/@rolldown/binding-win32-x64-msvc`.

The [official Rolldown getting-started guide](https://rolldown.rs/guide/getting-started) describes `npm install --cpu wasm32 --os wasip1-threads` and automatic WASI fallback. That path installed successfully, but actual builds then failed resolving Windows absolute config and HTML entry paths. `--configLoader native` bypassed config bundling but still failed resolving the HTML entry. This failed route is retained here; it was not a successful build.

The working fallback pins Vite 7.3.8 and plugin-react 5.2.0, with npm's Rollup override set to the official `@rollup/wasm-node@4.68.9`. TypeScript 5.9.3 uses JavaScript rather than the latest native compiler package. No OS policy was changed, no binary was unblocked, and no package source files were patched. [Vite 7 documents Rollup production bundling and compatible Node versions](https://v7.vite.dev/guide/).

Vitest 3 initially introduced three npm audit findings (including transitive Tinypool critical findings). The unused runner was removed. Four unit checks now use the already installed Playwright test runner; the resulting audit reported **0 known vulnerabilities**. This is a dependency database check, not a comprehensive application security audit.

## Commands

From `frontend`:

```powershell
npm ci
npm run typecheck
npm run build
npm test
$env:AEGIS_URL = 'http://127.0.0.1:62430'
npm run test:browser
```

Browser tests expect an already running built application. Windows uses installed Microsoft Edge (`channel: msedge`); other platforms use Playwright Chromium, which must be available/installed. Test output: `evidence/browser/frontend-test-results.json`; traces on failure stay under ignored `frontend/test-results`. The suite verifies actual API flows, approval/rejection/session switching, replay and downloads, mobile/reduced-motion, visible error/retry, and no external network requests. Axe is an automated check with limited coverage, not proof of full WCAG conformance.

Final suite: four unit checks plus five actual browser journeys. The additional journey exercises keyboard activation, modal focus trapping/restoration and cancellation without ticket mutation. Final Lighthouse desktop-preset runs used Chrome at 1440×900 with provided/unthrottled local CPU/network and scored 100 performance, 100 accessibility, 96 best practices on landing and Citadel. Reports include exact settings. An earlier desktop-viewport run with the default emulated user agent is retained separately; a reused-profile CDP connection failure led the harness to use a fresh profile for each audit. No field/mobile performance or complete WCAG claim follows from these scores.

## UI authority and accessibility

Capability tokens stay in React memory only and are sent in `X-Aegis-Token`. A full reload intentionally loses session access. Runs belonging to other in-memory sessions stay separate; switching sessions uses that session's token. Archived replay never calls a dispatch endpoint. Approval confirmation sends the recorded request digest and the server remains authoritative.

All interactive controls have names, visible keyboard focus and 48px primary touch targets. Approval dialogs trap focus, close on Escape and restore focus. Reduced motion disables layout transforms; mobile replaces map hit targets with a labeled control list. Status always has text and a shape, not color alone. Empty/missing figures use a dash or N/A, never invented zero metrics.

## Initial direction (superseded)

The user's subsequent black/silver, official Clash font and character brief replaces this original parchment/navy visual direction. The shipped revision is documented in [VISUAL_REVISION.md](VISUAL_REVISION.md); the initial draw below is retained as provenance, not as the current style contract.

The taste-skill draw selected **Dressed as something else** (seed `1705222363`): AEGIS's explicit grant boundary becomes a strategy citadel, whose buildings open actual engineering controls. The app draw uses **Data terminal** (seed `1701032884`). User-specified palette, sunny fortress artwork, chunky display font, map geometry, modest depth, 12–20px radii and Motion requirements override conflicting generic skill defaults. No four-photo or video floor was added: the masterplan explicitly requires a local offline lab and no autoplay video. The live thing is the actual Battle Lab comparison, not a decorative animation.

Each screen answers a job: Citadel—what control defended this run; Battle Lab—what actually executed in each arm; Council—which exact request awaits review; Archive—what does the receipt prove; Policies—what authority is granted; Training Grounds—what measured security/utility trade-off occurred. No fake counts, customer marks or model calls appear.
