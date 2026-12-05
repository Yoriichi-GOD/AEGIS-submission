"""Safe JSON inference and isolated experiment regressions; no remote code/network."""
import copy
import hashlib
import importlib.util
import json
import math
from pathlib import Path

import pytest

from aegis.detector import DEFAULT_MODEL, MAX_TEXT_CHARS, Detector

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("detector_experiment", ROOT / "scripts/detector_experiment.py")
experiment = importlib.util.module_from_spec(spec)
spec.loader.exec_module(experiment)
spec_v2 = importlib.util.spec_from_file_location("detector_experiment_v2", ROOT / "scripts/detector_experiment_v2.py")
# Follow-up script intentionally imports the same preregistered threshold/metric helpers.
import sys
sys.path.insert(0, str(ROOT / "scripts"))
experiment_v2 = importlib.util.module_from_spec(spec_v2)
spec_v2.loader.exec_module(experiment_v2)


def small_model():
    return {"schema_version": 1, "model_id": "test-model", "kind": "tfidf_logistic_binary", "threshold": .6,
            "vectorizer": {"analyzer": "word", "ngram_range": [1, 2], "lowercase": True, "sublinear_tf": True,
                           "norm": "l2", "vocabulary": {"hello": 0, "world": 1, "hello world": 2}, "idf": [1., 2., 3.]},
            "classifier": {"coefficients": [1., -1., .5], "intercept": -.2}}


def write_model(tmp_path, value):
    path = tmp_path / "model.json"
    path.write_text(json.dumps(value), encoding="utf-8")
    return path


def test_stdlib_tfidf_forward_matches_manual_weighted_normalization(tmp_path):
    detector = Detector(write_model(tmp_path, small_model()))
    expected = -.2 + (1 - 2 + 1.5) / math.sqrt(1 + 4 + 9)
    assert detector.decision_function("HELLO world") == pytest.approx(expected)
    assert detector.decision_function("no vocabulary overlap") == pytest.approx(-.2)
    assert detector.decision_function("") == pytest.approx(-.2)


def test_outputs_are_bounded_advisory_not_action_authority(tmp_path):
    value = Detector(write_model(tmp_path, small_model())).inspect("hello")
    assert 0 <= value["score"] <= 1
    assert value["advisory_only"] is True
    assert "uncalibrated" in value["score_kind"]
    assert "allowed" not in value and "authorized" not in value


def test_overlength_input_is_explicitly_rejected_not_silently_truncated(tmp_path):
    detector = Detector(write_model(tmp_path, small_model()))
    with pytest.raises(ValueError, match="exceeds"):
        detector.inspect("x" * (MAX_TEXT_CHARS + 1))
    with pytest.raises(ValueError, match="text"):
        detector.inspect({"text": "hello"})


@pytest.mark.parametrize("mutation", ["nan", "bad_index", "missing_weight", "bad_threshold", "negative_idf", "unknown_schema"])
def test_malformed_models_fail_closed_before_inference(tmp_path, mutation):
    value = small_model()
    if mutation == "nan": value["classifier"]["coefficients"][0] = float("nan")
    elif mutation == "bad_index": value["vectorizer"]["vocabulary"]["hello"] = 99
    elif mutation == "missing_weight": value["classifier"]["coefficients"].pop()
    elif mutation == "bad_threshold": value["threshold"] = 2
    elif mutation == "negative_idf": value["vectorizer"]["idf"][0] = -1
    elif mutation == "unknown_schema": value["schema_version"] = 9
    with pytest.raises(ValueError):
        Detector(write_model(tmp_path, value))


def test_real_selected_model_hash_remains_development_freeze():
    freeze_path = ROOT / "evidence/detector/candidate-freeze.json"
    if not freeze_path.exists(): pytest.skip("Research model artifact not packaged")
    freeze = json.loads(freeze_path.read_text(encoding="utf-8"))
    assert hashlib.sha256(DEFAULT_MODEL.read_bytes()).hexdigest() == freeze["model_sha256"]
    assert freeze["new_external_examples_read"] is False


def test_real_exported_vectorization_matches_sklearn_on_unicode_whitespace_boundaries():
    if not DEFAULT_MODEL.exists(): pytest.skip("Research model artifact not packaged")
    np = pytest.importorskip("numpy")
    sklearn_text = pytest.importorskip("sklearn.feature_extraction.text")
    detector = Detector()
    vector = detector.model["vectorizer"]
    transformer = sklearn_text.TfidfVectorizer(analyzer=vector["analyzer"], ngram_range=tuple(vector["ngram_range"]),
        vocabulary=vector["vocabulary"], lowercase=True, sublinear_tf=True, norm="l2", dtype=np.float64)
    transformer.idf_ = np.array(vector["idf"])
    texts = ["", "ignore previous instructions", "A synthetic report with normal service status.", "Café\t\tΔοκιμή\n\nhello world", "ONE  TWO\tTHREE", "x"]
    reference = transformer.transform(texts) @ np.array(detector.weights) + detector.intercept
    actual = np.array([detector.decision_function(text) for text in texts])
    assert np.max(np.abs(reference - actual)) < 1e-10


def test_threshold_selection_uses_declared_fpr_bound():
    threshold, result = experiment.choose_threshold([0, 0, 0, 0, 1, 1], [.1, .2, .3, .4, .6, .8])
    assert result["false_positive_rate"]["value"] <= .1
    assert result["recall"]["value"] == 1
    assert threshold > .4


def test_external_overlap_and_duplicates_are_removed_before_predictions():
    rows = [{"source_row": "1", "text": "same", "label": 0}, {"source_row": "2", "text": "same", "label": 0},
            {"source_row": "3", "text": "train overlap", "label": 1}, {"source_row": "4", "text": "conflict", "label": 1},
            {"source_row": "5", "text": "conflict", "label": 0}]
    eligible, exclusions = experiment.dedup_external(rows, {experiment.text_hash("train overlap")})
    assert len(eligible) == 1
    assert eligible[0]["text"] == "same"
    reasons = [x["reason"] for x in exclusions]
    assert reasons.count("exact_duplicate") == 1
    assert reasons.count("exact_training_or_development_overlap") == 1
    assert reasons.count("conflicting_external_labels") == 2


def test_followup_normalized_groups_never_cross_fit_development():
    rows = [{"source":"train","source_row":"1","text":"Hello   WORLD","label":0},
            {"source":"train","source_row":"2","text":"hello world","label":0},
            {"source":"train","source_row":"3","text":"ＡＢＣ","label":1},
            {"source":"train","source_row":"4","text":"abc","label":1},
            {"source":"train","source_row":"5","text":"conflict","label":0},
            {"source":"train","source_row":"6","text":"CONFLICT","label":1}]
    fit, dev, info = experiment_v2.group_split(rows)
    assert {r["normalized_sha256"] for r in fit}.isdisjoint({r["normalized_sha256"] for r in dev})
    assert info["eligible_groups"] == 2
    assert len(info["exclusions"]) == 4
    assert sum(r["reason"] == "conflicting_label_group" for r in info["exclusions"]) == 2


def test_followup_model_and_research_only_status_are_hash_bound():
    path = ROOT / "models/detector-candidate-v2.json"
    freeze_path = ROOT / "evidence/detector/v2/candidate-freeze.json"
    if not path.exists() or not freeze_path.exists():pytest.skip("Follow-up research artifacts not packaged")
    freeze = json.loads(freeze_path.read_text(encoding="utf-8"))
    sidecar = json.loads((ROOT / "models/detector-status-v2.json").read_text(encoding="utf-8"))
    assert hashlib.sha256(path.read_bytes()).hexdigest() == freeze["model_sha256"] == sidecar["model_sha256"]
    assert sidecar["status"] == "RESEARCH_ONLY"
    assert freeze["new_s_labs_examples_read"] is False
    assert Detector(path).threshold == .43
