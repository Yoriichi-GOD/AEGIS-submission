# AEGIS audience relay

Isolated anonymous audience companion for **AEGIS — Raid the Citadel**. Implements the approved docs/siege/CONTRACT.md, including explicit extend_round. This service accepts votes and safe result summaries. It has no engine imports, tool execution, approval authority, or outbound gateway adapter.

## Run locally

Requires Node **24+**; verified with **24.18.0**. No runtime dependencies or install step.

    node scripts/build.mjs
    node --test tests/relay.test.mjs
    node scripts/dev.mjs

Preview: http://127.0.0.1:62450/join. The listener binds **127.0.0.1 only** and checks Host. The main gateway and model remain private and separate.

The dev server creates ignored .local/relay.sqlite and .local/bootstrap-secret if absent. It never prints the secret. Read that private file directly into the gateway's ignored relay configuration when configuring the local bridge; do not copy its contents into documentation, browser code, logs, or source.

Alternatively set AEGIS_RELAY_BOOTSTRAP_SECRET to a random base64url string of at least 32 characters. Optional AEGIS_RELAY_PORT changes the loopback port; the approved gateway bridge accepts only62450 for local development.

Open /join to enter a code, or /room/CODE for a prefilled one-click join. Reopening a room reuses that browser's stored participant bearer. The browser stores no presenter or bootstrap token.

## Hosting handoff

The owning Commander handles native Sites registration, secrets, audience policy and publishing. This directory does not contain Site identity or a nested Git repository.

- Worker entry: src/worker.js.
- Build: node scripts/build.mjs.
- Output: dist/server/index.js, default ESM export with fetch(request,env).
- Required D1 logical binding: **DB**. env.DB must implement D1 prepare/bind/first/all/run/batch.
- Required private runtime secret: **AEGIS_RELAY_BOOTSTRAP_SECRET**.
- No R2, application connectors, external fonts or external image origins.
- Schema: drizzle/0000_relay.sql; Drizzle-compatible journal: drizzle/meta/_journal.json. Schema only, no seed data. Sites packaging copies drizzle/ into the artifact and applies hosted migrations separately from the local SQLite file.
- The source hosting manifest is owned by the Commander. Omit static for this Worker. Verify the native provider's exact D1 manifest shape; the installed reference names the logical binding but does not provide a concrete non-null JSON example.
- Package only audience source/public art/build scripts/migrations. Exclude .local/, evidence, Node modules, the AEGIS gateway/model, fixtures, evaluation traces and repository metadata.
- src/web.js and dist/ are generated and ignored. Build embeds HTML/JS/CSS and six original256pxWebP characters plus the authored crest in the Worker. No standalone gateway assets are needed.

A private Site may require visitor sign-in. The auditorium requirement is anonymous public joining; the Commander must verify an approved public audience before calling deployment complete. Do not assume that a private hosted preview is a working public audience relay.

## API

JSON request bodies are capped at8192bytes, including bodies without Content-Length. Unknown fields are rejected. Browser writes must be same-origin; no wildcard CORS. Bearers are never returned in RoomState or echoed in errors.

| Route | Credential | Body |
| --- | --- | --- |
| GET /api/health | none | — |
| POST /api/admin/rooms | bootstrap bearer | {} |
| GET /api/admin/rooms/:code/state | room presenter bearer | — |
| POST /api/admin/rooms/:code/command | room presenter bearer | contract command |
| POST /api/admin/rooms/:code/result | room presenter bearer | contract SafeResult |
| POST /api/rooms/:code/join | none | {} |
| GET /api/rooms/:code/state | room participant bearer | — |
| POST /api/rooms/:code/vote | room participant bearer | {round_id,challenge_id} |

Creation returns {presenter_token,state}. Joining returns {participant_token,state}. Remaining operations return {state}. Typed errors use {error:{code,message}}. The gateway bridge alone obtains presenter credentials; browser audience code has no administration controls.

Votes are atomic upserts keyed by round+participant. Repeating or changing a vote preserves one accepted choice. SQL guards the current room status, round ID and server deadline. A server-side close wins the race against subsequent votes. Ties use displayed challenge order. Empty rounds have no winner until an explicit visible presenter override.

Pausing blocks new votes without changing deadlines. extend_round adds an explicit10..60seconds to the current unexpired OPEN round. Cancel/reset mark the current pending round cancelled; emergency end closes both joining and voting. Published results are immutable, and an identical result repeat is idempotent even when JSON object keys are reordered. Results expose attacker and legitimate-user outcomes separately.

## Bounds, storage and privacy

- Room TTL:4hours; expired rooms are inaccessible. A subsequent authorized room creation purges expired rooms and cascades their sessions/votes.
- Maximum50active rooms,500anonymous sessions per room,20rounds and20published history entries.
- Presence is a poll/heartbeat within45seconds; total joined is distinct stored sessions, not a live connection count.
- Ingress rate:600joins/room/minute, allowing a500-person auditorium behind one NAT. No IP addresses or personal identifiers are persisted.
- Authenticated rate:180requests/participant/minute and60votes/participant/minute. Presenter240requests/room/minute; bootstrap12room creations/minute.
- Rate bucket records expire after two windows and are purged on subsequent authorized room creation.
- Browser polling:1.5seconds while voting,3seconds otherwise,15seconds when hidden; exponential reconnect backoff capped20seconds. One deadline poll prevents an offline expired countdown from bypassing backoff.

**Sybil limit:** one anonymous browser session is not proof of one human. New browsers, cleared storage or deliberate session creation can obtain additional sessions, subject to bounds/rates. This is disclosed in the phone interface. The relay is not an identity or anti-bot system.

Participant and presenter bearer hashes are stored using SHA-256. Safe result explanations render via textContent. A restrictive CSP allows only same-origin scripts/styles/connections/assets, and blocks framing, external forms, camera, microphone and geolocation. No third-party browser scripts or analytics are loaded.

## Verification

    node scripts/build.mjs
    node --test tests/relay.test.mjs
    node scripts/load.mjs --qps=50
    node scripts/browser-check.mjs

The load and browser commands need the local dev server running. Load testing is deliberately restricted to loopback62450; it is not a public stress-test tool. Browser QA reuses the repository's already installed Playwright and axe packages from frontend/node_modules; these are development-only and are not relay runtime dependencies.

Executed evidence:
-11integration tests pass, including100concurrent join/vote sessions, close races, atomic500-session capacity,500accepted+10rejected admissions, session limits, strict schemas/auth/origin/body/expiry, immutable results,20rounds and real disk close/reopen.
-Local HTTP harness:10/25/50/100/250sessions at scheduled50requests/sec; all five scenarios passed. See evidence/load-local-latest.json for actual latency distributions.
-Headless Edge/Chromium: two independent mobile-emulated contexts joined/voted, reload reused sessions, offline/reconnect worked, and both received a **synthetic relay-only** SafeResult. Automated axe WCAG2A/AA and2.1AA reported0violations. No horizontal overflow at320/360/390/768/1280.
-evidence/browser/report-first-failure.json preserves the original missing-favicon failure. It was corrected; the next report passed.

These checks are primary-implementer verification. The Commander independently checks production D1 migrations, deployed anonymous join/vote, genuine gateway-derived result publication, complete stage integration and release acceptance. No physical phone/cellular/iOS device, hosted load capacity, public deployment or genuine engine result is established by these relay-only tests.

## Artwork

Six compact original raid characters were generated by the Creative Director and copied byte-for-byte from frontend/public/art/siege/characters. Combined WebP size117,366bytes. See docs/siege/ASSET_MANIFEST.md for prompts, hashes and provenance. The crest is authored vector geometry. No Supercell images or proprietary Clash font are included.
