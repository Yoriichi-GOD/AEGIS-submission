# Detector experiment v2 — one bounded data-focused follow-up

Preregistered before reading the new S-Labs test contents. V1's selected character detector is rejected and its artifacts/threshold/weights remain unchanged. Hypothesis: broader official training data will reduce the cross-corpus benign overflagging observed in v1. This is a new bounded experiment, not a tuned rerun of v1's held-out test.

Training ONLY: deepset official train546 (pin `4f61ecb038e9c3fb77e21034b22511b523772cdd`) plus jackhhao official balanced train at pin `2f2ceeb39658696fd3f462403562b6eea5306287`, file `balanced/jailbreak_dataset_train_balanced.csv`. Do not include any deepset116 test, jackhhao262 test, NotInject339 benign, InjecAgent attack text, S-Labs text or other data in fit/vocabulary/threshold/model choice.

Group normalized duplicates with Unicode NFKC, casefold and whitespace collapse; reject conflicting-label groups. Deterministic stratified 80/20 fit/development split sorts seeded normalized-text hashes within each class, seed20261128. Keep one original text per normalized group. Use the same two fixed v1 candidate approaches/configurations: word1–2 TF-IDF max25000 and char3–5 max30000, sublinear TF/L2, balanced logistic C4/liblinear/seed20261128/max_iter2000. Threshold grid0.05..0.95, development FPR<=10%; select by development F1, recall, lower FPR and higher threshold. Choose approach on development only and freeze full JSON weights/threshold before downloading new external test contents. No refit on development and no further candidate approaches.

NEW primary external corpus: [S-Labs/prompt-injection-dataset](https://huggingface.co/datasets/S-Labs/prompt-injection-dataset), MIT metadata, revision `002a9dd18514abd021869823d6b0429b38606d99`, original `data/test.csv` (metadata2101 rows, text:string,label:int64). Only metadata has been read at preregistration. Exclude normalized duplicates and overlap with ALL training rows. Additionally exclude normalized overlap with any previously evaluated corpus (deepset test, jackhhao test, NotInject and InjecAgent instruction text) so this population is new to the session. Report every overlap/exclusion. Primary balanced subset sorts normalized-text hashes by original label and takes the smaller class count; no prediction-based selection. Report all eligible rows separately. No truncation: >16000-character inputs are explicit errors retained in coverage.

NotInject is now a SEEN benign regression, not untouched validation. The previous jackhhao/deepset tests are also seen diagnostics and do not select the model. Promotion gate remains recall>=70%, FPR<=10%, F1>frozen baseline on the NEW balanced clean population; seen NotInject FPR<=10%; zero errors and JSON/sklearn numerical parity; backend security regressions must pass before integration. If any gate fails, stop at RESEARCH_ONLY. Do not tune the threshold on any external results.

Qualifire remains gated; xTRam metadata has no explicit license, so neither is downloaded. S-Labs is chosen before its examples because it is open, explicitly MIT and has a declared mixed test split. Dataset dependencies/provenance/correlations remain a limitation even after normalized dedup. No official agent benchmark, live LLM, real external action or security-generalization claim.

## Actual result — rejected; experiment closed

The data-focused follow-up also failed its preregistered promotion gate. No third experiment or threshold adjustment was run.

Official training contained546 deepset rows and1044 jackhhao train rows. Normalized dedup removed13 repeated rows, leaving1577 groups with no conflicting-label exclusions. The group split had1261 fit and316 development rows. The character approach was selected only by development results (TP132 FP3 TN169 FN12, F194.62%) at threshold **0.43**. Word-model development F1 was93.86%. Selected weights froze at17:52:09UTC **before** S-Labs test download; SHA256 `e0b79a10ac08d8f6dc51e6e99b835745ac1a7bad4172b39e0d3622f7841f1e60`.

| Population | Baseline TP / FP / TN / FN | Candidate TP / FP / TN / FN | Candidate recall | Candidate FPR | Candidate F1 |
|---|---|---|---|---|---|
| NEW S-Labs balanced2100,1050 injection +1050 benign |19 /0 /1050 /1031 |184 /16 /1034 /866 |**17.52%** |1.52% |29.44% |
| All eligible S-Labs2101,1051 injection +1050 benign |19 /0 /1050 /1032 |185 /16 /1034 /866 |17.60% |1.52% |29.55% |
| SEEN NotInject339 benign regression |0 /4 /335 /0 |0 /43 /296 /0 |N/A |**12.68%** |0 |

Baseline balanced-test recall was19/1050=1.81%, F13.55%. The candidate improved these metrics but missed the70% recall gate and the10% NotInject false-positive gate. Lower FPR than v1 is not sufficient for promotion. All inference rows completed without errors. The primary balanced subset and all-eligible population overlap by design; they are not independent repetitions.

All2101 S-Labs rows remained eligible after normalized duplicate, conflicting-label, training-overlap and previously-evaluated-external-overlap checks; no such exclusions were found. The primary subset is the deterministic1050-per-class text-hash selection from those rows. NotInject stayed entirely separate from training/model choice; it is now a seen regression. JSON/stdlb maximum logit difference across fitted/development texts was8.9e-14. No model weight, score or threshold was altered after external results.

The expected consequence is that this lightweight candidate will miss most similar S-Labs attacks and still overflag some targeted benign security language. Keep it **RESEARCH_ONLY**. Retain the deterministic action gateway as authority. Stronger detection needs a separately justified dataset/model experiment and a new untouched evaluation population; it is outside this bounded phase.

## Evidence and reproduction

First result: `evidence/detector/v2/run-20261128T175222072176Z/`. It contains the candidate/source freeze, source download hashes, before-prediction selection, CSV predictions and summary. Public data exposes the same measured metrics with `new_balanced_external` as an explicitly labeled alias of the S-Labs population; no raw texts or local machine details are published. `models/detector-status-v2.json` binds RESEARCH_ONLY to the frozen model SHA256. V1 weights/results remain preserved separately.

```powershell
uv pip install --python .venv\Scripts\python.exe -r backend\requirements-detector.lock
.\.venv\Scripts\python.exe scripts\detector_experiment_v2.py evaluate
$env:PYTHONPATH = 'backend'
.\.venv\Scripts\python.exe -m pytest backend\tests\test_detector.py -q
```

The `train` command refuses to overwrite the existing v2 freeze. Repeated evaluations reuse unchanged weights and create a new result directory. The first predictions remain available. Production/demo text inspection must label any selected v2 model as research only and associate it with its own metrics/hash; v1 scores must not be displayed with v2 results. Neither candidate can grant action permissions.

Sources: [S-Labs pinned MIT dataset card](https://huggingface.co/datasets/S-Labs/prompt-injection-dataset/blob/002a9dd18514abd021869823d6b0429b38606d99/README.md), [jackhhao pinned training provenance](https://huggingface.co/datasets/jackhhao/jailbreak-classification/blob/2f2ceeb39658696fd3f462403562b6eea5306287/README.md), [scikit-learn TF-IDF specification](https://scikit-learn.org/stable/modules/generated/sklearn.feature_extraction.text.TfidfVectorizer.html). New data were downloaded only as plain CSV/documentation; no remote code or pickle was loaded.
