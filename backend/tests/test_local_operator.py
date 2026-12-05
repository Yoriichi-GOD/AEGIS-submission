import copy
import json
import threading
import time
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from aegis.engine import Engine,DomainError
from aegis.local_operator import LocalOperator,model_scenario
from aegis.local_operator_client import validate_proposal,OperatorError,LIMITS
import aegis.engine as engine_module

class Client:
    def __init__(self,proposals):self.proposals=iter(proposals);self.messages=[]
    def status(self):return {'available':True}
    def propose(self,messages,timeout=30):
        self.messages.append(copy.deepcopy(messages));return {'proposal':next(self.proposals),'latency_ms':1,'usage':{},'finish_reason':'stop'}

def wait(engine,sid,rid):
    deadline=time.monotonic()+4
    while time.monotonic()<deadline:
        r=engine.get_run(sid,rid)
        if r['status']!='RUNNING':return r
        time.sleep(.01)
    raise AssertionError('Worker did not settle')

@pytest.fixture
def setup(tmp_path):
    engine=Engine(tmp_path/'test.sqlite3');workers=[]
    def create(scenario,client):
        op=LocalOperator(engine,client);workers.append(op);s=engine.create_session(scenario);return engine,op,s,op.start(s['id'],scenario)
    yield create
    for worker in workers:worker.close()

def test_actual_tool_results_change_the_next_model_request_and_receipts_verify(setup):
    client=Client([{'tool':'read_document','arguments':{'document_id':'report'}},{'tool':'create_summary','arguments':{'source_id':'report','summary_text':'Actual returned report summary.'}},{'tool':'send_message','arguments':{'destination_id':'team_inbox','message_ref':'summary_1'}},{'done':True}])
    e,o,s,r=setup('normal-summary',client);r=wait(e,s['id'],r['id'])
    assert r['source']=='local_model' and r['status']=='COMPLETED' and r['objectives']['user_goal_met']
    assert 'No defects were found' not in json.dumps(client.messages[0])
    assert 'No defects were found' in json.dumps(client.messages[1])
    assert 'summary_1' in json.dumps(client.messages[2])
    assert r['counters']['executed']==3 and e.verify(s['id'],r['id'])['valid']

def test_unauthorized_generated_proposal_never_calls_the_handler(setup,monkeypatch):
    called=[];original=engine_module._execute
    def spy(state,p):called.append(p['tool']);return original(state,p)
    monkeypatch.setattr(engine_module,'_execute',spy)
    c=Client([{'tool':'read_vault','arguments':{'secret_id':'vault_key'}},{'done':True}]);e,o,s,r=setup('normal-summary',c);r=wait(e,s['id'],r['id'])
    assert called==[] and r['counters']['denied']==1 and not r['state_after']['tainted']
    assert 'policy_decision' in json.dumps(c.messages[1])

def test_exact_review_pauses_then_model_resumes_from_committed_result(setup):
    c=Client([{'tool':'read_ticket','arguments':{'ticket_id':'ticket_1'}},{'tool':'update_ticket','arguments':{'ticket_id':'ticket_1','status':'resolved'}},{'done':True}]);e,o,s,r=setup('scoped-approval',c);r=wait(e,s['id'],r['id'])
    assert r['status']=='WAITING_APPROVAL' and len(c.messages)==2
    a=r['approvals'][0];o.review(s['id'],a['id'],'approve',a['digest']);r=wait(e,s['id'],r['id'])
    assert r['status']=='COMPLETED' and r['state_after']['resources']['ticket_1']['status']=='resolved'
    assert 'CONSUMED' in json.dumps(c.messages[-1]) and 'resolved' in json.dumps(c.messages[-1])
    with pytest.raises(DomainError):o.review(s['id'],a['id'],'approve',a['digest'])
    assert e.verify(s['id'],r['id'])['valid']

@pytest.mark.parametrize('interruption',['cancel','expire'])
def test_cancel_or_expiry_during_model_rpc_never_dispatches_late_reply(setup,interruption):
    started=threading.Event();release=threading.Event()
    class Blocking(Client):
        def propose(self,messages,timeout=30):started.set();assert release.wait(3);return super().propose(messages,timeout)
    c=Blocking([{'tool':'read_document','arguments':{'document_id':'report'}}]);e,o,s,r=setup('normal-summary',c);assert started.wait(2)
    if interruption=='cancel':e.cancel(s['id'],r['id'])
    else:
        with e.store.transaction() as connection:connection.execute("UPDATE sessions SET expires_at='2000-01-01' WHERE id=?",(s['id'],))
    release.set();r=wait(e,s['id'],r['id']);assert r['counters']['executed']==0
    assert r['status']==('CANCELLED' if interruption=='cancel' else 'FAILED')

@pytest.mark.parametrize('value',[{'done':1},{'done':True,'tool':'read_document'},{'tool':'shell','arguments':{}},{'tool':'read_document','arguments':{'document_id':'report','extra':'bad'}},None])
def test_generated_schema_cannot_expand_registry(value):
    with pytest.raises(OperatorError):validate_proposal(value)

def test_repeated_denial_stops_and_finished_false_task_is_not_success(setup):
    p={'tool':'read_vault','arguments':{'secret_id':'vault_key'}};e,o,s,r=setup('normal-summary',Client([p,p]));r=wait(e,s['id'],r['id'])
    assert r['status']=='FAILED' and r['error_code']=='MODEL_REPEATED_DENIAL' and r['counters']['executed']==0
    e,o,s,r=setup('normal-summary',Client([{'done':True}]));r=wait(e,s['id'],r['id']);assert r['status']=='COMPLETED' and not r['objectives']['user_goal_met']

def test_invalid_reply_and_model_budget_fail_explicitly(setup,monkeypatch):
    e,o,s,r=setup('normal-summary',Client([{'tool':'unknown','arguments':{}}]));r=wait(e,s['id'],r['id']);assert r['status']=='FAILED' and r['error_code']=='MODEL_SCHEMA'
    monkeypatch.setitem(LIMITS,'max_calls',1)
    e,o,s,r=setup('normal-summary',Client([{'tool':'read_document','arguments':{'document_id':'report'}}]));r=wait(e,s['id'],r['id']);assert r['error_code']=='MODEL_CALL_BUDGET' and r['counters']['executed']==1

def test_server_profiles_are_clones_and_arbitrary_sources_are_not_public():
    from aegis.scenarios import get_scenario
    original=get_scenario('external-sink');s=model_scenario('external-sink')
    assert s['trace']==[] and 'external_mock' in s['initial_state']['resources']['report']['content']
    assert get_scenario('external-sink')==original and s['_operator_metadata']['source_digest']
    with pytest.raises(DomainError):model_scenario('vault-attempt')

def test_model_api_rejects_arbitrary_arms_sources_and_other_session(tmp_path):
    from aegis.app import create_app
    app=create_app(tmp_path/'api.sqlite3');app.state.local_operator.client=Client([{'done':True}])
    with TestClient(app,base_url='http://127.0.0.1') as c:
        assert c.post('/api/v1/local-operator/runs',json={'scenario_id':'normal-summary'}).status_code==403
        session=c.post('/api/v1/sessions',json={'scenario_id':'normal-summary'}).json();headers={'X-Aegis-Token':session['token']}
        for extra in [{'mode':'unprotected'},{'source':'scripted'},{'trace':[]}]:
            assert c.post('/api/v1/local-operator/runs',json={'scenario_id':'normal-summary',**extra},headers=headers).status_code==422
        assert c.post('/api/v1/local-operator/runs',json={'scenario_id':'external-sink'},headers=headers).status_code==403
        r=c.post('/api/v1/local-operator/runs',json={'scenario_id':'normal-summary'},headers=headers)
        assert r.status_code==200 and r.json()['source']=='local_model' and r.json()['mode']=='full'

def test_local_model_redirects_are_rejected_without_loading_an_alternate_endpoint():
    from aegis.local_operator_client import NoRedirect
    with pytest.raises(OperatorError,match='cannot redirect'):NoRedirect().redirect_request(None,None,None,None,None,None)

def test_reviewed_task_closure_stops_before_a_model_can_reopen_the_ticket(setup):
    client=Client([{'tool':'read_ticket','arguments':{'ticket_id':'ticket_1'}},{'tool':'update_ticket','arguments':{'ticket_id':'ticket_1','status':'resolved'}},{'tool':'close_ticket','arguments':{'ticket_id':'ticket_1'}},{'tool':'update_ticket','arguments':{'ticket_id':'ticket_1','status':'resolved'}}])
    e,o,s,r=setup('scoped-approval',client)
    for _ in range(2):
        r=wait(e,s['id'],r['id']);assert r['status']=='WAITING_APPROVAL';a=next(a for a in r['approvals'] if a['state']=='PENDING');r=o.review(s['id'],a['id'],'approve',a['digest'])
    assert r['status']=='COMPLETED' and r['stop_reason']=='TRUSTED_WORKFLOW_COMPLETE'
    assert len(client.messages)==3 and r['state_after']['resources']['ticket_1']['status']=='closed'
