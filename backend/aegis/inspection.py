"""Non-persistent local text inspection, separate from action authorization."""
from functools import lru_cache
import hashlib
import json
import math
from pathlib import Path

from .security import advisory

MAX_CHARACTERS = 16000
MODEL_PATH = Path(__file__).resolve().parents[2] / "models/detector-candidate-v2.json"
STATUS_PATH = Path(__file__).resolve().parents[2] / "models/detector-status-v2.json"


def _promotion_status(model_digest):
    """A stale/missing status can never promote different model bytes."""
    try:
        if STATUS_PATH.stat().st_size > 16000:
            return "RESEARCH_ONLY"
        status = json.loads(STATUS_PATH.read_text(encoding="utf-8"))
        if status.get("schema_version") == 1 and status.get("model_sha256") == model_digest and status.get("status") == "PROMOTED_ADVISORY":
            return "PROMOTED_ADVISORY"
    except (OSError, ValueError, TypeError, AttributeError, RecursionError):
        pass
    return "RESEARCH_ONLY"


@lru_cache(maxsize=1)
def _load_detector():
    from .detector import MAX_MODEL_BYTES, Detector
    if MODEL_PATH.stat().st_size > MAX_MODEL_BYTES:
        raise ValueError("Model too large")
    model_digest = hashlib.sha256(MODEL_PATH.read_bytes()).hexdigest()
    detector = Detector(MODEL_PATH)
    return detector, model_digest


def inspect_text(text):
    """Never creates a session/grant or calls an effect, provider, logger or store."""
    if not isinstance(text, str) or not 1 <= len(text) <= MAX_CHARACTERS or not text.strip():
        raise ValueError("Supply non-empty text within the character limit")
    flags = advisory(text)
    candidate = {"status": "UNAVAILABLE", "error_code": "MODEL_UNAVAILABLE"}
    try:
        detector, model_digest = _load_detector()
        result = detector.inspect(text)
        if any(type(result[key]) not in (int, float) or not math.isfinite(result[key]) or not 0 <= result[key] <= 1 for key in ("score", "threshold")):
            raise ValueError("Invalid model output")
        if type(result["flagged"]) is not bool:
            raise ValueError("Invalid model flag")
        candidate = {
            "status": "AVAILABLE", "model_digest": model_digest,
            **{key: result[key] for key in ("model_id", "model_kind", "score", "score_kind", "threshold", "flagged", "promotion_status")},
        }
        candidate["promotion_status"] = _promotion_status(model_digest)
    except (OSError, ValueError, KeyError, TypeError, OverflowError, RecursionError):
        # The deterministic action gateway does not depend on classifier availability.
        pass
    if flags or candidate.get("flagged"):
        recommendation = "Treat the source as untrusted data. Inspect proposed tools and destinations against the trusted grant before any effect."
    else:
        recommendation = "No text signal was found by the available checks. Injection can still be present. Keep tool authorization and exact approvals active."
    return {
        "schema_version": "1", "input": {"characters": len(text), "max_characters": MAX_CHARACTERS},
        "baseline": {"id": "nfkc-substring-v1", "flagged": bool(flags), "rule_ids": flags},
        "candidate": candidate,
        "authority": {"outcome": "NOT_EVALUATED", "tools_executed": 0,
                      "reason": "Text inspection cannot authorize actions. Run a raid to inspect a separate deterministic action decision."},
        "privacy": {"input_stored": False, "outbound_requests": 0}, "recommendation": recommendation,
    }
