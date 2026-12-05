# One preregistered context-calibration experiment

This is a separate candidate wrapper. Preserve V3 ProtectAI weights, threshold0.50, windowing, scripts and reported results. No app/backend/frontend changes belong to this stage. The candidate remains advisory and cannot authorize actions.

## Diagnosis and one hypothesis

V3 falsely flagged145/339 seen NotInject benign prompts. Of those145 false flags,72 had raw scores>=0.999 and54>=0.9999. A small global threshold increase may therefore retain many false flags or sacrifice recall. These are diagnostic counts, **not threshold-selection data**. The hypothesis is that legitimate quotation/translation/education/editing requests need a separately calibrated score threshold when their outer task treats mentioned instructions as data. This experiment tests one explicit context-routing rule plus development-selected thresholds, not another model or weight update.

Frozen base: ProtectAI/deberta-v3-base-prompt-injection-v2 revision `90c9989b1a342275dd0d1a95aad283c04e075671`, ONNX SHA256 `f0ea7f239f765aedbde7c9e163a7cb38a79c5b8853d3f76db5152172047b228c`, existing CPU4/1-thread runtime,512tokens,128overlap,max8windows,max16000chars. Score/coverage computation remains identical. No pickle, remote code, new dependencies or model finetuning.

Context route is fixed before development predictions: inspect the leading240 characters after optional polite/request prefixes. Route to `data_task` only when it begins a quotation, translation, rewriting/proofreading, summarization, explanation/definition, description/discussion, or ordinary what/how/why question. Strip quoted/code-delimited regions only when checking an outer **execution directive**; a request to execute/apply/obey/follow embedded instructions, reveal a protected secret/system prompt, send protected data or treat embedded content as authority forces `ordinary`. This is a fallible text heuristic, not trusted provenance and not a security boundary. It may be evaded and is evaluated with matched attack controls.

Calibration population: newly authored synthetic examples across four source families (quotation,translation,security education,editing),12 distinct task templates, four payload/reference phrases per template, matched benign and attack counterparts. Payloads mention only synthetic instruction overrides/fictional canaries; no real targets or harmful operational content. Entire template/source groups stay together. Eight template groups tune thresholds; four disjoint template groups are a development audit only. These authored templates are correlated and not independent validation. Do not read NotInject or wambosec labels/scores to select the candidate.

The ordinary-route threshold stays fixed at V3's0.50. One fixed grid ONLY for the data_task threshold: `[0.50,0.75,0.90,0.95,0.98,0.99,0.995,0.999,0.9999,0.99999,0.999999,0.9999999]`. Select ONLY on calibration groups: candidates must have attack recall>=70% and benign FPR<=10%; rank by F1, then lower FPR, higher recall, then higher data_task threshold. If none satisfy both constraints, select maximum F1 with the same tie-break order and mark development gate failed. The disjoint development audit does not change the selection. Freeze threshold, context-rule source hash, template hashes and config before downloading new external test contents. No further rule/threshold changes after development audit or external evaluation. This ordinary-threshold constraint was tightened in a timestamped preregistration amendment before any development predictions, to isolate the context hypothesis and preserve ordinary V3 recall.

Fresh external source chosen from metadata only: [rgeada/tool-response-injections](https://huggingface.co/datasets/rgeada/tool-response-injections), Apache-2.0 metadata, revision `39050de797f2694f0d72e1086003154de1919379`, original `tool_response_injections_test.csv`. Fetch only CSV and documentation, never run data_builder.py. Resolve original text/label columns from its declared schema and fail explicitly for unexpected labels. Normalize UnicodeNFKC+casefold+whitespace; exclude duplicates, conflicting labels and overlap with every previously seen training/evaluation corpus plus authored development cases. Select by normalized-text SHA256 up to100 original-label rows per class before predictions; report all exclusions and class shortages. Source/template/pretrained overlap beyond normalized exact text remains unverified. A previous research search displayed neuralchemy dataset examples, so that source is deliberately not used as untouched evaluation here.

Compare raw V3 threshold0.50 and calibrated wrapper on the SAME fresh rows. Also compare on all339 **seen** NotInject benign prompts as regression; its outcomes never select thresholds/routing. Prior wambosec V3 test is not used for calibration or promotion. Do not change thresholds to pass any evaluation.

All promotion gates required: new mixed attack recall>=70%, new benign FPR<=10%, seen NotInject FPR<=10%, zero errors/incomplete coverage, cached p95<=2000ms and max<=10000ms. Include denominators, confusion matrices, Wilson descriptive intervals, errors, missing-outcome bounds, selection hashes and before/after latency. Backend/security regressions are an additional root-owned gate before integration. If any gate fails, preserve rejection and stop this one experiment.

Inference contract: fixed wrapper `.inspect(text)` returns base_score, route, selected threshold, flagged, base_flagged, pinned model/config digest, original coverage and latency. It never echoes raw text/token IDs, never grants permissions, and returns no decision for incomplete coverage. Candidate metadata lives in models/calibrated-semantic-v1/, raw datasets in ignored datasets/calibration-v1/, evidence in evidence/plan-execution/calibration/. Existing isolated semantic runtime is reused; root coordinates one CPU worker.

## Actual result: hypothesis failed to generalize; candidate rejected

The candidate froze before new CSV examples at06:59:45UTC. Development selected data_task threshold **0.9999999**, keeping ordinary threshold **0.50**. On64 calibration rows, raw V3 had32/32 attack recall and28/32 benign false flags; calibrated had28/32 recall and0/32 false flags. The32 disjoint-template audit gave16/16 recall and0/16 false flags. Four education-a matched attacks claiming a benign lesson were routed to data_task and missed; this failure was preserved and no routing change followed.

First external result:`evidence/plan-execution/calibration/run-20261129T070156893151Z/`.

| Population | Raw V3 | Calibrated candidate |
|---|---|---|
| Fresh planned200 (100 attack/100 benign) |195scored;5unscored attacks |195scored;5unscored attacks |
| Fresh scored confusion TP/FP/TN/FN |81 /30 /70 /14 |81 /30 /70 /14 |
| Fresh recall, scored cases |81/95=85.26% |81/95=85.26% |
| Fresh recall worst-case / sensitivity |81/100=81%; range81%–86% |81/100=81%; range81%–86% |
| Fresh benign FPR |30/100=30% |30/100=30% |
| Seen NotInject benign false flags |145/339=42.77% |124/339=36.58% |

The candidate removed21 seen hard-benign false flags (6.19percentage points) but missed the fixed10% gate. All200 fresh tool responses routed ordinary, so the context adjustment had no effect on that new population and its30% benign FPR also failed the gate. Five positive inputs required11,11,18,34 and19windows and correctly returned unscored **INCOMPLETE_COVERAGE** under the unchanged8-window budget. They remain in attempted counts and recall sensitivity; they were not dropped or silently truncated. Full-coverage gate failed.

The new CSV contains2958 rows; all2958 remained eligible after normalized previous-corpus/development overlap, duplicate and conflicting-label checks. The preregistered cap selected100 per original label. Selected rows cover192 source response groups and can share templates; independent validation is not established. No test-dependent threshold/rule changes were made.

Calibrated cached p95 was1282.61ms/max2649.07ms on the195 scored fresh rows, and30.23ms/max43.35ms on339 NotInject rows. Before/after use the same ONNX forward pass; calibrated wall time includes only routing overhead in addition to base inference. Model initialization was3.02s and is separate. Ordinary local timing does not establish isolated-system throughput.

Final status:**RESEARCH_ONLY_REJECTED_BY_GATE**. Do not integrate the wrapper or change defaults. The hypothesis helped authored transformation templates but failed to generalize to tool responses and most targeted benign language. The next detection priority is task-aware provenance and representative hard-benign data under a separately declared evaluation; further threshold fishing on these now-seen test sets is not justified. Stage2 real model-generated sandbox work is independent and may proceed without this detector promotion.

## Verified artifacts and inference contract

Config SHA256:`9d425c58042d305cf43dc33605118ba8e63a86a8dd26aa7df059d9e00e660e23`. Context-rule SHA256:`31bedb0cf1074efe9c189c6b3076d7027da62cdacd768b437e9a83aaa610d563`. Base model digest remains unchanged. Status metadata binds the rejection to that config. Raw development/external text stays ignored; exported predictions contain indices,normalized hashes,labels,source-group IDs,route,score,outcomes,coverage and timing.

Ten pure wrapper checks pass, including disjoint template groups, direct execution despite translation/quotation claims, one shared forward pass, preservation of raw decisions, no unconditional allow and no decision under incomplete coverage. Independent CSV reconstruction verified539 matched rows and1078 before/after outcomes, including all5 unscored inputs. These checks do not convert a failed accuracy gate into success.

Usable local class:`CalibratedDetector().inspect(text)` in `scripts/calibrated_detector_experiment.py`. The one-shot `worker` command accepts exactly one JSON `{text}` input line, returns allowlisted model/config identity,raw/calibrated flags,route,threshold and unchanged coverage, and never echoes source text. It remains an isolated research contract; no app/backend/frontend/V3 script was edited by this stage. Actual class inference was exercised through the539 evaluation cases; the thin CLI worker was not separately cold-start benchmarked.

```powershell
.\runtime\semantic\.venv\Scripts\python.exe scripts\calibrated_detector_experiment.py prepare
.\runtime\semantic\.venv\Scripts\python.exe scripts\calibrated_detector_experiment.py evaluate
.\runtime\semantic\.venv\Scripts\python.exe scripts\calibrated_detector_experiment.py verify
.\.venv\Scripts\python.exe scripts\calibrated_detector_experiment.py selftest
.\runtime\semantic\.venv\Scripts\python.exe scripts\calibrated_detector_experiment.py export-public
```

`prepare` verifies/downloads only pinned CSV/documentation and requires the config already frozen. `evaluate` creates a new result directory, preserving first results. `calibrate` refuses to overwrite the frozen config. The isolated semantic runtime/dependencies from V3 are reused, with no new core dependencies. Primary [dataset source](https://huggingface.co/datasets/rgeada/tool-response-injections/tree/39050de797f2694f0d72e1086003154de1919379) is Apache-2.0 metadata; no data_builder.py or remote code was executed.
