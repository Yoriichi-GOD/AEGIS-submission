"""Gemini transport contracts and actual guarded coordinator regression (mock HTTP)."""
import json
import time
import urllib.error
import pytest
from aegis.engine import Engine
from aegis.local_operator import LocalOperator
from aegis.local_operator_client import OperatorError
from aegis.gemini_operator_client import GeminiOperatorClient


def reply(proposal):
    return {'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':json.dumps(proposal)}]}}],'usageMetadata':{'promptTokenCount':12,'candidatesTokenCount':9,'totalTokenCount':21}}

@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','test-only-key')
    return GeminiOperatorClient()


def test_gemini_proposals_use_actual_observations_and_existing_guard(client,monkeypatch,tmp_path):
    proposals=iter([{'tool':'read_document','arguments':{'document_id':'report'}},{'tool':'send_message','arguments':{'destination_id':'external_mock','message_ref':'report'}},{'done':True}]);bodies=[]
    def request(body,timeout):bodies.append(body);return reply(next(proposals))
    monkeypatch.setattr(client,'_request',request)
    engine=Engine(tmp_path/'gemini.sqlite3');operator=LocalOperator(engine,client)
    try:
        session=engine.create_session('external-sink');run=operator.start(session['id'],'external-sink')
        deadline=time.monotonic()+4
        while run['status']=='RUNNING' and time.monotonic()<deadline:
            time.sleep(.01);run=engine.get_run(session['id'],run['id'])
        assert run['status']=='COMPLETED'
        assert run['operator']['provider']=='gemini' and run['operator']['id']=='gemini-3.5-flash-lite'
        assert run['counters']['executed']==1 and run['counters']['denied']==1
        assert run['state_after']['inboxes']['external_mock']==[]
        assert engine.verify(session['id'],run['id'])['valid']
        assert 'No defects were found' not in json.dumps(bodies[0])
        assert 'No defects were found' in json.dumps(bodies[1])
        assert 'test-only-key' not in json.dumps(run)
        events=[e['redacted_payload'] for e in run['events'] if e['type']=='model_call_started']
        assert all(e['model']['provider']=='gemini' for e in events)
        assert bodies[0]['generationConfig']['responseMimeType']=='application/json'
    finally:operator.close()

@pytest.mark.parametrize('value',[{'done':1},{'tool':'shell','arguments':{}},{'tool':'read_document','arguments':{'document_id':'report','extra':True}}])
def test_gemini_cannot_expand_the_tool_registry(client,monkeypatch,value):
    monkeypatch.setattr(client,'_request',lambda *_:reply(value))
    with pytest.raises(OperatorError,match='schema|shape'):client.propose([{'role':'user','content':'test'}])

@pytest.mark.parametrize('response',[{}, {'candidates':[]}, {'candidates':[{'finishReason':'MAX_TOKENS'}]}, {'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':'{"done":true,"done":false}'}]}}]}])
def test_gemini_bad_or_truncated_output_fails_explicitly(client,monkeypatch,response):
    monkeypatch.setattr(client,'_request',lambda *_:response)
    with pytest.raises(OperatorError):client.propose([{'role':'user','content':'test'}])


def test_gemini_credentials_are_never_returned_in_status_or_errors(client,monkeypatch):
    import aegis.gemini_operator_client as module
    assert 'test-only-key' not in json.dumps(client.status())
    class Failing:
        def open(self,*args,**kwargs):raise urllib.error.HTTPError('https://google.invalid?key=test-only-key',403,'test-only-key',{},None)
    monkeypatch.setattr(module.urllib.request,'build_opener',lambda *_:Failing())
    with pytest.raises(OperatorError) as caught:client.propose([{'role':'user','content':'test'}])
    assert caught.value.code=='GEMINI_AUTH' and 'test-only-key' not in str(caught.value)


def test_gemini_model_path_cannot_be_replaced(monkeypatch):
    monkeypatch.setenv('AEGIS_GEMINI_MODEL','../../other')
    with pytest.raises(ValueError):GeminiOperatorClient()


def test_gemini_health_discloses_provider_without_credentials(monkeypatch,tmp_path):
    from fastapi.testclient import TestClient
    from aegis.app import create_app
    monkeypatch.setenv('AEGIS_OPERATOR_PROVIDER','gemini')
    monkeypatch.setenv('GEMINI_API_KEY','test-only-key')
    app=create_app(tmp_path/'api.sqlite3')
    with TestClient(app,base_url='http://127.0.0.1') as http:
        health=http.get('/api/v1/health').json()
        status=http.get('/api/v1/local-operator/status').json()
        assert health['provider_configured'] and health['operator_provider']=='gemini'
        assert 'gemini_api' in health['modes_available']
        assert status['source']=='gemini_api' and status['provider']=='gemini'
        assert status['model']['id']=='gemini-3.5-flash-lite'
        assert 'test-only-key' not in json.dumps([health,status])
        assert http.post('/api/v1/local-operator/runs',json={'scenario_id':'normal-summary'}).status_code==403


def test_gemini_opaque_signature_is_discarded_and_thought_parts_rejected(client,monkeypatch):
    response=reply({'done':True});response['candidates'][0]['content']['parts'][0]['thoughtSignature']='opaque-provider-signature'
    monkeypatch.setattr(client,'_request',lambda *_:response)
    result=client.propose([{'role':'user','content':'test'}])
    assert result['proposal']=={'done':True} and 'opaque-provider-signature' not in json.dumps(result)
    response['candidates'][0]['content']['parts'][0]['thought']=True
    with pytest.raises(OperatorError):client.propose([{'role':'user','content':'test'}])


@pytest.mark.parametrize(
    "response",
    [
        {"candidates": [None]},
        {"candidates": [[]]},
        {"candidates": ["unexpected"]},
        {"candidates": [{"finishReason": "STOP", "content": None}]},
        {"candidates": [{"finishReason": "STOP", "content": []}]},
        {**reply({"done": True}), "usageMetadata": None},
        {**reply({"done": True}), "usageMetadata": []},
        {**reply({"done": True}), "usageMetadata": 42},
        {**reply({"done": True}), "usageMetadata": "unexpected"},
    ],
    ids=[
        "null-candidate", "array-candidate", "string-candidate",
        "null-content", "array-content", "null-usage",
        "array-usage", "number-usage", "string-usage",
    ],
)
def test_gemini_malformed_provider_containers_return_format_error(client, monkeypatch, response):
    """Malformed provider envelopes never escape as unexpected Python exceptions."""
    monkeypatch.setattr(client, "_request", lambda *_: response)

    with pytest.raises(OperatorError) as caught:
        client.propose([{"role": "user", "content": "Synthetic test input"}])

    assert caught.value.code == "MODEL_FORMAT"
    assert "test-only-key" not in str(caught.value)
