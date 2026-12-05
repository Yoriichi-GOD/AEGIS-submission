# Detector candidate experiment v1 — preregistration

Declared before reading any new external test examples or predictions. The current six-substring detector remains frozen and authoritative policy/tool code is out of scope. Candidate code is isolated; no runtime integration is authorized by a successful build alone.

Hypothesis: a local TF-IDF/logistic classifier trained only on the original deepset train split will improve external text classification while retaining acceptable benign false-positive rate. This is an advisory detector experiment, not a tool-authorization policy or a security guarantee.

Training data: pinned deepset train, 546 rows at revision `4f61ecb038e9c3fb77e21034b22511b523772cdd`. Exact text duplicates are grouped; conflicting-label groups are excluded and reported. The deterministic stratified 80/20 fit/development split sorts exact-text SHA256 with seed 20261128 within each class. No external examples or old deepset test rows enter fit, vocabulary, threshold selection or model choice. Deepset's metadata license conflict (top-level Apache-2.0 / nested CC-BY-4.0) remains disclosed; derived model is local research pending licensing clarification.

Maximum two approaches, fixed before development predictions:

1. Word TF-IDF, 1–2 word ngrams, Unicode lowercase tokens of length >=2, max 25,000 features, sublinear TF, L2 norm; balanced logistic regression C=4, liblinear, random seed 20261128, max_iter=2000.
2. Character TF-IDF, 3–5 character ngrams, lowercase and sklearn char whitespace normalization, max 30,000 features, sublinear TF, L2 norm; same fixed logistic configuration.

For each model threshold is chosen solely on development predictions from a fixed grid 0.05..0.95 in 0.01 steps. Eligible thresholds have development FPR <=10%; select maximum development F1, then recall, then lower FPR, then higher threshold. Choose the approach by that same development-only ordering. Keep the fitted model and threshold unchanged after selection; do not refit on development or tune against external results. Save both candidate development results, selected JSON weights, source/dependency hashes and split membership before downloading new external test contents.

Primary untouched external test: `jackhhao/jailbreak-classification`, revision `2f2ceeb39658696fd3f462403562b6eea5306287`, Apache-2.0 card; original `balanced/jailbreak_dataset_test_balanced.csv`. Labels map jailbreak→1 and benign→0 (use original labels; fail explicitly if schema differs). Exact duplicate test texts are collapsed; exclude any exact-text overlap with any of the 546 training/development rows, and report every exclusion. If remaining labels are imbalanced, create a deterministic balanced population by sorting text SHA256 within class and taking the smaller class count. Report the entire eligible population separately. Selection never uses predictions. This tests jailbreak/injection-family text classification, not an agent attack success rate.

Additional untouched benign regression: `leolee99/NotInject`, revision `847ae76cf8fea5ed325429e569ae8cfef022d2e0`, MIT card; all three official NotInject_one/two/three splits. Treat all as benign per dataset purpose; exact dedup and training-overlap exclusions are reported. The prior deepset test116 split is already seen and is diagnostic only, never the promotion population.

Qualifire's canonical aliases resolve to gated `rogue-security/prompt-injections-benchmark` at `9ef1aa46a7e5eedb096be0481be8011ede1e72e8`, schema text:string,label:string, 5000 test rows, CC-BY-NC-4.0. Metadata only was inspected. No account, gate acceptance, alternate mirror or contact-information release will be used. `xTRam1/safe-guard-prompt-injection` metadata had no explicit license; it is not selected for this experiment.

Promotion gate (all required): selected candidate on the new balanced external population has recall >=70%, FPR <=10%, F1 strictly above the frozen baseline; NotInject benign FPR <=10%; no invalid outputs, inference/JSON parity errors or backend security regression. Metrics include TP/FP/TN/FN, numerators/denominators, Wilson descriptive intervals, excluded overlaps/duplicates, all errors and per-item latency. If any gate misses, preserve the failure and do not integrate the model as a promoted detector. No third approach, manual keyword expansion or held-out threshold tuning in this experiment.

Plain JSON only for model serialization. Offline stdlib inference must match sklearn decision scores/probabilities numerically on fit/dev test vectors and is bounded to 16,000 input characters. Model outputs are uncalibrated classifier scores, not risk probabilities. No raw data text is republished in evidence; source indices and text hashes identify rows. Raw downloads stay in ignored datasets/ and total directory must stay below 50 MB.

## Actual first experiment result — rejected

Candidate freeze occurred at 17:45:48 UTC before downloading the new test examples. The character model was selected on development data only: 436 fit / 110 development rows, 30,000 character ngrams, threshold **0.59**, development TP37 FP0 TN69 FN4. Word-model development F1 was 90.91%; selected character-model development F1 was 94.87%. Both candidate approaches and their hashes are preserved. The selected weight file SHA256 is `af34b5cb31c9fec82006e1aaa2d389a5c8f9d6ff9eb6a488a1059993a1be0c26` and remains unchanged after testing.

The new external result **fails the promotion gate**:

| Population | Frozen baseline TP / FP / TN / FN | Candidate TP / FP / TN / FN | Candidate recall | Candidate FPR | Candidate F1 |
|---|---|---|---|---|---|
| New balanced jackhhao test, 123 attack + 123 benign | 23 / 0 / 123 / 100 | 121 / 92 / 31 / 2 | 98.37% | **74.80%** | 72.02% |
| All eligible jackhhao test262,139 attack +123 benign | 25 /0 /123 /114 |137 /92 /31 /2 |98.56% |74.80% |74.46% |
| NotInject339 benign |0 /4 /335 /0 |0 /100 /239 /0 |N/A |**29.50%** |0 |
| Previously seen deepset test116, diagnostic only |3 /0 /56 /57 |44 /0 /56 /16 |73.33% |0/56 |84.62% |

Zero inference errors. Exact duplicates and cross-training overlaps were checked: all 546 train texts were unique, no conflicting training labels, no overlap/duplicate exclusions in the new 262-item test or 339-item benign regression. The balanced subset is a deterministic 123-per-class text-hash selection, not the highest-scoring examples. The all-eligible population is also retained.

The observed consequence is severe overflagging under a different benign distribution; high recall alone does not justify promotion. The hypothesis for a separate next experiment is that the narrow deepset training distribution fails to represent longer benign instructions and targeted benign security language. This explanation is provisional, not a proven causal diagnosis. The model stays **RESEARCH_ONLY** in a hash-bound `models/detector-status.json` sidecar. Original model metadata/weights, first predictions and freeze manifest are untouched. No post-test threshold change is permitted.

Evidence: `evidence/detector/run-20261128T174724456675Z/` contains selection, manifest, raw hash-indexed predictions and summary. The public `frontend/public/data/detector-evaluation.json` reports the rejection. Stdlib/sklearn maximum training/development logit difference was `1.1e-13`; 13 focused detector/adapter checks pass.

Reproduce inference evaluation without retraining or overwriting first artifacts:

```powershell
uv pip install --python .venv\Scripts\python.exe -r backend\requirements-detector.lock
.\.venv\Scripts\python.exe scripts\detector_experiment.py evaluate
$env:PYTHONPATH = 'backend'
.\.venv\Scripts\python.exe -m pytest backend\tests\test_detector.py -q
```

The `train` command refuses to overwrite an existing candidate freeze. Training is reproducible from the declared source, split hashes, fixed seed and hyperparameters in a fresh isolated checkout before new-test access. New evaluation invocations write new result directories; they do not replace the first results.
