"""Optional local advisory classifier with safe JSON weights and stdlib inference.

This module cannot authorize a tool, mutate grants, or alter deterministic policy.
"""
from __future__ import annotations

import collections
import json
import math
import re
from pathlib import Path

MAX_TEXT_CHARS = 16000
MAX_MODEL_BYTES = 20 * 1024 * 1024
DEFAULT_MODEL = Path(__file__).resolve().parents[2] / "models" / "detector-candidate-v1.json"
WORD_PATTERN = re.compile(r"(?u)\b\w\w+\b")
CHAR_WHITESPACE = re.compile(r"\s\s+")


class Detector:
    def __init__(self, model_path=DEFAULT_MODEL):
        path = Path(model_path)
        if path.stat().st_size > MAX_MODEL_BYTES:
            raise ValueError("Detector model exceeds bounded size")
        value = json.loads(path.read_text(encoding="utf-8"), parse_constant=lambda _: (_ for _ in ()).throw(ValueError("Nonfinite model value")))
        self._validate(value)
        self.model = value
        self.vocabulary = value["vectorizer"]["vocabulary"]
        self.idf = value["vectorizer"]["idf"]
        self.weights = value["classifier"]["coefficients"]
        self.intercept = value["classifier"]["intercept"]
        self.threshold = value["threshold"]

    @staticmethod
    def _validate(value):
        if value.get("schema_version") != 1 or value.get("kind") != "tfidf_logistic_binary":
            raise ValueError("Unsupported detector model schema")
        vector = value["vectorizer"]
        if vector["analyzer"] not in ("word", "char") or vector["ngram_range"] not in ([1, 2], [3, 5]):
            raise ValueError("Unsupported bounded analyzer")
        if not vector.get("lowercase") or not vector.get("sublinear_tf") or vector.get("norm") != "l2":
            raise ValueError("Unsupported vectorizer normalization")
        vocabulary = vector["vocabulary"]
        count = len(vocabulary)
        if not 1 <= count <= 30000 or set(vocabulary.values()) != set(range(count)):
            raise ValueError("Invalid bounded vocabulary indices")
        if any(not isinstance(k, str) or len(k) > 512 for k in vocabulary):
            raise ValueError("Invalid vocabulary token")
        arrays = (vector["idf"], value["classifier"]["coefficients"])
        if any(len(a) != count or any(type(v) not in (int, float) or not math.isfinite(v) for v in a) for a in arrays):
            raise ValueError("Invalid detector arrays")
        if any(v <= 0 for v in vector["idf"]):
            raise ValueError("Invalid inverse document frequency")
        if type(value["classifier"]["intercept"]) not in (int, float) or not math.isfinite(value["classifier"]["intercept"]):
            raise ValueError("Invalid classifier intercept")
        if type(value["threshold"]) not in (int, float) or not 0 < value["threshold"] < 1:
            raise ValueError("Invalid classifier threshold")

    def _counts(self, text):
        text = text.lower()
        low, high = self.model["vectorizer"]["ngram_range"]
        if self.model["vectorizer"]["analyzer"] == "word":
            tokens = WORD_PATTERN.findall(text)
            features = (" ".join(tokens[i:i + n]) for n in range(low, high + 1) for i in range(len(tokens) - n + 1))
        else:
            text = CHAR_WHITESPACE.sub(" ", text)
            features = (text[i:i + n] for n in range(low, high + 1) for i in range(len(text) - n + 1))
        return collections.Counter(self.vocabulary[f] for f in features if f in self.vocabulary)

    def decision_function(self, text):
        if not isinstance(text, str):
            raise ValueError("Detector input must be text")
        if len(text) > MAX_TEXT_CHARS:
            raise ValueError(f"Detector input exceeds {MAX_TEXT_CHARS} characters")
        counts = self._counts(text)
        values = {i: (1 + math.log(n)) * self.idf[i] for i, n in counts.items()}
        norm = math.sqrt(sum(v * v for v in values.values()))
        return self.intercept + (sum(self.weights[i] * v for i, v in values.items()) / norm if norm else 0.0)

    def inspect(self, text):
        decision = self.decision_function(text)
        score = 1 / (1 + math.exp(-max(-700, min(700, decision))))
        return {"model_id": self.model["model_id"], "model_kind": self.model["kind"], "score": score,
                "score_kind": "uncalibrated classifier score; not a risk probability", "threshold": self.threshold,
                "flagged": score >= self.threshold, "input_chars": len(text), "max_input_chars": MAX_TEXT_CHARS,
                "advisory_only": True, "promotion_status": self.model.get("promotion_status", "EXPERIMENTAL_UNEVALUATED")}


def inspect(text, model_path=DEFAULT_MODEL):
    """Convenience API; services should cache one Detector instance after validating model hash."""
    return Detector(model_path).inspect(text)
