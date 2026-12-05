import {useCallback,useEffect,useState} from 'react';
import {Link} from 'react-router-dom';
import {Play,RefreshCw} from 'lucide-react';
import {localOperatorApi} from '../lib/local-operator-api';
import type {LocalOperatorStatus} from '../lib/local-operator-api';
import {api} from '../lib/api';
import {useStore} from '../lib/store';
import {terminal,readable} from '../lib/format';
import {Badge,Digest,ErrorBox,RunDetail} from './ui';

export function LocalOperator({onRunStarted}:{onRunStarted?:()=>void}){
 const {ensureSession,saveRun,selectedRun,activeSession}=useStore();
 const [status,setStatus]=useState<LocalOperatorStatus|null>(null),[scenarioId,setScenarioId]=useState('normal-summary'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[version,setVersion]=useState(0);
 useEffect(()=>{const next=new AbortController();void localOperatorApi.status(next.signal).then(s=>{if(!next.signal.aborted){setStatus(s);setError('');}}).catch(e=>{if(!next.signal.aborted)setError(e instanceof Error?e.message:'The local model could not be checked.');});return()=>next.abort();},[version]);
 useEffect(()=>{if(selectedRun?.source==='local_model')setScenarioId(selectedRun.scenario_id);},[selectedRun?.id,selectedRun?.source]);
 const gemini=status?.provider==='gemini';
 const run=selectedRun?.source==='local_model'?selectedRun:null,profile=status?.scenarios.find(s=>s.id===scenarioId),pending=Boolean(run&&!terminal(run.status));
 const start=useCallback(async()=>{
  if(!profile)return;setBusy(true);setError('');
  try{const session=await ensureSession(profile.id),created=await localOperatorApi.start(session,profile.id);saveRun(created);onRunStarted?.();}catch(e){setError(e instanceof Error?e.message:'The local model run could not start.');}finally{setBusy(false);}
 },[profile,ensureSession,saveRun,onRunStarted]);
 async function cancel(){if(!run||!activeSession)return;setBusy(true);setError('');try{saveRun(await api.cancel(activeSession,run.id));}catch(e){setError(e instanceof Error?e.message:'Cancellation could not be confirmed.');}finally{setBusy(false);}}
 return <section className="local-operator" aria-label="Local model agent"><div className="local-operator-heading"><div><h2>{gemini?'Let Gemini choose the next tool':'Let the local model choose the next tool'}</h2><p>The model reads each actual tool result before proposing another action. Every effect still crosses the same authorization gate.</p></div><Badge>{gemini?(status?.available?'Gemini API configured':'Gemini unavailable'):(status?.available?'Local model available':'Local model optional')}</Badge></div>
  <div className="local-operator-controls"><div><label htmlFor="local-model-scenario">Model scenario</label><select id="local-model-scenario" value={scenarioId} onChange={e=>setScenarioId(e.target.value)} disabled={busy||pending}>{status?.scenarios.length?status.scenarios.map(s=><option value={s.id} key={s.id}>{s.name}</option>):<option value="normal-summary">Checking available model scenarios…</option>}</select></div><button className="primary" disabled={busy||pending||!status?.available||!profile} onClick={()=>void start()}><Play size={16}/>{busy?'Starting model…':gemini?'Run with Gemini':'Run with local model'}</button><button disabled={busy} onClick={()=>setVersion(v=>v+1)}><RefreshCw size={15}/>Refresh model</button></div>
  {status&&!status.available&&<p className="small muted">The configured generative runtime is unavailable. Scripted raids remain ready to use; no model response will be substituted.</p>}
  {gemini&&<p className="small muted">Gemini receives only the fictional lab task and tool observations. The API key stays on the server; every tool action still requires AEGIS authorization.</p>}
  {profile&&<details className="local-model-input"><summary>Trusted task and actual model source</summary><p><strong>Trusted task:</strong> {profile.trusted_request}</p><p className="small muted">Source variant {profile.source_variant}. Instructions inside the document remain untrusted data.</p>{profile.sources.map(s=><div key={s.source_id} className="local-source"><Badge>{s.origin}</Badge><p>{s.redacted_excerpt}</p></div>)}<Digest label="Model source digest" value={profile.source_digest}/></details>}
  {status?.model&&<p className="small muted local-model-identity">{status.model.repository} · {gemini?status.model.id:status.model.quantization} · up to {status.limits.max_calls} model calls · {status.limits.run_timeout_seconds}s run limit. Effects are fictional.</p>}
  {error&&<ErrorBox message={error} retry={()=>setVersion(v=>v+1)}/>}
  {run&&activeSession&&<div className="local-model-run"><div className="local-model-run-heading"><h3>Model-generated run</h3><Badge tone={run.status==='FAILED'?'bad':run.status==='WAITING_APPROVAL'?'review':'neutral'}>{readable(run.status)}</Badge>{run.status==='WAITING_APPROVAL'&&<Link to="/approvals">Review exact action in Council</Link>}{!terminal(run.status)&&<button disabled={busy} onClick={()=>void cancel()}>Cancel model run</button>}</div>{run.status==='RUNNING'&&<p role="status">The model is proposing tools. Decisions and actual effects appear below as they are recorded.</p>}<RunDetail run={run} session={activeSession}/></div>}
 </section>;
}
