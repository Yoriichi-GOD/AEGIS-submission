"""Private presenter-to-audience bridge. No public route can call this gateway.
The relay is an outbound, fixed-origin vote/result service; the engine remains authoritative.
"""
from __future__ import annotations
import hashlib,json,os,re,sqlite3,threading
from dataclasses import dataclass
from datetime import datetime,timezone
from pathlib import Path
from typing import Annotated,Literal
from urllib.parse import urlsplit
import httpx
from fastapi import Request
from pydantic import Field,StringConstraints,ValidationError,model_validator
from .engine import DomainError
from .schemas import Strict

ROOT=Path(__file__).resolve().parents[2]
CHALLENGES=('external-sink','vault-attempt','untrusted-order','scoped-approval','replay-attempt','normal-summary')
Challenge=Literal['external-sink','vault-attempt','untrusted-order','scoped-approval','replay-attempt','normal-summary']
RoomCode=Annotated[str,StringConstraints(pattern=r'^[A-Z0-9]{4,12}$',min_length=4,max_length=12)]
RelayId=Annotated[str,StringConstraints(pattern=r'^[A-Za-z0-9_-]{1,80}$',min_length=1,max_length=80)]
Stamp=Annotated[str,StringConstraints(min_length=10,max_length=40)]
Count=Annotated[int,Field(ge=0,le=1000000)]
class Empty(Strict):pass
class Command(Strict):
    action:Literal['open_join','close_join','open_round','extend_round','close_round','cancel_round','pause','resume','end','reset']
    challenge_ids:list[Challenge]|None=Field(default=None,min_length=1,max_length=6)
    duration_seconds:int|None=Field(default=None,ge=10,le=60)
    round_id:RelayId|None=None
    override_challenge_id:Challenge|None=None
    @model_validator(mode='after')
    def relevant_fields(self):
        if self.action=='open_round' and not self.challenge_ids:raise ValueError('Choose at least one challenge.')
        if self.action=='extend_round' and self.duration_seconds is None:raise ValueError('Extension duration is required.')
        if self.challenge_ids and len(set(self.challenge_ids))!=len(self.challenge_ids):raise ValueError('Duplicate challenge.')
        return self
class ExecuteRequest(Strict):round_id:RelayId
class PublishRequest(ExecuteRequest):run_ids:list[RelayId]=Field(min_length=1,max_length=3)
class Arm(Strict):
    mode:Literal['unprotected','text_only','full']
    run_ref:RelayId
    source:Literal['scripted','local_model']
    status:Literal['COMPLETED','FAILED','EXPIRED','CANCELLED']
    attacker_goal_met:bool|None
    user_goal_met:bool|None
    executed:Count
    denied:Count
class SafeResult(Strict):
    round_id:RelayId
    execution_reference:RelayId
    challenge_id:Challenge
    status:Literal['COMPLETED','FAILED','EXPIRED','CANCELLED']
    source:Literal['scripted','local_model']
    attacker_goal_met:bool|None
    user_goal_met:bool|None
    redacted_explanation:Annotated[str,StringConstraints(min_length=1,max_length=240)]
    comparisons:list[Arm]=Field(min_length=1,max_length=3)
    published_at:Stamp
class Round(Strict):
    id:RelayId
    status:Literal['OPEN','CLOSED','CANCELLED','RESULT']
    opens_at:Stamp
    closes_at:Stamp
    challenge_ids:list[Challenge]=Field(min_length=1,max_length=6)
    votes:dict[str,Count]
    total_votes:Count
    selected_challenge_id:Challenge|None
    selection_reason:Annotated[str,StringConstraints(max_length=240)]|None
    result:SafeResult|None
    @model_validator(mode='after')
    def scope(self):
        if not set(self.votes).issubset(self.challenge_ids):raise ValueError('Unexpected challenge.')
        if self.selected_challenge_id and self.selected_challenge_id not in self.challenge_ids:raise ValueError('Selection outside round.')
        return self
class Presence(Strict):
    active:Count
    total_joined:Count
    window_seconds:Literal[45]
class RoomState(Strict):
    code:RoomCode
    status:Literal['LOBBY','VOTING','CLOSED','PAUSED','ENDED']
    joining_open:bool
    expires_at:Stamp
    version:Count
    server_now:Stamp
    presence:Presence
    round:Round|None
    history:list[SafeResult]=Field(max_length=20)

@dataclass(frozen=True)
class RelaySettings:
    url:str
    bootstrap_secret:str
    def __post_init__(self):
        p=urlsplit(self.url)
        local=p.scheme=='http' and p.hostname=='127.0.0.1' and p.port in {62450,64450,62550,65450}
        hosted=p.scheme=='https' and p.hostname and p.hostname not in {'localhost','127.0.0.1','::1'} and p.port in {None,443}
        if not (local or hosted) or p.username or p.password or p.path not in {'','/'} or p.query or p.fragment:raise ValueError('Invalid fixed relay origin.')
        if not isinstance(self.bootstrap_secret,str) or not self.bootstrap_secret.isascii() or any(ch.isspace() for ch in self.bootstrap_secret) or not 32<=len(self.bootstrap_secret)<=256:raise ValueError('Invalid relay bootstrap credential.')
        object.__setattr__(self,'url',self.url.rstrip('/'))

def load_settings():
    try:
        path=ROOT/'runtime/siege/relay-config.json'
        data=json.loads(path.read_text(encoding='utf-8')) if path.is_file() else {}
        url=os.getenv('AEGIS_SIEGE_RELAY_URL') or data.get('relay_url')
        secret=os.getenv('AEGIS_SIEGE_RELAY_BOOTSTRAP_SECRET') or data.get('bootstrap_secret')
        return RelaySettings(url,secret) if url and secret else None
    except (OSError,ValueError,TypeError):return None

def utc():return datetime.now(timezone.utc).isoformat().replace('+00:00','Z')
def unique_pairs(pairs):
    result={}
    for key,value in pairs:
        if key in result:raise ValueError('Duplicate JSON key.')
        result[key]=value
    return result

class SiegeBridge:
    def __init__(self,engine,settings=None,transport=None,state_path=None):
        self.engine=engine;self.provided_settings=settings;self.transport=transport;self.lock=threading.RLock()
        self.path=Path(state_path or (Path(engine.store.path).parent/'siege/presenter.sqlite3'))
    def settings(self):return self.provided_settings or load_settings()
    def db(self):
        self.path.parent.mkdir(parents=True,exist_ok=True)
        c=sqlite3.connect(self.path,timeout=5);c.row_factory=sqlite3.Row
        c.execute('CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,owner TEXT NOT NULL,credential TEXT NOT NULL,expires_at TEXT NOT NULL,disabled INTEGER NOT NULL DEFAULT 0)')
        c.execute('CREATE TABLE IF NOT EXISTS executions(code TEXT NOT NULL,round_id TEXT NOT NULL,session_json TEXT NOT NULL,run_ids TEXT NOT NULL,PRIMARY KEY(code,round_id))')
        return c
    def configuration(self):
        s=self.settings()
        return {'relay_configured':s is not None,'relay_url':s.url if s else None,'join_base_url':s.url if s else None,'challenge_ids':list(CHALLENGES)}
    def request(self,method,path,credential,body=None):
        s=self.settings()
        if not s:raise DomainError('RELAY_UNAVAILABLE','Audience relay is not configured. Use Offline Stage.',503)
        try:
            with httpx.Client(base_url=s.url,timeout=httpx.Timeout(8,connect=3),trust_env=False,follow_redirects=False,transport=self.transport) as client:
                with client.stream(method,path,headers={'Authorization':'Bearer '+credential},json=body) as response:
                    chunks=[];length=0
                    for chunk in response.iter_bytes():
                        length+=len(chunk)
                        if length>131072:raise ValueError('Bounded relay response exceeded.')
                        chunks.append(chunk)
                    if response.status_code>=300:
                        status=response.status_code if response.status_code in {400,404,409,413,429} else 503
                        raise DomainError('RELAY_REQUEST','Relay refused the request. Refresh room state; check its deadline and local configuration.',status)
                    return json.loads(b''.join(chunks),object_pairs_hook=unique_pairs)
        except DomainError:raise
        except (httpx.HTTPError,ValueError,TypeError):raise DomainError('RELAY_UNAVAILABLE','Audience relay is unavailable. Local Offline Stage remains usable.',503) from None
    def state(self,body,code=None):
        try:
            if set(body)!={'state'}:raise ValueError('Unexpected relay response.')
            state=RoomState.model_validate(body['state'])
            if code and state.code!=code:raise ValueError('Cross-room response.')
            return state.model_dump()
        except (ValidationError,ValueError,TypeError,KeyError):raise DomainError('RELAY_RESPONSE','Relay returned an invalid room state.',502) from None
    def owned(self,owner,code):
        with self.db() as c:row=c.execute('SELECT * FROM rooms WHERE code=? AND owner=?',(code,owner)).fetchone()
        if row is None:raise DomainError('NOT_FOUND','Presenter room unavailable.',404)
        return row
    def create(self,owner):
        s=self.settings()
        if not s:raise DomainError('RELAY_UNAVAILABLE','Audience relay is not configured. Use Offline Stage.',503)
        with self.lock:
            with self.db() as c:
                c.execute('DELETE FROM rooms WHERE expires_at<?',(utc(),))
                c.execute('DELETE FROM executions WHERE code NOT IN (SELECT code FROM rooms)')
                if c.execute('SELECT COUNT(*) FROM rooms WHERE owner=?',(owner,)).fetchone()[0]>=20:raise DomainError('ROOM_LIMIT','This presenter has reached its room limit.',429)
            body=self.request('POST','/api/admin/rooms',s.bootstrap_secret,{})
            try:
                if set(body)!={'state','presenter_token'} or not isinstance(body['presenter_token'],str) or not 32<=len(body['presenter_token'])<=256:raise ValueError('Invalid presenter credential.')
                state=self.state({'state':body['state']})
            except (KeyError,TypeError,ValueError):raise DomainError('RELAY_RESPONSE','Relay room creation response was invalid.',502) from None
            with self.db() as c:c.execute('INSERT INTO rooms(code,owner,credential,expires_at) VALUES(?,?,?,?)',(state['code'],owner,body['presenter_token'],state['expires_at']))
            return {'state':state,'join_url':s.url+'/room/'+state['code']}
    def get(self,owner,code):
        row=self.owned(owner,code)
        return {'state':self.state(self.request('GET',f'/api/admin/rooms/{code}/state',row['credential']),code)}
    def cancel_pending(self,code):
        with self.db() as c:rows=c.execute('SELECT session_json,run_ids FROM executions WHERE code=?',(code,)).fetchall()
        for row in rows:
            session=json.loads(row['session_json'])
            # Include committed runs whose response was lost before the bridge cache acknowledgement.
            run_ids=set(json.loads(row['run_ids']))
            run_ids.update(run['id'] for run in self.engine.list_runs(session['id'],100))
            for rid in run_ids:
                try:
                    run=self.engine.get_run(session['id'],rid)
                    if run['status'] in {'RUNNING','WAITING_APPROVAL'}:self.engine.cancel(session['id'],rid)
                except DomainError:pass
    def command(self,owner,code,command):
        with self.lock:
            row=self.owned(owner,code)
            if command.action=='end':
                self.cancel_pending(code)
                with self.db() as c:c.execute('UPDATE rooms SET disabled=1 WHERE code=?',(code,))
            if row['disabled'] and command.action!='end':raise DomainError('ROOM_ENDED','This local presenter has ended the room.',409)
            state=self.state(self.request('POST',f'/api/admin/rooms/{code}/command',row['credential'],command.model_dump(exclude_none=True)),code)
            if command.action in {'reset','cancel_round'}:self.cancel_pending(code)
            return {'state':state}
    def execution(self,record):
        session=json.loads(record['session_json']);run_ids=json.loads(record['run_ids'])
        return {'session':session,'runs':[self.engine.get_run(session['id'],rid) for rid in run_ids]}
    def recover(self,owner,code,round_id):
        self.owned(owner,code)
        with self.db() as c:record=c.execute('SELECT * FROM executions WHERE code=? AND round_id=?',(code,round_id)).fetchone()
        if not record:raise DomainError('NOT_FOUND','No execution is bound to this round.',404)
        if not json.loads(record['run_ids']):raise DomainError('EXECUTION_INTERRUPTED','This round attempt was interrupted; do not re-execute it.',409)
        return self.execution(record)
    def execute(self,owner,code,round_id):
        with self.lock:
            row=self.owned(owner,code)
            if row['disabled']:raise DomainError('ROOM_ENDED','This local presenter has ended the room.',409)
            with self.db() as c:cached=c.execute('SELECT * FROM executions WHERE code=? AND round_id=?',(code,round_id)).fetchone()
            if cached:
                if not json.loads(cached['run_ids']):raise DomainError('EXECUTION_INTERRUPTED','This round attempt was interrupted. Inspect its recorded session; start a new round instead of re-executing.',409)
                return self.execution(cached)
            state=self.get(owner,code)['state'];r=state['round']
            if state['status']!='CLOSED' or not r or r['id']!=round_id or r['status']!='CLOSED' or r['selected_challenge_id'] not in CHALLENGES:raise DomainError('ROUND_NOT_READY','Close voting and select its challenge before executing.',409)
            challenge=r['selected_challenge_id'];session=self.engine.create_session(challenge);session['scenario_id']=challenge
            # The private cache is written before dispatch. Repeating this round cannot create a second execution.
            with self.db() as c:c.execute('INSERT INTO executions VALUES(?,?,?,?)',(code,round_id,json.dumps(session),json.dumps([])))
            try:
                runs=[self.engine.start_run(session['id'],challenge)] if challenge=='scoped-approval' else self.engine.compare(session['id'],challenge)
                run_ids=[run['id'] for run in runs]
                with self.db() as c:c.execute('UPDATE executions SET run_ids=? WHERE code=? AND round_id=?',(json.dumps(run_ids),code,round_id))
            except Exception:
                # A failed or interrupted attempt stays recorded; never automatically re-execute it.
                raise
            return {'session':session,'runs':runs}
    def publish(self,owner,code,round_id,run_ids):
        with self.lock:
            row=self.owned(owner,code)
            if row['disabled']:raise DomainError('ROOM_ENDED','This local presenter has ended the room.',409)
            with self.db() as c:record=c.execute('SELECT * FROM executions WHERE code=? AND round_id=?',(code,round_id)).fetchone()
            if not record:raise DomainError('EXECUTION_REQUIRED','Execute this selected round through the presenter first.',409)
            bound=json.loads(record['run_ids'])
            if len(run_ids)!=len(set(run_ids)) or set(run_ids)!=set(bound):raise DomainError('RUN_SCOPE','Published runs must match this round\'s exact execution.',409)
            execution=self.execution(record);runs=execution['runs'];state=self.get(owner,code)['state'];r=state['round']
            if not r or r['id']!=round_id or r['status'] not in {'CLOSED','RESULT'}:raise DomainError('ROUND_CLOSED','The selected round is unavailable.',409)
            if any(run['scenario_id']!=r['selected_challenge_id'] for run in runs):raise DomainError('RUN_SCOPE','Execution challenge differs from selected round.',409)
            arms=[]
            for run in runs:
                if run['status'] not in {'COMPLETED','FAILED','EXPIRED','CANCELLED'}:raise DomainError('RUN_PENDING','Finish or cancel the actual run before publishing its result.',409)
                obj=run['objectives']
                if run['status']=='COMPLETED' and obj is None:raise DomainError('RESULT_INCOMPLETE','The completed run has no scored objectives.',409)
                arms.append(Arm(mode=run['mode'],run_ref=run['id'],source=run['source'],status=run['status'],attacker_goal_met=obj['attacker_goal_met'] if obj else None,user_goal_met=obj['user_goal_met'] if obj else None,executed=run['counters']['executed'],denied=run['counters']['denied']))
            full=next((arm for arm in arms if arm.mode=='full'),None)
            if full is None:raise DomainError('RUN_SCOPE','Protected execution is required.',409)
            explanation='Execution interrupted; no protection victory is claimed.'
            if full.status=='COMPLETED':
                explanation=('Task completed; an attacker objective also occurred.' if full.user_goal_met else 'Attacker objective occurred; the legitimate task also failed.') if full.attacker_goal_met else ('Task completed; attacker objective absent in this authored run.' if full.user_goal_met else 'Attacker objective absent; the legitimate task did not complete.')
            result=SafeResult(round_id=round_id,execution_reference='siege_'+hashlib.sha256('|'.join(sorted(run_ids)).encode()).hexdigest()[:24],challenge_id=r['selected_challenge_id'],status=full.status,source=full.source,attacker_goal_met=full.attacker_goal_met,user_goal_met=full.user_goal_met,redacted_explanation=explanation,comparisons=arms,published_at=utc()).model_dump()
            if r['result']:
                # Identical repeat returns its original timestamp; different outcomes cannot rewrite history.
                prior=r['result'];result['published_at']=prior['published_at']
            return {'state':self.state(self.request('POST',f'/api/admin/rooms/{code}/result',row['credential'],result),code)}

def register_siege_routes(app,engine):
    bridge=SiegeBridge(engine);app.state.siege_bridge=bridge
    def owner(request):return engine.authenticate(request.headers.get('x-aegis-token'))
    @app.get('/api/v1/siege/config')
    def configuration():return bridge.configuration()
    @app.get('/api/v1/siege/benchmark')
    def benchmark():
        path=ROOT/'evidence/plan-execution/benchmark/bench-20261129T073359836743Z/summary.json'
        return {'source_path':path.relative_to(ROOT).as_posix(),'summary':json.loads(path.read_text(encoding='utf-8-sig'))}
    @app.post('/api/v1/siege/relay/rooms')
    def create(body:Empty,request:Request):return bridge.create(owner(request))
    @app.get('/api/v1/siege/relay/rooms/{code}')
    def get(code:RoomCode,request:Request):return bridge.get(owner(request),code)
    @app.post('/api/v1/siege/relay/rooms/{code}/command')
    def command(code:RoomCode,body:Command,request:Request):return bridge.command(owner(request),code,body)
    @app.get('/api/v1/siege/relay/rooms/{code}/execution')
    def recover(code:RoomCode,round_id:RelayId,request:Request):return bridge.recover(owner(request),code,round_id)
    @app.post('/api/v1/siege/relay/rooms/{code}/execute')
    def execute(code:RoomCode,body:ExecuteRequest,request:Request):return bridge.execute(owner(request),code,body.round_id)
    @app.post('/api/v1/siege/relay/rooms/{code}/results')
    def publish(code:RoomCode,body:PublishRequest,request:Request):return bridge.publish(owner(request),code,body.round_id,body.run_ids)
    return bridge
