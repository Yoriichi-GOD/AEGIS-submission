# Tools inspected and used

Inspected 2026-11-28. Safe machine inventory is `evidence/environment-inventory.json`; exposed runtime catalog is `evidence/tool-surface.json`. These contain metadata and credential-presence booleans, not credential values.

## Inspection

- **258 local SKILL.md entries** discovered across `.codex/skills`, `.agents/skills` and installed plugin caches. Catalog frontmatter, paths, content hashes and adjacent license-file presence were recorded. This is a catalog inspection, not a claim that every skill was executed or audited.
- Configured local MCP names: **node_repl**, **aws-mcp**. Their configuration keys/transport types were recorded without dumping commands, environment values or secrets. AWS services were unnecessary and not invoked.
- Runtime tool catalog includes Codex desktop, GitHub, Gmail, Calendar, Spaces, document control, Sites, pets and other plugins. Relevant capabilities were assessed; unrelated account data was not queried. No external messages, publication, deployment or account changes occurred.
- Tools available: PowerShell 7.6.9, Git 2.54, Node 24.18, npm 11.16, uv. Global Python was 3.14; project `.venv` uses **3.12.15**. No model-key environment variable was present among the explicitly checked providers.
- Bundled Codex runtime exposes Artifact Tool and Playwright. Edge and Chrome executables were verified. Global playwright-cli, ffmpeg and ImageMagick were absent; local Playwright/installed browser is used instead.

## Applied capabilities

| Capability | Use | Concrete artifact |
|---|---|---|
| hackathon-execution local skill | Build gates, frozen conformance protocol, independent state scoring, closure | BUILD_STATUS, evaluation protocol, evidence |
| design-taste-frontend local skill | Subject-specific landing/app direction, browser look-and-fix | frontend and its design notes |
| playwright-cli local skill / Playwright library | Actual browser interactions, desktop/mobile/offline/error verification | browser evidence and scripts |
| imagegen skill + built-in image_gen | Original citadel world illustration after backend gate | assets/prompts.md, assets/manifest.json, hero WebP |
| presentations skill + bundled Artifact Tool | Inspect and fill official 8-slide template locally | unchanged source, template renders, final submission deck |
| uv + project Python | FastAPI, strict schemas, SQLite, pytest, isolated evaluation | backend lockfile, tests, actual CSV/JSON |
| npm + local frontend dependencies | React, TypeScript, Vite, Motion, schema validation | package-lock, production build |
| Web read/search + direct HTTP | Official requirements, docs and licensing inspection | RESEARCH, organizer access log |
| Bounded parallel agents | Backend, evaluation, UI; root integration/QA/assets/submission | Shared integration contract; one owner per file |

No third-party skill was installed from remote source. Bklit and Kokonut docs/source license files were inspected, but their registries/paid assets were not copied. Original SVG charts/controls are the documented fallback. No model runtime or live provider integration is claimed.

Source artwork is copied into Aegis. The built-in generator also keeps its platform-managed original under Codex's generated-images cache; the application never depends on that cache. Development environments, outputs and submission materials are inside Aegis. Installed toolchain caches themselves remain platform-managed.
