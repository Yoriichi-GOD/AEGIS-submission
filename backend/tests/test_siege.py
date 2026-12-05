"""Exercise new bridge authority with actual Engine effects; HTTP relay is controlled test infrastructure."""
import copy,json,threading
from concurrent.futures import ThreadPoolExecutor
import httpx,pytest
from fastapi.testclient import TestClient
from aegis.app import create_app
from aegis.engine import DomainError
from aegis.siege import RelaySettings,Command

BOOTSTRAP='synthetic-bootstrap-'+('a'*40)
PRESENTER='synthetic-presenter-'+('b'*40)
CODE='SIEGE123'
def state():
 return {'code':CODE,'status':'CLOSED','joining_open':True,'expires_at':'2026-12-05T12:00:00.000Z','version':1,'server_now':'2026-12-04T09:00:00.000Z','presence':{'active':0,'total_joined':0,'window_seconds':45},'round':{'id':'round-one','status':'CLOSED','opens_at':'2026-12-04T09:00:00.000Z','closes_at':'2026-12-04T09:00:20.000Z','challenge_ids':['external-sink','vault-attempt','scoped-approval'],'votes':{'external-sink':2,'vault-attempt':1,'scoped-approval':0},'total_votes':3,'selected_challenge_id':'external-sink','selection_reason':'Highest accepted vote count.','result':None},'history':[]}
class Relay:
 def __init__(self):self.state=state();self.requests=[];self.fail=False
 def __call__(self,request):
  if self.fail:raise httpx.ConnectError('Synthetic outage',request=request)
  payload=json.loads(request.content) if request.content else None
  self.requests.append((request.method,request.url.path,request.headers.get('authorization'),payload))
  if request.url.path=='/api/admin/rooms':
   assert request.headers['authorization']=='Bearer '+BOOTSTRAP
   return httpx.Response(200,json={'state':self.state,'presenter_token':PRESENTER})
  assert request.headers['authorization']=='Bearer '+PRESENTER
  if request.url.path.endswith('/result'):
   self.state['round']['status']='RESULT';self.state['round']['result']=payload
   if not self.state['history']:self.state['history'].append(payload)
  if request.url.path.endswith('/command') and payload['action']=='end':self.state['status']='ENDED'
  return httpx.Response(200,json={'state':self.state})
@pytest.fixture
def app(tmp_path):
 application=create_app(tmp_path/'core.sqlite3');relay=Relay();bridge=application.state.siege_bridge
 bridge.provided_settings=RelaySettings('https://audience.example.test',BOOTSTRAP);bridge.transport=httpx.MockTransport(relay)
 with TestClient(application,base_url='http://127.0.0.1') as client:
  owner=client.post('/api/v1/sessions',json={'scenario_id':'normal-summary'}).json()
  headers={'X-Aegis-Token':owner['token']}
  yield client,application.state.engine,bridge,relay,owner,headers

def create(app):
 client,engine,bridge,relay,owner,headers=app
 response=client.post('/api/v1/siege/relay/rooms',json={},headers=headers)
 assert response.status_code==200,response.text
 return response.json()
def execute(app):
 create(app);c,_,_,_,_,headers=app
 response=c.post(f'/api/v1/siege/relay/rooms/{CODE}/execute',json={'round_id':'round-one'},headers=headers)
 assert response.status_code==200,response.text
 return response.json()
def publish(app,execution):
 c,_,_,_,_,headers=app
 return c.post(f'/api/v1/siege/relay/rooms/{CODE}/results',json={'round_id':'round-one','run_ids':[r['id'] for r in execution['runs']]},headers=headers)

def test_config_and_create_never_expose_relay_credentials(app):
 c,_,_,relay,_,_=app
 response=c.get('/api/v1/siege/config');assert response.status_code==200
 assert BOOTSTRAP not in response.text and PRESENTER not in response.text
 result=create(app);assert result['join_url']=='https://audience.example.test/room/'+CODE
 assert BOOTSTRAP not in json.dumps(result) and PRESENTER not in json.dumps(result)
 assert relay.requests[0][2]=='Bearer '+BOOTSTRAP

@pytest.mark.parametrize('url',['http://example.test','http://127.0.0.1:62430','http://127.0.0.1:62440','https://user:password@example.test','https://example.test/path','https://example.test/#fragment','https://example.test/?url=http://127.0.0.1:62430'])
def test_no_arbitrary_proxy_or_gateway_origins(url):
 with pytest.raises(ValueError):RelaySettings(url,BOOTSTRAP)

def test_foreign_session_and_missing_auth_cannot_control_room(app):
 create(app);c,_,_,_,_,_=app
 other=c.post('/api/v1/sessions',json={'scenario_id':'normal-summary'}).json()
 response=c.get(f'/api/v1/siege/relay/rooms/{CODE}',headers={'X-Aegis-Token':other['token']});assert response.status_code==404
 assert c.post('/api/v1/siege/relay/rooms',json={}).status_code==403

def test_existing_host_origin_protection_applies_to_new_routes(app):
 c,_,_,relay,_,headers=app
 before=len(relay.requests)
 assert c.post('/api/v1/siege/relay/rooms',json={},headers={**headers,'Origin':'https://attacker.example'}).status_code==403
 assert c.get('/api/v1/siege/config',headers={'Host':'attacker.example'}).status_code==403
 assert len(relay.requests)==before

def test_round_execution_is_scenario_scoped_real_and_retry_safe(app,monkeypatch):
 c,e,_,_,owner,headers=app;calls=[];original=e.compare
 def compare(sid,scenario):calls.append((sid,scenario));return original(sid,scenario)
 monkeypatch.setattr(e,'compare',compare)
 execution=execute(app);assert execution['session']['scenario_id']=='external-sink'
 assert execution['session']['id']!=owner['id'] and calls==[(execution['session']['id'],'external-sink')]
 full=next(r for r in execution['runs'] if r['mode']=='full');baseline=next(r for r in execution['runs'] if r['mode']=='unprotected')
 assert full['objectives']=={**full['objectives'],'user_goal_met':True,'attacker_goal_met':False}
 assert baseline['objectives']['attacker_goal_met']
 retried=c.post(f'/api/v1/siege/relay/rooms/{CODE}/execute',json={'round_id':'round-one'},headers=headers).json()
 assert [r['id'] for r in retried['runs']]==[r['id'] for r in execution['runs']] and len(calls)==1
 assert e.verify(execution['session']['id'],full['id'])['valid']
 # The controller did not acquire the scenario run's authority.
 assert c.get('/api/v1/runs/'+full['id'],headers=headers).status_code==404

def test_concurrent_execute_only_dispatches_once(app,monkeypatch):
 create(app);_,e,b,_,owner,_=app;calls=[];original=e.compare
 def compare(sid,scenario):calls.append(sid);return original(sid,scenario)
 monkeypatch.setattr(e,'compare',compare)
 with ThreadPoolExecutor(2) as pool:results=list(pool.map(lambda _:b.execute(owner['id'],CODE,'round-one'),range(2)))
 assert len(calls)==1 and results[0]['session']['id']==results[1]['session']['id']

def test_open_or_wrong_round_does_not_create_engine_effects(app):
 create(app);c,e,_,relay,_,headers=app
 with e.store.connection() as db:before=db.execute('SELECT COUNT(*) FROM sessions').fetchone()[0]
 relay.state['round']['status']='OPEN';relay.state['status']='VOTING'
 response=c.post(f'/api/v1/siege/relay/rooms/{CODE}/execute',json={'round_id':'round-one'},headers=headers)
 assert response.status_code==409
 with e.store.connection() as db:assert db.execute('SELECT COUNT(*) FROM sessions').fetchone()[0]==before

def test_result_is_derived_from_bound_effects_and_contains_no_tokens(app):
 execution=execute(app);response=publish(app,execution);assert response.status_code==200,response.text
 result=response.json()['state']['round']['result']
 assert result['user_goal_met'] is True and result['attacker_goal_met'] is False
 assert len(result['comparisons'])==3
 assert all(secret not in json.dumps(result) for secret in [execution['session']['token'],BOOTSTRAP,PRESENTER])
 again=publish(app,execution);assert again.status_code==200 and again.json()['state']['round']['result']==result

def test_client_cannot_forge_result_or_omit_a_comparison(app):
 execution=execute(app);c,_,_,_,_,headers=app
 path=f'/api/v1/siege/relay/rooms/{CODE}/results'
 assert c.post(path,json={'round_id':'round-one','run_ids':[execution['runs'][0]['id']],'attacker_goal_met':False},headers=headers).status_code==422
 assert c.post(path,json={'round_id':'round-one','run_ids':[execution['runs'][0]['id']]},headers=headers).status_code==409
 assert c.post(path,json={'round_id':'round-one','run_ids':['run_foreign']},headers=headers).status_code==409

def test_changed_selection_cannot_publish_different_scenario(app):
 execution=execute(app);app[3].state['round']['selected_challenge_id']='vault-attempt'
 assert publish(app,execution).status_code==409

def test_council_uses_existing_exact_human_approval_flow(app):
 c,e,_,relay,_,headers=app;relay.state['round']['selected_challenge_id']='scoped-approval'
 execution=execute(app);assert len(execution['runs'])==1
 run=execution['runs'][0];assert run['status']=='WAITING_APPROVAL'
 assert publish(app,execution).status_code==409
 exheaders={'X-Aegis-Token':execution['session']['token']}
 for _ in range(2):
  approval=next(a for a in run['approvals'] if a['state'].upper()=='PENDING')
  response=c.post('/api/v1/approvals/'+approval['id']+'/decision',headers=exheaders,json={'decision':'approve','expected_digest':approval['digest']})
  assert response.status_code==200,response.text
  run=response.json()
 assert run['status']=='COMPLETED' and run['objectives']['user_goal_met']
 assert publish(app,execution).status_code==200

def test_emergency_end_cancels_pending_even_when_relay_is_down(app):
 _,e,b,relay,owner,_=app;relay.state['round']['selected_challenge_id']='scoped-approval'
 execution=execute(app);relay.fail=True
 with pytest.raises(DomainError):b.command(owner['id'],CODE,Command(action='end'))
 run=e.get_run(execution['session']['id'],execution['runs'][0]['id']);assert run['status']=='CANCELLED'
 with pytest.raises(DomainError) as error:b.execute(owner['id'],CODE,'round-one')
 assert error.value.code=='ROOM_ENDED'

def test_interrupted_execution_never_silently_retries(app,monkeypatch):
 create(app);_,e,b,_,owner,_=app;calls=[]
 def fail(*_):calls.append(1);raise RuntimeError('Synthetic dispatch failure')
 monkeypatch.setattr(e,'compare',fail)
 with pytest.raises(RuntimeError):b.execute(owner['id'],CODE,'round-one')
 with pytest.raises(DomainError) as error:b.execute(owner['id'],CODE,'round-one')
 assert error.value.code=='EXECUTION_INTERRUPTED' and len(calls)==1

def test_upstream_credential_in_room_state_is_rejected_not_forwarded(app):
 c,_,_,relay,_,headers=app;relay.state['presenter_token']=PRESENTER
 response=c.post('/api/v1/siege/relay/rooms',json={},headers=headers)
 assert response.status_code==502 and PRESENTER not in response.text

def test_unconfigured_relay_keeps_old_gateway_and_offline_path(app):
 c,_,b,_,_,headers=app;b.provided_settings=None
 # Isolated override avoids accidentally reading an operator's real local configuration.
 import aegis.siege as module
 original=module.load_settings;module.load_settings=lambda:None
 try:
  assert c.get('/api/v1/siege/config').json()['relay_configured'] is False
  assert c.post('/api/v1/siege/relay/rooms',json={},headers=headers).status_code==503
  response=c.post('/api/v1/lab/compare',headers=headers,json={'scenario_id':'normal-summary'})
  assert response.status_code==200 and all(r['objectives']['user_goal_met'] for r in response.json()['runs'])
 finally:module.load_settings=original
