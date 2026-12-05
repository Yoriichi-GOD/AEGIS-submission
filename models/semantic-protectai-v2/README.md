# Optional local semantic advisory model

Official ProtectAI DeBERTa-v3-base prompt-injection v2 ONNX, pinned revision90c9989b1a342275dd0d1a95aad283c04e075671. Actual weights/runtime live only under ignored `runtime/semantic/`; this directory contains metadata and exact dependency pins.

Fresh matched400-item classification: semantic recall178/200 (89%),FPR1/200 (0.5%),F193.93%,accuracy377/400 (94.25%). Targeted seen benign NotInject FPR145/339 (42.77%) **fails promotion**. Status remains RESEARCH_ONLY_REJECTED_BY_GATE. Softmax/window-max score is uncalibrated and cannot authorize actions.

See `docs/SEMANTIC_DETECTOR_EXPERIMENT.md` for original preregistration, source/license limitations, latency, coverage bounds and reproduction. `manifest.json` pins official files/hashes; `status.json` binds actual evidence and failed gates to the model digest. No pickle/remote code or core backend dependencies are required by this isolated ONNX worker.
