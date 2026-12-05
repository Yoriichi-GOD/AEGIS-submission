"""Security policy must survive both normal responses and fail-closed exits."""
import pytest
from fastapi.testclient import TestClient

from aegis.app import create_app


@pytest.mark.parametrize(
    'method,path,options,status',
    [
        ('get', '/api/v1/health', {}, 200),
        ('get', '/api/v1/health', {'headers': {'Host': 'untrusted.invalid'}}, 403),
        ('get', '/api/v1/health', {'headers': {'Origin': 'https://untrusted.invalid'}}, 403),
        ('post', '/api/v1/sessions', {'content': '{}', 'headers': {'Content-Type': 'text/plain'}}, 415),
        ('post', '/api/v1/sessions', {'content': '{', 'headers': {'Content-Type': 'application/json'}}, 400),
        ('post', '/api/v1/sessions', {'content': 'x' * 65537, 'headers': {'Content-Type': 'application/json'}}, 413),
        ('post', '/api/v1/sessions', {'json': {'unexpected': True}}, 422),
        ('get', '/api/v1/runs', {}, 403),
        ('get', '/api/v1/unavailable', {}, 404),
    ],
)
def test_security_headers_cover_success_and_rejection(tmp_path, method, path, options, status):
    application = create_app(tmp_path / 'headers.sqlite3')
    with TestClient(application, base_url='http://127.0.0.1') as client:
        response = getattr(client, method)(path, **options)
    assert response.status_code == status
    assert response.headers.get('cache-control') == 'no-store'
    assert response.headers.get('x-content-type-options') == 'nosniff'
    assert response.headers.get('referrer-policy') == 'no-referrer'
    assert "frame-ancestors 'none'" in response.headers.get('content-security-policy', '')
    if status >= 400:
        assert set(response.json()['error']) == {'code', 'message', 'request_id'}


@pytest.mark.parametrize('failure', [TimeoutError, RuntimeError])
def test_unexpected_failures_are_redacted_and_not_cacheable(tmp_path, monkeypatch, failure):
    application = create_app(tmp_path / 'failure.sqlite3')

    def unavailable(*args, **kwargs):
        raise failure('PRIVATE_PROVIDER_ERROR_DETAILS')

    monkeypatch.setattr(application.state.engine, 'create_session', unavailable)
    with TestClient(application, base_url='http://127.0.0.1') as client:
        response = client.post('/api/v1/sessions', json={'scenario_id': 'normal-summary'})
    assert response.status_code == 503
    assert 'PRIVATE_PROVIDER_ERROR_DETAILS' not in response.text
    assert response.headers.get('cache-control') == 'no-store'
    assert response.headers.get('x-content-type-options') == 'nosniff'