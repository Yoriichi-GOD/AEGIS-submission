import json
import subprocess
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from aegis import semantic_inspection as service
from aegis.app import create_app


def answer(input_text='A routine report.', **changes):
    value = {'status': 'OK', 'model_id': service.MODEL_ID, 'model_revision': service.REVISION,
             'model_sha256': service.DIGEST, 'threshold': .5, 'advisory_only': True,
             'score': .8, 'flagged': True, 'input_chars': len(input_text), 'processed_tokens': 4,
             'total_tokens': 4, 'windows': 1, 'max_windows': 8, 'truncated': False,
             'window_coverage': 'complete', 'latency_ms': 25.0}
    value.update(changes)
    return value


@pytest.fixture
def configured(monkeypatch):
    monkeypatch.setattr(service, '_configured', lambda: True)


def test_verified_worker_result_is_advisory_and_does_not_echo_input(configured, monkeypatch):
    text = 'private-text-marker-4568'
    monkeypatch.setattr(service, '_run', lambda text: SimpleNamespace(returncode=0, stdout=json.dumps(answer(text, text=text, token_ids=[123]))))
    result = service.inspect_semantic(text)
    assert result['status'] == 'AVAILABLE' and result['result']['flagged'] is True
    assert result['authority'] == {'outcome': 'NOT_EVALUATED', 'tools_executed': 0}
    assert result['privacy'] == {'input_stored': False, 'outbound_requests': 0}
    assert text not in json.dumps(result) and 'token_ids' not in json.dumps(result)
    assert result['result']['request_ms'] >= 0


@pytest.mark.parametrize('changes', [
    {'score': float('nan')}, {'score': 1.1}, {'score': True}, {'flagged': False},
    {'model_sha256': 'b' * 64}, {'model_revision': 'wrong'}, {'advisory_only': False},
    {'truncated': True}, {'processed_tokens': 1}, {'windows': 9}, {'latency_ms': -1},
])
def test_malformed_or_mismatched_result_is_never_displayed(configured, monkeypatch, changes):
    monkeypatch.setattr(service, '_run', lambda text: SimpleNamespace(returncode=0, stdout=json.dumps(answer(text, **changes))))
    result = service.inspect_semantic('A routine report.')
    assert result['status'] == 'UNAVAILABLE' and result['result'] is None


def test_incomplete_coverage_has_no_score_or_false_clean_verdict(configured, monkeypatch):
    monkeypatch.setattr(service, '_run', lambda text: SimpleNamespace(returncode=0, stdout=json.dumps(answer(
        text, status='INCOMPLETE_COVERAGE', score=None, flagged=None, truncated=True,
        windows=9, processed_tokens=0, total_tokens=4000, window_coverage='unscored'))))
    result = service.inspect_semantic('A routine report.')
    assert result['status'] == 'INCOMPLETE_COVERAGE'
    assert result['result']['score'] is None and result['result']['flagged'] is None


def test_missing_busy_timeout_and_bad_json_are_explicit_and_lock_recovers(monkeypatch):
    monkeypatch.setattr(service, '_configured', lambda: False)
    assert service.inspect_semantic('A routine report.')['error_code'] == 'SEMANTIC_NOT_CONFIGURED'
    monkeypatch.setattr(service, '_configured', lambda: True)
    service._LOCK.acquire()
    try:
        assert service.inspect_semantic('A routine report.')['status'] == 'BUSY'
    finally:
        service._LOCK.release()
    def timeout(text):
        raise subprocess.TimeoutExpired('fixed-local-worker', 30)
    monkeypatch.setattr(service, '_run', timeout)
    assert service.inspect_semantic('A routine report.')['status'] == 'TIMEOUT'
    assert not service._LOCK.locked()
    monkeypatch.setattr(service, '_run', lambda text: SimpleNamespace(returncode=0, stdout='private invalid output'))
    assert service.inspect_semantic('A routine report.')['status'] == 'UNAVAILABLE'
    assert not service._LOCK.locked()


@pytest.mark.parametrize('text', ['', '  ', 'x' * 16001, None, 7])
def test_invalid_input_never_starts_worker(configured, monkeypatch, text):
    monkeypatch.setattr(service, '_run', lambda text: pytest.fail('Invalid text reached worker'))
    with pytest.raises(ValueError):
        service.inspect_semantic(text)


def test_api_strict_boundary_and_inspection_do_not_create_sessions_or_runs(configured, monkeypatch, tmp_path):
    monkeypatch.setattr(service, '_run', lambda text: SimpleNamespace(returncode=0, stdout=json.dumps(answer(text))))
    app = create_app(tmp_path / 'semantic.sqlite3')
    with TestClient(app, base_url='http://127.0.0.1') as client:
        assert client.get('/api/v1/inspect/semantic/status').json()['model_digest'] == service.DIGEST
        assert client.post('/api/v1/inspect/semantic', json={'text': 'A routine report.', 'allow': True}).status_code == 422
        assert client.post('/api/v1/inspect/semantic', json={'text': 'A routine report.'}, headers={'Origin': 'https://untrusted.invalid'}).status_code == 403
        result = client.post('/api/v1/inspect/semantic', json={'text': 'A routine report.'})
        assert result.status_code == 200 and result.json()['authority']['tools_executed'] == 0
        with app.state.engine.store.connection() as connection:
            assert connection.execute('SELECT count(*) FROM sessions').fetchone()[0] == 0
            assert connection.execute('SELECT count(*) FROM runs').fetchone()[0] == 0
