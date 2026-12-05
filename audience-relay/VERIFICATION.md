# Relay acceptance evidence

Status: **IMPLEMENTED AND VERIFIED LOCALLY**. Public deployment and genuine gateway integration are owned by the Commander and remain independently verified gates.

| Requirement | Actual evidence |
| --- | --- |
| Create/join/vote/change/close/result | Integration suite; browser two-context flow |
| Auth and room isolation | Bootstrap, presenter and participant cross-role/cross-room negative tests |
| Strict input and origin | Unknown fields, malformed JSON,8KiB, foreign/null origin, unsupported challenge/duration tests |
| Race safety and duplicate voting |100concurrent participants;20concurrent replacements; close race accepts or rejects each vote without duplication |
| Capacity and shared NAT |510concurrent joins:500accepted,10room-full rejections; no IP limiter |
| Server clock and control | Deadline/pause/resume/extension/reset/cancel/end tests |
| Expiry and presence |45second presence transition and4hour inaccessible TTL; next creation cascade cleanup |
| Bounded result history |20published rounds and21st-round rejection |
| Result immutability | Changed result rejected; reordered identical JSON accepted without version/history mutation |
| Durable storage | Actual SQLite file close/reopen preserved room, token authentication, vote and presenter close |
| Mobile browser | Two real Edge/Chromium browser contexts with mobile viewport emulation |
| Reconnect | Browser offline→online and reload retained same session |
| Accessibility/responsive | Axe0violations; no overflow at320/360/390/768/1280; keyboard/focus styling implemented |
| Local HTTP performance | Five load scenarios at scheduled50QPS, zero scenario failures; raw JSON retained |
| Genuine gateway result | **NOT VERIFIED by this agent**; browser publication explicitly synthetic |
| Hosted D1/public URL/real phone | **NOT VERIFIED by this agent** |

Latest integration run:11passed,0failed. One intermediate test-edit run failed because an assertion referenced an out-of-scope test variable; the assertion was fixed and the suite rerun. This was a test-harness defect, not evidence of relay correctness in that intermediate run.

The first browser run failed on one404resource (missing favicon); its report is preserved. The corrected run has zero console errors and failed resources. Independent Creative Director review requested a denser voting layout. The corrected screenshot was recaptured and the full browser flow passed again: four full challenge choices are visible at390x844, first accepted-state card y312.53px, card height112px. Before acknowledgement, the first choice is approximately278px from the top.

At250participants in the local HTTP run:250accepted initial votes,10accepted replacements,250unique final votes, late vote409. Joinp95=24.24ms; votep95=28.10ms; pollp95=22.89ms. These are loopback Node/SQLite-adapter measurements, not Cloudflare D1 or auditorium device capacity.

Artifacts:
- evidence/load-local-latest.json
- evidence/browser/report.json
- evidence/browser/report-first-failure.json
- evidence/browser/join-390.png
- evidence/browser/voting-390.png
- evidence/browser/result-390.png

Do not declare the public audience release done until an anonymous deployed browser session joins, votes, receives a real gateway-derived selected result, and the main gateway/model remain private.

A later unprivileged shell rerun passed10tests but could not create the restart-test directory because the Aegis checkout is outside the shell writable root (EPERM). This environment-permission failure is not a relay test pass. The authorized elevated rerun is recorded below.

Final authorized integration rerun:11passed,0failed, duration1212.40ms. Built-artifact smoke also passed: defaultfetch imported from dist/server/index.js, durable room creation succeeded, original WebP served with exact16,144bytes, client bundle contained no privileged routes/bootstrap key/gateway ports. Worker203,515bytes;0external imports.
