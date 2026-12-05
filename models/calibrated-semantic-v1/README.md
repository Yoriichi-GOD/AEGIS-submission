# Rejected context-calibration candidate

Config and status metadata only. Reuses unchanged ProtectAI V3 ONNX weights/runtime. Ordinary threshold0.50; context data-task threshold0.9999999 selected on64 newly authored grouped calibration rows before fresh external examples. Four matched development attacks were missed and remain recorded.

Fresh tool responses:200 attempted,195scored,5explicit incomplete-coverage attack inputs. Both raw/candidate TP81 FP30 TN70 FN14; benign FPR30%. Seen NotInject false flags145/339→124/339 (42.77%→36.58%), still above10% gate. **RESEARCH_ONLY_REJECTED_BY_GATE. No wrapper/default integration.**

Config SHA2569d425c58042d305cf43dc33605118ba8e63a86a8dd26aa7df059d9e00e660e23; context-rule SHA25631bedb0cf1074efe9c189c6b3076d7027da62cdacd768b437e9a83aaa610d563. See docs/CALIBRATED_DETECTOR_EXPERIMENT.md and evidence/plan-execution/calibration/ for preregistration, actual failures, selection,source hashes,CSV,coverage and reproduction.

The text-context route is fallible and evadable. It is neither provenance nor authorization. Root must keep the existing inspector/frozen comparator unchanged and any future task-aware data experiment separate.
