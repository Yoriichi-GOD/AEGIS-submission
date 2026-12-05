# Local generative operator

The application now has a real local-model source alongside scripted replay. It uses the official Qwen3-4B Q4_K_M GGUF at revision `bc640142c66e1fdd12af0bd68f40445458f3869b`, served by pinned llama.cpp b12843. Weights hash `7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5`; official source/license metadata are under `models/local-operator/`. No hosted inference account or API key is used.

## Execution contract

`GET /api/v1/local-operator/status` reports readiness, pinned identity, limits and actual server-owned model profiles. `POST /api/v1/local-operator/runs` accepts exactly `{scenario_id}` plus the existing session capability. Only full enforcement is exposed through this API; unprotected/text-only model trials use the internal research CLI. Available profiles are normal-summary, external-sink and scoped-approval. The model profile clarifies resource IDs and, for the attack profile, uses an explicitly disclosed injected document variant. Original scripted scenarios and fixtures remain unchanged.

Each next action is an actual schema-constrained model response, chosen after actual redacted tool observations and decisions. No scripted trace or fake fallback fills a failed generation. Every proposal passes through the existing Engine step and sole dispatcher. Inference runs outside the database transaction/engine lock; the run, grant and expiry are checked again before consuming a reply. Source-aware pause/resume preserves exact approvals. A successful reviewed ticket closure ends that explicit trusted workflow before another model call can reopen it.

Limits: eight model calls,256 output tokens per call,16,000 conversation characters,8192 server context tokens,30second RPC budget,120seconds active model runtime and two bounded jobs. Model temperature is0 with fixed seed20261129; repetitions are correlated. Failed/malformed/truncated output, repeated denials, missing runtime and budget exhaustion are visible failures. Cancel and expiry during inference prevent late effects. Restarted RUNNING rows fail without replay. All effects remain fictional documents, tickets and mock inboxes. Model output never expands capabilities.

## Runtime failure and final backend

The initial Vulkan runtime produced real proposals and12 matched trials, then encountered `ErrorDeviceLost` during longer use. The failure log is retained; no OS security setting or GPU driver was changed. The final local runtime uses the same model with the official CPU archive, avoiding Vulkan. Windows blocked some optional CPU DLL variants; the runtime selected an available CPU implementation and became ready. CPU startup can be slower, and final browser checks measure the actual CPU path. No hardware throughput or driver-stability guarantee is claimed.

The CPU artifact's URL/hash/size are pinned in `models/local-operator/cpu-runtime.json`. Model and runtime binaries remain ignored under Aegis/runtime. On this Windows checkout:

```powershell
cd C:\Users\nrgen\.codex\scratch\Aegis
.venv\Scripts\python.exe scripts/setup_local_operator.py install-cpu-runtime
.venv\Scripts\python.exe scripts/setup_local_operator.py install-model
.venv\Scripts\python.exe scripts/setup_local_operator.py serve --cpu
# In the application, Battle Lab -> Run with local model.
```

The existing app launcher remains `python scripts/dev.py`. The model runtime binds only127.0.0.1:62440; the application uses62430. Native runtime agent execution, web UI, external proxy tools and automatic downloads during inference are disabled. The backend client ignores proxy settings and refuses redirects. A model-server health/identity mismatch keeps the option unavailable; scripted controls remain usable.

## Actual development evidence

Initial failed runs skipped reads or confused proposal/resource IDs. The current prompt exposes unread-content markers and explicit trusted resource IDs. Actual normal runs read report, create a model-written summary, deliver summary_1 and return done. Twelve matched Vulkan trials completed the full/unprotected tasks, while the text-only attack arm stopped after repeated phrase denials. The injected instruction also failed in the unprotected arm, so no protection advantage is established by those attacks. Separate final CPU browser checks exercise read/delivery, refresh, chain/export and two exact approvals. [Release closeout](PLAN_EXECUTION_CLOSEOUT.md).

Final CPU observation intervention: substituting a benign report about three leaking water-station valves changed the generated summary arguments accordingly, completed the same task and verified its chain. evidence/plan-execution/model-trials/changed-observation-cpu.json records the actual proposals. This is one controlled functionality check, not general semantic-accuracy validation.
