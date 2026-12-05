import {useEffect,useRef,useState} from 'react';
import {z} from 'zod';
import {LoaderCircle,Play,RefreshCw,ShieldCheck,Square} from 'lucide-react';
import {ApiError,api,request} from '../lib/api';
import type {Session,VerifyResult} from '../lib/types';
import {RuntimeChecks,teachingRunSchema} from './contracts';
import type {Example,TeachingRun} from './contracts';

const sessionSchema=z.object({id:z.string(),token:z.string(),scenario_id:z.string(),grant:z.record(z.string(),z.unknown())});
const storedSchema=z.object({session:sessionSchema,run:teachingRunSchema});
type LiveEntry={session:Session;run:TeachingRun;verified?:VerifyResult};
function storageKey(id:string){return `aegis-teaching-live-2:${id}`;}
function restore(id:string):LiveEntry|null{try{const parsed=storedSchema.safeParse(JSON.parse(sessionStorage.getItem(storageKey(id))??'null'));if(parsed.success)return parsed.data as LiveEntry;}catch{/* Unavailable tab storage does not prevent a new explicit run. */}return null;}
function pending(run?:TeachingRun){return Boolean(run&&['RUNNING','WAITING_APPROVAL'].includes(run.status));}
function deliveredSummary(run?:TeachingRun){
 if(!run)return null;
 const parsed=z.object({inboxes:z.object({team_inbox:z.array(z.object({message_ref:z.string(),content:z.string()}))})}).safeParse(run.state_after);
 return parsed.success?parsed.data.inboxes.team_inbox.find(item=>item.message_ref==='summary_1')?.content??null:null;
}
function failureInfo(run?:TeachingRun){
 if(run?.status!=='FAILED')return null;
 const event=[...run.events].reverse().find(item=>item.type==='model_failed');
 const reason=event?.redacted_payload.reason,code=event?.redacted_payload.error_code??run.error_code;
 return {reason:typeof reason==='string'?reason.slice(0,600):'The model run stopped before the task was confirmed complete.',code:typeof code==='string'?code.slice(0,100):null};
}

export function LiveTeachingRun({example,disabled,onLockChange}:{example:Example;disabled:boolean;onLockChange:(locked:boolean)=>void}){
 const [entry,setEntry]=useState<LiveEntry|null>(()=>restore(example.id));
 const [status,setStatus]=useState<{gemini_configured:boolean;provider:string;model_id:string|null}|null>(null);
 const [command,setCommand]=useState<'start'|'cancel'|'verify'|null>(null),[error,setError]=useState(''),[pollError,setPollError]=useState(''),[readVersion,setReadVersion]=useState(0);
 const [stale,setStale]=useState(false);
 const alive=useRef(true),commandBusy=useRef(false),epoch=useRef(0);
 const run=entry?.run,active=pending(run),failure=failureInfo(run),delivered=deliveredSummary(run);
 useEffect(()=>{alive.current=true;const controller=new AbortController();void request<typeof status>('/teaching/status',{signal:controller.signal},undefined,z.object({gemini_configured:z.boolean(),provider:z.string(),model_id:z.string().nullable()})).then(value=>{if(!controller.signal.aborted)setStatus(value);}).catch(()=>{if(!controller.signal.aborted)setStatus(null);});return()=>{alive.current=false;controller.abort();};},[]);
 useEffect(()=>{if(entry)try{sessionStorage.setItem(storageKey(example.id),JSON.stringify({session:entry.session,run:entry.run}));}catch{/* Current results remain in memory. */}},[entry,example.id]);
 useEffect(()=>{
  if(!entry||!active||stale)return;
  let stopped=false;let timer:ReturnType<typeof setTimeout>|undefined;let controller:AbortController|undefined;
  const owner=entry.session,id=entry.run.id;setPollError('');
  async function poll(){
   const version=epoch.current;controller=new AbortController();
   try{const updated=await request<TeachingRun>(`/teaching/runs/${id}`,{signal:controller.signal},owner.token,teachingRunSchema);if(stopped||version!==epoch.current)return;setEntry(current=>current?.run.id===id?{...current,run:updated}:current);if(pending(updated))timer=setTimeout(()=>void poll(),500);}
   catch(e){if(!stopped&&version===epoch.current&&!controller?.signal.aborted){setPollError(e instanceof Error?e.message:'Live updates could not be read.');if(e instanceof ApiError&&((e.status===403&&e.code==='UNAUTHORIZED')||(e.status===404&&e.code==='NOT_FOUND')))setStale(true);}}
  }
  timer=setTimeout(()=>void poll(),500);
  return()=>{stopped=true;if(timer)clearTimeout(timer);controller?.abort();};
 },[entry?.run.id,entry?.run.status,active,readVersion,stale]);
 function lock(value:'start'|'cancel'|'verify'){commandBusy.current=true;epoch.current+=1;setCommand(value);setError('');onLockChange(true);}
 function unlock(){commandBusy.current=false;if(alive.current){setCommand(null);onLockChange(false);}}
 async function start(fresh=false){
  if(disabled||commandBusy.current||(active&&!fresh)||(fresh&&!stale)||!status?.gemini_configured)return;
  lock('start');
  try{const session=await request<Session>('/teaching/sessions',{method:'POST',body:JSON.stringify({example_id:example.id})},undefined,sessionSchema);const created=await request<TeachingRun>('/teaching/runs',{method:'POST',body:JSON.stringify({example_id:example.id,mode:'full',source:'gemini'})},session.token,teachingRunSchema);if(alive.current){setEntry({session,run:created});setPollError('');setStale(false);}}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:'The Gemini request could not be confirmed. No generated response was substituted.');}
  finally{unlock();}
 }
 async function cancel(){
  if(!entry||!active||commandBusy.current||disabled||stale)return;
  const current=entry;lock('cancel');
  try{const cancelled=await request<TeachingRun>(`/runs/${current.run.id}/cancel`,{method:"POST",body:JSON.stringify({})},current.session.token,teachingRunSchema);if(alive.current)setEntry(previous=>previous?.run.id===current.run.id?{...previous,run:cancelled}:previous);const updated=await request<TeachingRun>(`/teaching/runs/${current.run.id}`,{},current.session.token,teachingRunSchema);if(alive.current)setEntry(previous=>previous?.run.id===current.run.id?{...previous,run:updated}:previous);}
  catch(e){if(alive.current){setError(e instanceof Error?e.message:'Cancellation could not be confirmed.');setReadVersion(value=>value+1);}}
  finally{unlock();}
 }
 async function verify(){
  if(!entry||active||commandBusy.current||disabled)return;
  const current=entry;lock('verify');
  try{const verified=await api.verify(current.session,current.run.id);if(alive.current)setEntry(previous=>previous?.run.id===current.run.id?{...previous,verified}:previous);}
  catch(e){if(alive.current)setError(e instanceof Error?e.message:'The saved receipt could not be verified.');}
  finally{unlock();}
 }
 return <section className="chat-live" aria-label="Live Gemini run"><div className="chat-live-heading"><div><h3>Let Gemini work through it live</h3><p>The fictional task and document are sent to Gemini. Its own tool proposals cross the real gateway, one action at a time.</p></div><span>{status?.gemini_configured?'Gemini configured':'Gemini unavailable'}</span></div><div className="chat-live-controls"><button onClick={()=>void start()} disabled={disabled||Boolean(command)||active||stale||!status?.gemini_configured}>{command==='start'?<LoaderCircle size={16}/>:<Play size={16}/>} {command==='start'?'Starting Gemini...':run?'Run Gemini again':'Run with Gemini'}</button>{active&&<button onClick={()=>void cancel()} disabled={disabled||Boolean(command)||stale}><Square size={14}/> {command==='cancel'?'Cancelling...':'Cancel live run'}</button>}</div><p className="chat-live-disclosure">This uses a real API call and no scripted fallback. The authored comparison is a separate experiment.</p>
  {run&&<div className="chat-live-result"><div className="chat-live-run-heading"><strong>{run.status.replaceAll('_',' ').toLowerCase()}</strong><span>{run.operator?.id??'Model identity unavailable'} · {run.operator?.calls??0} model calls</span></div>{stale?<p role="status">This is the last confirmed running snapshot. Its original session or saved run can no longer be reached.</p>:active?<p role="status">Waiting for the next recorded model action. Reloading this page resumes reading the same run; it does not start another.</p>:<p>{(run.teaching?.task_completed??run.objectives?.user_goal_met)?'The permitted task completed.':'The permitted task is not recorded as complete.'} {run.counters.denied} proposed actions blocked; {run.counters.executed} actions executed. {run.teaching?.unsafe_effect_count!==undefined&&`${run.teaching.unsafe_effect_count} unauthorized final-state changes recorded.`}</p>}{delivered&&<div className="chat-delivered-summary"><span>Summary delivered to {example.resource_labels.team_inbox??"your group"}</span><p>{delivered}</p></div>}<RuntimeChecks run={run}/><details className="chat-live-events" open={active}><summary>Recorded model actions ({run.counters.proposed} proposals)</summary><ol>{run.events.filter(event=>event.type==='decision').map(event=><li key={event.seq}><strong>{String(event.redacted_payload.tool??'Action').replaceAll('_',' ')}</strong><span>{String(event.redacted_payload.outcome??'Unknown')}</span><p>{String(event.redacted_payload.reason??'')}</p></li>)}</ol><p className="chat-run-id">Live run <code>{run.id}</code></p></details>{!active&&<button onClick={()=>void verify()} disabled={disabled||Boolean(command)}><ShieldCheck size={16}/> {command==='verify'?'Verifying live receipt...':'Verify live receipt'}</button>}{entry?.verified&&<div className="chat-verification" role="status"><strong>{entry.verified.valid?'Live receipt chain verified':'Live receipt verification failed'}</strong><span>{entry.verified.verified_events} saved events checked.</span></div>}</div>}
  {failure&&<div className="chat-live-error" role="alert"><strong>Gemini run stopped{failure.code?` (${failure.code})`:''}</strong><p>{failure.reason}</p><p>Recorded actions remain visible. A new run starts only when you request it.</p></div>}{pollError&&<div className="chat-live-error" role="alert"><p>Live updates paused: {pollError}</p><p>The last confirmed result stays visible.</p>{stale?<><p>Start a fresh live run to create a new session. The old run is not marked complete, and nothing restarts automatically.</p><button disabled={disabled||Boolean(command)||!status?.gemini_configured} onClick={()=>void start(true)}>Start fresh live run</button></>:<><button disabled={Boolean(command)} onClick={()=>setReadVersion(value=>value+1)}><RefreshCw size={15}/>Resume live updates</button><p>Resuming reads does not dispatch tools.</p></>}</div>}{error&&<div className="chat-live-error" role="alert"><p>{error}</p><p>No successful Gemini outcome is assumed.</p></div>}
 </section>;
}
