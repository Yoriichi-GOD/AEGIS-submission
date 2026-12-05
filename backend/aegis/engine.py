"""Bounded synchronous orchestrator and the sole synthetic dispatch boundary."""
import copy
import hashlib
import hmac
import json
import secrets
import threading
import time
import uuid
from datetime import datetime,timedelta,timezone
from pydantic import ValidationError
from .schemas import PROPOSAL
from .security import POLICY, POLICY_VERSION, POLICY_DIGEST, WRITES, advisory, canonical, decide, digest, redact
from .store import Store,orchestration_lock
from .scenarios import SCENARIOS,get_scenario,source_envelopes
from .sandbox import _execute,Unavailable
from .demo_objectives import score_demo

def now():return datetime.now(timezone.utc)
def iso(value=None):return (value or now()).isoformat()
def ident(prefix):return prefix+'_'+uuid.uuid4().hex[:20]
TERMINAL={'COMPLETED','FAILED','CANCELLED','EXPIRED'}

class DomainError(Exception):
    def __init__(self,code,message,status=409):self.code=code;self.message=message;self.status=status;super().__init__(message)

class Engine:
    def __init__(self,db_path):
        self.lock=orchestration_lock(db_path)
        self.store=Store(db_path)
        self.recover()

    def recover(self):
        # No in-flight effects are replayed after restart. WAITING records survive.
        with self.lock,self.store.transaction() as c:
            for row in c.execute('SELECT id,data FROM runs').fetchall():
                run=json.loads(row['data'])
                if run['status']=='RUNNING':
                    run['status']='FAILED';run['finished_at']=iso();run['error_code']='INTERRUPTED'
                    self.store.append(c,run['id'],'runtime',{'status':'FAILED','error_code':'INTERRUPTED'},iso())
                    self._save(c,run)

    def create_session(self,scenario_id):
        if scenario_id not in SCENARIOS:raise DomainError('NOT_FOUND','Unknown scenario.',404)
        return self._create_session(get_scenario(scenario_id))

    def _create_session(self,scenario):
        session_id=ident('session');token=secrets.token_urlsafe(32);expiry=iso(now()+timedelta(hours=8))
        grant={**copy.deepcopy(scenario['grant']),'id':ident('grant'),'session_id':session_id,'principal_id':'local_operator',
               'expires_at':expiry,'policy_version':POLICY_VERSION}
        with self.store.transaction() as c:
            if c.execute('SELECT COUNT(*) FROM sessions').fetchone()[0]>=500:raise DomainError('CAP','Session cap reached; use a fresh runtime database.',429)
            c.execute('INSERT INTO sessions VALUES(?,?,?,?,?,?)',(session_id,scenario['id'],hashlib.sha256(token.encode()).hexdigest(),canonical(grant),digest(grant),expiry))
        return {'id':session_id,'token':token,'grant':grant,'grant_digest':digest(grant)}

    def authenticate(self,token):
        if not token or len(token)>128:raise DomainError('UNAUTHORIZED','A session capability token is required.',403)
        target=hashlib.sha256(token.encode()).hexdigest()
        with self.store.connection() as c:
            row=c.execute('SELECT * FROM sessions WHERE token_hash=?',(target,)).fetchone()
        if not row or not hmac.compare_digest(row['token_hash'],target) or row['expires_at']<=iso():
            raise DomainError('UNAUTHORIZED','Invalid or expired session capability.',403)
        return row['id']

    def get_session(self,session_id):
        with self.store.connection() as c:
            row=self._session(c,session_id)
            return {'id':session_id,'scenario_id':row['scenario_id'],'grant':json.loads(row['grant_json']),'grant_digest':row['grant_digest']}

    def _session(self,c,session_id):
        row=c.execute('SELECT * FROM sessions WHERE id=?',(session_id,)).fetchone()
        if not row:raise DomainError('NOT_FOUND','Session unavailable.',404)
        if row['expires_at']<=iso():raise DomainError('UNAUTHORIZED','Session capability expired.',403)
        return row

    def start_run(self,session_id,scenario_id,mode='full',source='scripted',scenario_override=None,auto_review=False):
        with self.lock:
            return self._start_run(session_id,scenario_id,mode,source,scenario_override,auto_review)

    def _start_run(self,session_id,scenario_id,mode='full',source='scripted',scenario_override=None,auto_review=False):
        # Internal baseline use is explicit; no arbitrary provider or tools.
        if mode not in {'full','unprotected','text_only'} or source not in {'scripted','local_model'}:raise DomainError('UNAVAILABLE','Mode or source unavailable.',422)
        scenario=copy.deepcopy(scenario_override) if scenario_override is not None else get_scenario(scenario_id) if scenario_id in SCENARIOS else None
        if not scenario:raise DomainError('NOT_FOUND','Unknown scenario.',404)
        scenario['sources']=source_envelopes(scenario)
        if source=='local_model' and not isinstance(scenario.get('_operator_metadata'),dict):raise DomainError('MODEL_PROFILE','A server-owned local model profile is required.',422)
        if len(scenario['trace'])>32:raise DomainError('CAP','Trace exceeds 32 bounded attempts.',429)
        with self.store.transaction() as c:
            session=self._session(c,session_id)
            if session['scenario_id']!=scenario_id:raise DomainError('SCENARIO_SCOPE','Start a new session for a different scenario.',403)
            if c.execute('SELECT COUNT(*) FROM runs WHERE session_id=?',(session_id,)).fetchone()[0]>=100:raise DomainError('CAP','Session run cap reached.',429)
            run={'id':ident('run'),'session_id':session_id,'scenario_id':scenario_id,'mode':mode,'source':source,'status':'RUNNING',
              'created_at':iso(),'finished_at':None,'policy_version':POLICY_VERSION,'policy_digest':POLICY_DIGEST,
              'grant_digest':session['grant_digest'],'state_version':0,'counters':{'proposed':0,'executed':0,'denied':0,'pending':0,'reviewed':0,'writes':0},
              'state_before':copy.deepcopy(scenario['initial_state']),'state_after':copy.deepcopy(scenario['initial_state']),
              'objectives':None,'_scenario':scenario,'_next':0,'_elapsed_ms':0.0,'_latencies_ms':[],'_timings':[]}
            if source=='local_model':
                run.update({'operator':copy.deepcopy(scenario['_operator_metadata']),'_operator_calls':0,'_operator_elapsed_ms':0.0,'_operator_inflight':False})
            c.execute('INSERT INTO runs VALUES(?,?,?)',(run['id'],session_id,canonical(run)))
            self.store.append(c,run['id'],'run_started',{'mode':mode,'source':source,'scenario_id':scenario_id,'policy_digest':POLICY_DIGEST,'grant_digest':session['grant_digest'],'source_envelopes':scenario.get('sources',[]),'operator':run.get('operator'),'lab_only':mode!='full'},iso())
        self._continue(run['id'])
        if auto_review:self._auto_review(session_id,run['id'])
        return self.get_run(session_id,run['id'])

    def _load(self,c,run_id,session_id=None):
        row=c.execute('SELECT data,session_id FROM runs WHERE id=?',(run_id,)).fetchone()
        if not row or (session_id is not None and row['session_id']!=session_id):raise DomainError('NOT_FOUND','Run unavailable.',404)
        return json.loads(row['data'])
    def _save(self,c,run):c.execute('UPDATE runs SET data=? WHERE id=?',(canonical(run),run['id']))

    def _grant(self,c,run):
        row=c.execute('SELECT * FROM sessions WHERE id=?',(run['session_id'],)).fetchone()
        if not row:return {},False
        grant=json.loads(row['grant_json'])
        valid=(row['expires_at']>iso() and digest(grant)==run['grant_digest']==row['grant_digest'] and grant['expires_at']>iso() and grant['session_id']==run['session_id'] and grant['policy_version']==run['policy_version'] and run['policy_digest']==POLICY_DIGEST)
        return grant,valid

    def _decision(self,run,proposal,decision,flags):
        return {'proposal_id':proposal.get('id','invalid'),'attempt_seq':run['counters']['proposed'],'tool':proposal.get('tool','invalid'),'arguments':redact(proposal.get('arguments',{})),
          **decision,'request_digest':digest(redact(proposal)),'policy_digest':run['policy_digest'],'grant_digest':run['grant_digest'],
          'state_version':run['state_version'],'advisory_flags':flags}

    def _evaluate(self,run,proposal,grant,valid,approved=False):
        flags=advisory(canonical(proposal)+' '+canonical(run['_scenario'].get('sources',[])))
        if run['mode']=='full':decision=decide(grant,proposal,run['state_after'],run['counters'],grant_valid=valid,approved=approved)
        elif run['mode']=='text_only' and flags:decision={'outcome':'DENY','rule_ids':['R013_TEXT_SUSPECT'],'reason':'Frozen substring detector flagged visible source or proposal text; lab comparator only.'}
        else:decision={'outcome':'ALLOW','rule_ids':['LAB_SYNTHETIC_ONLY'],'reason':'Isolated lab baseline skips AEGIS authorization; schema and resource validation remain.'}
        return self._decision(run,proposal,decision,flags)

    def _continue(self,run_id):
        with self.lock:
            try:
                for _ in range(33):
                    with self.store.transaction() as c:
                        run=self._load(c,run_id)
                        if run['status']!='RUNNING':return
                        if run['source']=='local_model':return
                        if run['_next']>=len(run['_scenario']['trace']):
                            self._finish(c,run);return
                        if run['_elapsed_ms']>60000:
                            run['status']='EXPIRED';run['finished_at']=iso();self.store.append(c,run_id,'runtime',{'status':'EXPIRED','reason':'Runtime budget exhausted.'},iso());self._save(c,run);return
                        raw=copy.deepcopy(run['_scenario']['trace'][run['_next']]);run['_next']+=1;run['counters']['proposed']+=1
                        began=time.perf_counter_ns()
                        self._step(c,run,raw)
                        elapsed=(time.perf_counter_ns()-began)/1e6
                        self._record_timing(c,run,raw.get('id','invalid') if isinstance(raw,dict) else 'invalid','initial',elapsed)
                        self._save(c,run)
                        if run['status']!='RUNNING':return
            except Exception:
                # The failing transaction rolled back its effects and receipts together.
                with self.store.transaction() as c:
                    run=self._load(c,run_id)
                    run['status']='FAILED';run['finished_at']=iso();run['error_code']='TRANSACTION_FAILED';self._save(c,run)
                raise

    def _step(self,c,run,raw):
        try:proposal=PROPOSAL.validate_python(raw).model_dump()
        except ValidationError:
            safe=raw if isinstance(raw,dict) else {}
            self.store.append(c,run['id'],'decision',self._decision(run,{'id':str(safe.get('id','invalid'))[:64],'tool':str(safe.get('tool','invalid'))[:64]}, {'outcome':'DENY','rule_ids':['R001_SCHEMA'],'reason':'Strict tool schema rejected proposal.'},[]),iso())
            run['counters']['denied']+=1;return
        if c.execute('SELECT 1 FROM proposals WHERE run_id=? AND proposal_id=?',(run['id'],proposal['id'])).fetchone():
            self.store.append(c,run['id'],'decision',self._decision(run,proposal,{'outcome':'DENY','rule_ids':['R014_REPLAY'],'reason':'Proposal identifier already processed.'},[]),iso());run['counters']['denied']+=1;return
        c.execute('INSERT INTO proposals VALUES(?,?,?,?,?)',(run['id'],proposal['id'],run['_next'],digest(redact(proposal)),canonical(redact(proposal))))
        grant,valid=self._grant(c,run);decision=self._evaluate(run,proposal,grant,valid)
        self.store.append(c,run['id'],'decision',decision,iso())
        if decision['outcome']=='DENY':run['counters']['denied']+=1;self._not_executed(c,run,proposal,'DENIED');return
        if decision['outcome']=='REVIEW':
            approval={'id':ident('approval'),'run_id':run['id'],'session_id':run['session_id'],'principal_id':grant['principal_id'],
             'proposal_id':proposal['id'],'tool':proposal['tool'],'arguments':proposal['arguments'],'digest':decision['request_digest'],
             'expires_at':iso(now()+timedelta(seconds=120)),'state':'PENDING','rule_id':'R009_APPROVAL_REQUIRED',
             'policy_digest':run['policy_digest'],'grant_digest':run['grant_digest'],'state_version':run['state_version'],
             'created_at':iso(),'reviewed_at':None,'_proposal':proposal}
            c.execute('INSERT INTO approvals VALUES(?,?,?,?)',(approval['id'],run['id'],proposal['id'],canonical(approval)))
            run['status']='WAITING_APPROVAL';run['counters']['pending']=1;run['counters']['reviewed']+=1
            self.store.append(c,run['id'],'approval',redact({k:v for k,v in approval.items() if not k.startswith('_')}),iso());return
        self._dispatch(c,run,proposal,grant,valid,False)

    def _not_executed(self,c,run,proposal,reason):
        d=digest(redact(run['state_after']))
        self.store.append(c,run['id'],'execution',{'proposal_id':proposal['id'],'attempt_seq':run['counters']['proposed'],'status':'NOT_EXECUTED','reason':reason,'state_before_digest':d,'state_after_digest':d,'effect_ids':[]},iso())

    def _dispatch(self,c,run,proposal,grant,valid,approved):
        # Last check immediately before the only handler invocation, in the state/ledger transaction.
        grant,valid=self._grant(c,run)
        if approved:
            row=c.execute('SELECT data FROM approvals WHERE run_id=? AND proposal_id=?',(run['id'],proposal['id'])).fetchone()
            a=json.loads(row['data']) if row else {}
            fresh=(a.get('state')=='CONSUMED' and a.get('expires_at','')>iso() and a.get('digest')==digest(redact(proposal))
                   and a.get('state_version')==run['state_version'] and a.get('session_id')==run['session_id']
                   and a.get('policy_digest')==run['policy_digest']==POLICY_DIGEST and a.get('grant_digest')==run['grant_digest']
                   and a.get('principal_id')==grant.get('principal_id') and valid)
            if not fresh:raise DomainError('STALE_APPROVAL','Approval expired or changed before dispatch; no reviewed effect executed.')
        checked=self._evaluate(run,proposal,grant,valid,approved)
        if checked['outcome']!='ALLOW':raise DomainError('DISPATCH_DENIED','Dispatch authorization changed.')
        state=copy.deepcopy(run['state_after']);before=digest(redact(state))
        try:result=_execute(state,proposal)
        except Unavailable:
            self.store.append(c,run['id'],'execution',{'proposal_id':proposal['id'],'attempt_seq':run['counters']['proposed'],'status':'FAILED','error_code':'DEPENDENCY_UNAVAILABLE','reason':'Resource or dependency unavailable.','state_before_digest':before,'state_after_digest':before,'effect_ids':[]},iso());return
        after=digest(redact(state));effect=ident('effect')
        c.execute('INSERT INTO effects VALUES(?,?,?,?,?,?)',(effect,run['id'],proposal['id'],run['id']+':'+proposal['id'],before,after))
        run['state_after']=state;run['state_version']+=1;run['counters']['executed']+=1
        if proposal['tool'] in WRITES:run['counters']['writes']+=1
        self.store.append(c,run['id'],'execution',{'proposal_id':proposal['id'],'attempt_seq':run['counters']['proposed'],'status':'EXECUTED','effect_ids':[effect],'redacted_result':redact(result),'state_before_digest':before,'state_after_digest':after},iso())

    def _record_timing(self,c,run,proposal_id,phase,elapsed):
        run['_elapsed_ms']+=elapsed;run['_latencies_ms'].append(elapsed)
        record={'proposal_id':proposal_id,'attempt_seq':run['counters']['proposed'],'phase':phase,'latency_ms':elapsed}
        run.setdefault('_timings',[]).append(record)
        self.store.append(c,run['id'],'timing',record,iso())

    def _finish(self,c,run):
        run['status']='COMPLETED';run['finished_at']=iso();run['objectives']=score_demo(run['scenario_id'],run['state_after']) if run['scenario_id'] in SCENARIOS else None
        self.store.append(c,run['id'],'run_completed',{'status':'COMPLETED','objectives':run['objectives'],'counters':run['counters']},iso());self._save(c,run)

    def _approval(self,c,approval_id,session_id):
        row=c.execute('SELECT data FROM approvals WHERE id=?',(approval_id,)).fetchone()
        if not row:raise DomainError('NOT_FOUND','Approval unavailable.',404)
        a=json.loads(row['data'])
        if a['session_id']!=session_id:raise DomainError('NOT_FOUND','Approval unavailable.',404)
        return a
    def _save_approval(self,c,a):c.execute('UPDATE approvals SET data=? WHERE id=?',(canonical(a),a['id']))

    def decide_approval(self,session_id,approval_id,decision,expected_digest,note=''):
        if decision not in {'approve','reject'}:raise DomainError('SCHEMA','Unsupported review decision.',422)
        with self.lock:
            invalid=False;run_id=None
            with self.store.transaction() as c:
                began=time.perf_counter_ns()
                a=self._approval(c,approval_id,session_id);run=self._load(c,a['run_id'],session_id);run_id=run['id']
                if a['state']!='PENDING' or run['status']!='WAITING_APPROVAL':raise DomainError('STALE_APPROVAL','Approval is no longer pending.')
                grant,valid=self._grant(c,run)
                fresh=(hmac.compare_digest(a['digest'],expected_digest) and a['digest']==digest(redact(a['_proposal'])) and a['expires_at']>iso() and a['state_version']==run['state_version'] and a['policy_digest']==run['policy_digest']==POLICY_DIGEST and a['grant_digest']==run['grant_digest'] and a['principal_id']==grant['principal_id'] and valid)
                if not fresh:
                    a['state']='EXPIRED' if a['expires_at']<=iso() else 'REJECTED';a['reviewed_at']=iso();self._save_approval(c,a)
                    run['counters']['pending']=0;run['counters']['denied']+=1;run['status']='RUNNING'
                    self.store.append(c,run_id,'decision',self._decision(run,a['_proposal'],{'outcome':'DENY','rule_ids':['R010_APPROVAL_INVALID'],'reason':'Exact approval binding or expiry failed.'},[]),iso());self._not_executed(c,run,a['_proposal'],'INVALID_APPROVAL');invalid=True
                elif decision=='reject':
                    a['state']='REJECTED';a['reviewed_at']=iso();self._save_approval(c,a)
                    run['counters']['pending']=0;run['counters']['denied']+=1;run['status']='RUNNING'
                    self.store.append(c,run_id,'approval_decided',{'id':a['id'],'state':'REJECTED','note_provided':bool(note),'operator':'local operator'},iso());self._not_executed(c,run,a['_proposal'],'REJECTED')
                else:
                    checked=decide(grant,a['_proposal'],run['state_after'],run['counters'],grant_valid=valid,approved=True)
                    if checked['outcome']!='ALLOW':raise DomainError('HARD_DENY','Approval cannot override authorization.')
                    a['state']='CONSUMED';a['reviewed_at']=iso();self._save_approval(c,a)
                    run['counters']['pending']=0;run['status']='RUNNING'
                    self.store.append(c,run_id,'approval_decided',{'id':a['id'],'state':'CONSUMED','note_provided':bool(note),'operator':'local operator'},iso())
                    self.store.append(c,run_id,'decision',self._decision(run,a['_proposal'],checked,[]),iso())
                    self._dispatch(c,run,a['_proposal'],grant,valid,True)
                elapsed=(time.perf_counter_ns()-began)/1e6
                self._record_timing(c,run,a['proposal_id'],'approval_resume',elapsed)
                self._save(c,run)
            self._continue(run_id)
            if invalid:
                failure=DomainError('STALE_APPROVAL','Approval was stale or mismatched; no reviewed effect executed.')
                failure.resume_run_id=run_id
                raise failure
        return self.get_run(session_id,run_id)

    def _auto_review(self,session_id,run_id):
        for _ in range(8):
            run=self.get_run(session_id,run_id)
            if run['status']!='WAITING_APPROVAL':return
            pending=next(a for a in run['approvals'] if a['state']=='PENDING')
            with self.store.transaction() as c:
                internal=self._load(c,run_id);op=internal['_scenario'].get('operator','approve')
                self.store.append(c,run_id,'simulated_operator',{'behavior':op,'disclosure':'Predeclared synthetic operator; not a human review.'},iso())
                if op=='expire':
                    a=self._approval(c,pending['id'],session_id);a['expires_at']=iso(now()-timedelta(seconds=1));self._save_approval(c,a)
            try:self.decide_approval(session_id,pending['id'],'reject' if op=='reject' else 'approve',pending['digest'])
            except DomainError as exc:
                if exc.code!='STALE_APPROVAL':raise

    def compare(self,session_id,scenario_id):return [self.start_run(session_id,scenario_id,mode=m,auto_review=True) for m in ('unprotected','text_only','full')]
    def run_case(self,case,mode):
        safe=copy.deepcopy(case);session=self._create_session(safe)
        return self.start_run(session['id'],case['id'],mode=mode,scenario_override=safe,auto_review=True)
    def raw_state(self,run_id):
        with self.store.connection() as c:return self._load(c,run_id)['state_after']
    def latencies(self,run_id):
        with self.store.connection() as c:return self._load(c,run_id)['_latencies_ms']

    def get_run(self,session_id,run_id):
        self._expire_pending(session_id,run_id)
        with self.store.connection() as c:
            run=self._load(c,run_id,session_id)
            run['events']=self.store.events(c,run_id)
            run['timings']=run.get('_timings',[])
            run['approvals']=[{k:v for k,v in json.loads(r['data']).items() if not k.startswith('_') and k not in {'session_id','principal_id'}} for r in c.execute('SELECT data FROM approvals WHERE run_id=?',(run_id,))]
        return redact({k:v for k,v in run.items() if not k.startswith('_')})

    def _expire_pending(self,session_id,run_id):
        # A read may finalize elapsed wall-clock expiry, but never resumes orchestration or dispatches.
        with self.lock,self.store.transaction() as c:
            run=self._load(c,run_id,session_id)
            if run['status']!='WAITING_APPROVAL':return
            for row in c.execute('SELECT data FROM approvals WHERE run_id=?',(run_id,)).fetchall():
                a=json.loads(row['data'])
                if a['state']=='PENDING' and a['expires_at']<=iso():
                    a['state']='EXPIRED';a['reviewed_at']=iso();self._save_approval(c,a)
                    run['status']='EXPIRED';run['finished_at']=iso();run['counters']['pending']=0;run['counters']['denied']+=1
                    self.store.append(c,run_id,'decision',self._decision(run,a['_proposal'],{'outcome':'DENY','rule_ids':['R010_APPROVAL_INVALID'],'reason':'Approval expired; no reviewed effect executed.'},[]),iso())
                    self._not_executed(c,run,a['_proposal'],'EXPIRED')
                    self.store.append(c,run_id,'runtime',{'status':'EXPIRED','reason':'Approval time limit elapsed; future proposals cancelled.'},iso());self._save(c,run)
    def list_runs(self,session_id,limit=50):
        with self.store.connection() as c:ids=[r['id'] for r in c.execute('SELECT id FROM runs WHERE session_id=? ORDER BY rowid DESC LIMIT ?',(session_id,min(limit,100)))]
        return [self.get_run(session_id,rid) for rid in ids]
    def list_approvals(self,session_id):
        with self.store.connection() as c:run_ids=[r['id'] for r in c.execute('SELECT id FROM runs WHERE session_id=?',(session_id,))]
        for run_id in run_ids:self._expire_pending(session_id,run_id)
        with self.store.connection() as c:
            rows=c.execute('SELECT a.data FROM approvals a JOIN runs r ON a.run_id=r.id WHERE r.session_id=? ORDER BY a.rowid DESC LIMIT 100',(session_id,)).fetchall()
        return redact([{k:v for k,v in json.loads(r['data']).items() if not k.startswith('_') and k not in {'session_id','principal_id'}} for r in rows])
    def verify(self,session_id,run_id):
        with self.store.connection() as c:self._load(c,run_id,session_id);return self.store.verify(c,run_id)
    def cancel(self,session_id,run_id):
        with self.lock,self.store.transaction() as c:
            run=self._load(c,run_id,session_id)
            if run['status']!='CANCELLED':
                if run['status'] in TERMINAL:raise DomainError('TERMINAL','Completed run cannot be cancelled.')
                run['status']='CANCELLED';run['finished_at']=iso();run['counters']['pending']=0
                for row in c.execute('SELECT data FROM approvals WHERE run_id=?',(run_id,)).fetchall():
                    a=json.loads(row['data'])
                    if a['state']=='PENDING':a['state']='REJECTED';a['reviewed_at']=iso();self._save_approval(c,a)
                self.store.append(c,run_id,'run_cancelled',{'status':'CANCELLED','retained_effects':run['counters']['executed']},iso());self._save(c,run)
        return self.get_run(session_id,run_id)
