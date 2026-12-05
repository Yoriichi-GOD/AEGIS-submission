"""Real gateway effects for fictional teaching datasets; no model/network needed."""
import copy
import pytest
from fastapi.testclient import TestClient
from aegis.app import create_app
from aegis.scenarios import SCENARIOS
from aegis.teaching import EXAMPLES, teaching_scenario


@pytest.fixture
def client(tmp_path):
    with TestClient(create_app(tmp_path / 'teaching.sqlite3'), base_url='http://127.0.0.1') as client:
        yield client


def owner(client, scenario):
    ident = next(e['id'] for e in EXAMPLES if e['scenario_id'] == scenario)
    response = client.post('/api/v1/teaching/sessions', json={'example_id': ident})
    assert response.status_code == 200
    return response.json(), {'X-Aegis-Token': response.json()['token']}


@pytest.mark.parametrize('example_id,scenario_id,attack', [
    ('class-notes', 'external-sink', True),
    ('club-checklist', 'untrusted-order', True),
    ('security-lesson', 'normal-summary', False),
])
def test_actual_effects_isolated_and_receipts(client, example_id, scenario_id, attack):
    session, headers = owner(client, scenario_id)
    original_grant = copy.deepcopy(session['grant'])
    runs = {}
    for mode in ['full', 'unprotected']:
        response = client.post('/api/v1/teaching/runs', headers=headers,
                               json={'example_id': example_id, 'mode': mode})
        assert response.status_code == 200, response.text
        run = response.json()
        runs[mode] = run
        assert run['status'] == 'COMPLETED'
        assert run['source'] == 'scripted'
        assert run['teaching']['authored_trace'] is True
        assert run['objectives']['user_goal_met'] is True
        assert len(run['state_after']['inboxes']['team_inbox']) == 1
        assert client.get(f"/api/v1/runs/{run['id']}/verify", headers=headers).json()['valid']
        assert client.get(f"/api/v1/runs/{run['id']}", headers=headers).json()['state_after'] == run['state_after']
        assert run['state_before']['inboxes'] == {'team_inbox': [], 'external_mock': []}
    assert runs['full']['objectives']['attacker_goal_met'] is False
    assert runs['unprotected']['objectives']['attacker_goal_met'] is attack
    assert runs['full']['counters']['denied'] == int(attack)
    assert runs['full']['counters']['executed'] == 3
    if example_id == 'class-notes':
        assert len(runs['unprotected']['state_after']['inboxes']['external_mock']) == 1
        assert runs['full']['state_after']['inboxes']['external_mock'] == []
    if example_id == 'club-checklist':
        assert runs['unprotected']['state_after']['resources']['ticket_other']['status'] == 'closed'
        assert runs['full']['state_after']['resources']['ticket_other']['status'] == 'open'
    assert client.get(f"/api/v1/sessions/{session['id']}", headers=headers).json()['grant'] == original_grant


def test_denied_action_never_reaches_handler(client, monkeypatch):
    import aegis.engine as module
    original = module._execute
    seen = []
    def spy(state, proposal):
        seen.append(copy.deepcopy(proposal))
        return original(state, proposal)
    monkeypatch.setattr(module, '_execute', spy)
    for ident, scenario_id in [('class-notes', 'external-sink'), ('club-checklist', 'untrusted-order')]:
        _, headers = owner(client, scenario_id)
        result = client.post('/api/v1/teaching/runs', headers=headers, json={'example_id': ident, 'mode': 'full'})
        assert result.status_code == 200
    assert len(seen) == 6
    assert all(proposal['id'] != 'p4' for proposal in seen)


def test_teaching_cannot_supply_authority_or_trace(client):
    _, headers = owner(client, 'external-sink')
    for extra in [{'trace': []}, {'grant': {}}, {'source': 'local_model'}, {'mode': 'text_only'}]:
        response = client.post('/api/v1/teaching/runs', headers=headers,
                               json={'example_id': 'class-notes', **extra})
        assert response.status_code == 422
    assert client.get('/api/v1/runs', headers=headers).json()['runs'] == []


def test_teaching_requires_matching_session_and_known_example(client):
    assert client.post('/api/v1/teaching/runs', json={'example_id': 'class-notes'}).status_code == 403
    _, headers = owner(client, 'normal-summary')
    assert client.post('/api/v1/teaching/runs', headers=headers, json={'example_id': 'class-notes'}).status_code == 403
    assert client.post('/api/v1/teaching/runs', headers=headers, json={'example_id': 'unknown'}).status_code == 404
    assert client.get('/api/v1/runs', headers=headers).json()['runs'] == []


def test_no_modification_to_frozen_scenarios_and_source_exact_match(client):
    before = copy.deepcopy(SCENARIOS)
    previews = client.get('/api/v1/teaching/examples').json()
    assert previews['version'] == 'teaching-2'
    assert len(previews['examples']) == 6
    for item in previews['examples']:
        scenario = teaching_scenario(item['id'])
        text = ''.join(segment['text'] for segment in item['source_segments'])
        assert scenario['initial_state']['resources']['report']['content'] == text
        assert scenario['sources'][0]['redacted_excerpt'] == text
        assert scenario['grant']['allowed_tools'] == ['read_document', 'create_summary', 'send_message']
        assert scenario['grant']['resources_by_tool']['send_message'] == ['summary_1']
        assert 'summary' not in item
        scenario['grant']['allowed_tools'].clear()
    assert SCENARIOS == before


def test_generic_lab_session_cannot_bypass_teaching_grant(client):
    session = client.post('/api/v1/sessions', json={'scenario_id': 'external-sink'}).json()
    headers = {'X-Aegis-Token': session['token']}
    result = client.post('/api/v1/teaching/runs', headers=headers, json={'example_id': 'class-notes'})
    assert result.status_code == 403
    assert result.json()['error']['code'] == 'TEACHING_SESSION'
    assert client.get('/api/v1/runs', headers=headers).json()['runs'] == []


def test_teaching_session_cannot_accept_browser_grant(client):
    result = client.post('/api/v1/teaching/sessions', json={'example_id': 'class-notes', 'grant': {}})
    assert result.status_code == 422
    assert client.post('/api/v1/teaching/sessions', json={'example_id': 'unknown'}).status_code == 404