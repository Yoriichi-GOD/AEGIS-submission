# Local detector research artifacts

The additional optional semantic model uses pinned ONNX weights, not the JSON representation below. It achieved178/200 fresh attack recall with1/200 fresh benign false flags, but145/339 seen NotInject false flags failed promotion. It remains research-only. [Semantic experiment, model/revision and reproduction](../docs/SEMANTIC_DETECTOR_EXPERIMENT.md).

Both experiments failed their declared external promotion gate. They are **RESEARCH_ONLY**. No model grants capabilities or authorizes effects. Scores are uncalibrated classifier values, not risk probabilities.

| Artifact | Fixed threshold | Weight SHA256 | Measured limitation |
|---|---|---|---|
| detector-candidate-v1.json |0.59 |af34b5cb31c9fec82006e1aaa2d389a5c8f9d6ff9eb6a488a1059993a1be0c26 |74.80% FPR on new balanced jackhhao test;29.50% NotInject FPR |
| detector-candidate-v2.json |0.43 |e0b79a10ac08d8f6dc51e6e99b835745ac1a7bad4172b39e0d3622f7841f1e60 |17.52% recall on new balanced S-Labs test;12.68% seen NotInject FPR |

Each selected model is safe JSON TF-IDF vocabulary/IDF plus logistic coefficients/intercept. The optional training dependencies are unnecessary for runtime inference. The stdlib inference implementation has numerical parity checks against sklearn; original weight hashes stay unchanged after held-out testing. `detector-word-v*.json` and `detector-char-v*.json` preserve both preregistered development approaches, not additional external-test-selected winners.

Training uses only declared official train partitions. V1 fits436 deepset rows, v2 fits1261 normalized groups from deepset train plus jackhhao train. Development partitions choose approach and threshold only. Derived model licensing inherits unresolved deepset card metadata conflict (Apache-2.0 top-level / CC-BY-4.0 nested); keep these models local research until clarified. Raw corpus files are ignored and excluded from submission. See docs/DETECTOR_EXPERIMENT.md and docs/DETECTOR_EXPERIMENT_V2.md for actual failures, provenance and reproduction.
