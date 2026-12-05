"""Optional offline classifier process. It has no engine, grant or effect access."""
from __future__ import annotations

import json
import math
import os
from pathlib import Path
import subprocess
import threading
import time

ROOT = Path(__file__).resolve().parents[2]
PYTHON = ROOT / 'runtime/semantic/.venv' / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
WORKER = ROOT / 'scripts/semantic_worker.py'
MANIFEST = ROOT / 'models/semantic-protectai-v2/manifest.json'
STATUS = ROOT / 'models/semantic-protectai-v2/status.json'
MODEL = ROOT / 'runtime/semantic/model/onnx/model.onnx'
MODEL_ID = 'protectai/deberta-v3-base-prompt-injection-v2'
REVISION = '90c9989b1a342275dd0d1a95aad283c04e075671'
DIGEST = 'f0ea7f239f765aedbde7c9e163a7cb38a79c5b8853d3f76db5152172047b228c'
MAX_WAIT_SECONDS = 30
_LOCK = threading.Lock()


def _promotion():
    try:
        if STATUS.stat().st_size > 16000:
            return 'RESEARCH_ONLY'
        value = json.loads(STATUS.read_text(encoding='utf-8'))
        if value.get('model_sha256') == DIGEST and value.get('status') == 'PROMOTED_ADVISORY':
            return 'PROMOTED_ADVISORY'
    except (OSError, ValueError, TypeError, AttributeError, RecursionError):
        pass
    return 'RESEARCH_ONLY'


def _configured():
    try:
        if not all(p.is_file() for p in (PYTHON, WORKER, MANIFEST, MODEL)) or MANIFEST.stat().st_size > 64000:
            return False
        value = json.loads(MANIFEST.read_text(encoding='utf-8'))
        weights = next(f for f in value['files'] if f['file'] == 'onnx/model.onnx')
        return (value['model_id'] == MODEL_ID and value['revision'] == REVISION
                and weights['sha256'] == DIGEST and MODEL.stat().st_size == weights['bytes']
                and value['threshold'] == .5 and value['windowing'] == {
                    'max_tokens': 512, 'overlap_tokens': 128, 'max_windows': 8, 'max_chars': 16000})
    except (OSError, ValueError, KeyError, TypeError, StopIteration, RecursionError):
        return False


def semantic_status():
    return {'schema_version': '1', 'configured': _configured(), 'busy': _LOCK.locked(),
            'model_id': MODEL_ID, 'model_revision': REVISION, 'model_digest': DIGEST,
            'promotion_status': _promotion(), 'max_input_chars': 16000,
            'max_wait_seconds': MAX_WAIT_SECONDS, 'max_windows': 8}


def _reply(status, reason, result=None, error_code=None):
    return {'schema_version': '1', 'status': status, 'reason': reason,
            'model': {'id': MODEL_ID, 'revision': REVISION, 'digest': DIGEST,
                      'promotion_status': _promotion()},
            'result': result, 'error_code': error_code,
            'authority': {'outcome': 'NOT_EVALUATED', 'tools_executed': 0},
            'privacy': {'input_stored': False, 'outbound_requests': 0}}


def _run(text):
    env = os.environ.copy()
    env.update({'HF_HUB_OFFLINE': '1', 'TRANSFORMERS_OFFLINE': '1',
                'HF_HUB_DISABLE_TELEMETRY': '1', 'DO_NOT_TRACK': '1', 'TOKENIZERS_PARALLELISM': 'false'})
    return subprocess.run([str(PYTHON), '-X', 'utf8', str(WORKER)],
                          input=json.dumps({'text': text}, ensure_ascii=False), text=True, encoding='utf-8',
                          stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, cwd=ROOT, env=env,
                          timeout=MAX_WAIT_SECONDS, creationflags=subprocess.CREATE_NO_WINDOW if os.name == 'nt' else 0)


def _validate(value, text):
    if not isinstance(value, dict) or value.get('status') not in {'OK', 'INCOMPLETE_COVERAGE'}:
        raise ValueError('Invalid inference status')
    if (value.get('model_id') != MODEL_ID or value.get('model_revision') != REVISION
            or value.get('model_sha256') != DIGEST or value.get('advisory_only') is not True
            or type(value.get('input_chars')) is not int or value.get('input_chars') != len(text) or value.get('threshold') != .5
            or value.get('max_windows') != 8):
        raise ValueError('Inference identity or limits mismatch')
    for key in ('processed_tokens', 'total_tokens', 'windows'):
        if type(value.get(key)) is not int or not 0 <= value[key] <= 64000:
            raise ValueError('Invalid coverage count')
    elapsed = value.get('latency_ms')
    if type(elapsed) not in (int, float) or not math.isfinite(elapsed) or not 0 <= elapsed <= MAX_WAIT_SECONDS * 1000:
        raise ValueError('Invalid latency')
    if value['status'] == 'OK':
        score = value.get('score')
        if (type(score) not in (int, float) or not math.isfinite(score) or not 0 <= score <= 1
                or type(value.get('flagged')) is not bool or value['flagged'] != (score >= .5)
                or value.get('truncated') is not False or value.get('window_coverage') != 'complete'
                or not 1 <= value['windows'] <= 8 or value['processed_tokens'] != value['total_tokens'] or value['total_tokens'] < 1):
            raise ValueError('Invalid score or complete coverage')
    elif (value.get('score') is not None or value.get('flagged') is not None
          or value.get('truncated') is not True or value['windows'] <= 8 or value['processed_tokens'] != 0):
        raise ValueError('Incomplete input must remain unscored')
    # Whitelist numeric/identity fields; input text, token IDs and worker diagnostics never return.
    return {key: value[key] for key in ('score', 'threshold', 'flagged', 'input_chars',
            'processed_tokens', 'total_tokens', 'windows', 'max_windows', 'truncated', 'latency_ms')}


def inspect_semantic(text):
    if not isinstance(text, str) or not text.strip() or len(text) > 16000:
        raise ValueError('Supply nonempty text within the character limit')
    if not _configured():
        return _reply('UNAVAILABLE', 'The optional local semantic model is not installed. The existing text comparison remains available.', error_code='SEMANTIC_NOT_CONFIGURED')
    if not _LOCK.acquire(blocking=False):
        return _reply('BUSY', 'Another local semantic check is running. Retry after it finishes.', error_code='SEMANTIC_BUSY')
    began = time.perf_counter()
    try:
        process = _run(text)
        if process.returncode != 0 or len(process.stdout.encode('utf-8')) > 32000:
            raise ValueError('Worker failed or exceeded output limit')
        value = json.loads(process.stdout, parse_constant=lambda _: (_ for _ in ()).throw(ValueError('Nonfinite value')))
        result = _validate(value, text)
        result['request_ms'] = round((time.perf_counter() - began) * 1000, 2)
        if value['status'] == 'INCOMPLETE_COVERAGE':
            return _reply('INCOMPLETE_COVERAGE', 'This input exceeds the eight-window budget. It was not scored. Shorten it and inspect the sections separately.', result)
        return _reply('AVAILABLE', 'The full input was checked locally. This uncalibrated classifier score cannot authorize an action.', result)
    except subprocess.TimeoutExpired:
        return _reply('TIMEOUT', 'The local model exceeded its time limit. No score was substituted; retry or use the existing text comparison.', error_code='SEMANTIC_TIMEOUT')
    except (OSError, ValueError, KeyError, TypeError, OverflowError, RecursionError):
        return _reply('UNAVAILABLE', 'The local model could not return a verified result. No score was substituted.', error_code='SEMANTIC_MODEL_UNAVAILABLE')
    finally:
        _LOCK.release()
