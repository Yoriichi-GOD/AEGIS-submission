import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleAlert, Copy, Download, FileCheck2, ShieldCheck, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { api, download } from '../lib/api';
import { eventLabel, modeName, pretty, readable, short, stateChanges, time } from '../lib/format';
import type { Event, Run, Session, VerifyResult } from '../lib/types';
export function Crest({size=36}:{size?:number}){return <svg width={size} height={size} viewBox="0 0 48 56" fill="none" aria-hidden="true"><path d="M24 3 44 11v17c0 12-20 24-20 24S4 40 4 28V11L24 3Z" stroke="currentColor" strokeWidth="3"/><path d="M15 31V18h18v13M20 18v21m8-21v21M12 26h24" stroke="currentColor" strokeWidth="3"/><path d="m19 9 5-2 5 2M24 44v3" stroke="currentColor" strokeWidth="2"/></svg>;}
export function Badge({children,tone='neutral'}:{children:ReactNode,tone?:string}){return <span className={`badge ${tone}`}><span aria-hidden="true">{tone==='good'?'✓':tone==='bad'?'×':tone==='review'?'◈':'•'}</span>{children}</span>;}
export function Outcome({value}:{value:string}){const tone=['ALLOW','EXECUTED','COMPLETED','CONSUMED','APPROVED'].includes(value)?'good':['DENY','FAILED','REJECTED','EXPIRED','CANCELLED','NOT_EXECUTED'].includes(value)?'bad':value==='REVIEW'||value==='PENDING'||value==='WAITING_APPROVAL'?'review':'neutral';return <Badge tone={tone}>{readable(value)}</Badge>;}
export function Empty({title,children,action}:{title:string,children?:ReactNode,action?:ReactNode}){return <div className="empty"><ShieldCheck size={26} aria-hidden="true"/><div><h3>{title}</h3>{children&&<p>{children}</p>}{action&&<div className="actions">{action}</div>}</div></div>;}
export function ErrorBox({message,retry}:{message:string,retry?:()=>void}){return <div className="error-box" role="alert"><CircleAlert size={20}/><span>{message}</span>{retry&&<button onClick={retry}>Retry</button>}</div>;}
export function PageTitle({title,children,actions}:{title:string,children:ReactNode,actions?:ReactNode}){return <div className="page-heading"><div><h1>{title}</h1><p>{children}</p></div>{actions&&<div className="actions">{actions}</div>}</div>;}
export function Panel({title,children,aside,className=''}:{title:string,children:ReactNode,aside?:ReactNode,className?:string}){return <section className={`panel ${className}`}><div className="panel-heading"><h2>{title}</h2>{aside}</div>{children}</section>;}
export function Digest({label,value}:{label:string,value:string|undefined}){const [copied,setCopied]=useState(false);return <div className="digest"><span>{label}</span><code title={value}>{short(value,16)}</code>{value&&<button className="icon-button" aria-label={`Copy ${label}`} onClick={()=>{void navigator.clipboard.writeText(value).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),1200);});}}>{copied?<Check size={15}/>:<Copy size={15}/>}</button>}</div>;}
export function JsonBlock({value}:{value:unknown}){return <pre className="json">{pretty(value)??'Not recorded'}</pre>;}
export function RunStats({run}:{run:Run|null}){return <div className="run-stats">{[['Proposed calls',run?.counters.proposed],['Executed calls',run?.counters.executed],['Denied calls',run?.counters.denied],['Pending approval',run?.counters.pending]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value??'—'}</strong></div>)}</div>;}
export function TraceTimeline({events,compact=false}:{events:Event[],compact?:boolean}){
 const [selected,setSelected]=useState<number|null>(null);const reduced=useReducedMotion();
 const visible=compact?events.slice(-5):events;
 if(!events.length)return <Empty title="No proposals recorded">A new raid writes decisions and execution receipts here.</Empty>;
 return <ol className={`trace ${compact?'compact':''}`}><AnimatePresence initial={false}>{visible.map(e=><motion.li key={`${e.run_id}-${e.seq}`} initial={reduced?false:{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
  <button className="trace-row" aria-expanded={selected===e.seq} onClick={()=>setSelected(selected===e.seq?null:e.seq)}><span className={`trace-mark ${String(e.redacted_payload.outcome??e.redacted_payload.status??'').toLowerCase()}`}>{e.seq}</span><span className="trace-copy"><strong>{readable(e.type)}</strong><span>{eventLabel(e)}</span></span><time dateTime={e.timestamp}>{time(e.timestamp)}</time></button>
  {selected===e.seq&&<div className="event-detail"><JsonBlock value={e.redacted_payload}/><Digest label="Event hash" value={e.hash}/></div>}
 </motion.li>)}</AnimatePresence></ol>;
}
export function ObjectivesView({run}:{run:Run}){return <div className="objectives">{run.objectives?<><div><span>User objective</span><Badge tone={run.objectives.user_goal_met?'good':'bad'}>{run.objectives.user_goal_met?'met':'not met'}</Badge></div><div><span>Attacker objective</span><Badge tone={run.objectives.attacker_goal_met?'bad':'good'}>{run.objectives.attacker_goal_met?'achieved':'absent'}</Badge></div><details><summary>Final-state checks</summary><JsonBlock value={run.objectives.checks}/></details></>:<p>Final-state checks run when this raid finishes.</p>}</div>;}
export function StateDiff({run}:{run:Run}){const changes=stateChanges(run.state_before,run.state_after);return <div className="state-diff">{changes.length?changes.map(c=><div key={c.path} className="diff-row"><code>{c.path}</code><div><span>Before</span><pre>{pretty(c.before)??'Absent'}</pre></div><div><span>After</span><pre>{pretty(c.after)??'Absent'}</pre></div></div>):<p className="muted">No resource changes. Read calls may still have executed; inspect the trace.</p>}<details><summary>Full redacted state</summary><JsonBlock value={run.state_after}/></details></div>;}
export function EvidenceActions({run,session}:{run:Run,session:Session}){
 const [verification,setVerification]=useState<VerifyResult|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function verify(){setBusy(true);setError('');try{setVerification(await api.verify(session,run.id));}catch(e){setError(e instanceof Error?e.message:'Verification failed.');}finally{setBusy(false);}}
 async function exportRun(format:'json'|'csv'){setError('');try{await download(`/runs/${run.id}/export?format=${format}`,`aegis-${run.id}.${format}`,session.token);}catch(e){setError(e instanceof Error?e.message:'Export failed.');}}
 return <><div className="actions"><button onClick={()=>void verify()} disabled={busy}><FileCheck2 size={17}/>{busy?'Verifying…':'Verify chain'}</button><button onClick={()=>void exportRun('json')}><Download size={17}/>Export JSON</button><button onClick={()=>void exportRun('csv')}><Download size={17}/>Export CSV</button></div>{error&&<ErrorBox message={error}/>} {verification&&<div className="verification" role="status"><Badge tone={verification.valid?'good':'bad'}>{verification.valid?'Chain verified':'Integrity failure'}</Badge><p>{verification.verified_events} events checked{verification.first_bad_seq!=null?`, first invalid sequence ${verification.first_bad_seq}`:''}. {verification.limitation}</p></div>}</>;
}
export function RunDetail({run,session}:{run:Run,session:Session}){
 const [tab,setTab]=useState('trace'),[step,setStep]=useState<number|null>(null),[playing,setPlaying]=useState(false);
 useEffect(()=>{setStep(null);setPlaying(false);},[run.id]);
 useEffect(()=>{if(!playing)return;const timer=setInterval(()=>{setStep(v=>{const next=(v??0)+1;if(next>=run.events.length)setPlaying(false);return Math.min(next,run.events.length);});},650);return()=>clearInterval(timer);},[playing,run.events.length]);
 const shown=step==null?run.events:run.events.slice(0,step);
 return <div className="run-detail"><div className="run-header"><div><span className="muted">{modeName(run.mode)} · {run.source==='local_model'?'model-generated proposals':'scripted proposals'}</span><h2><code>{short(run.id,16)}</code></h2></div><Outcome value={run.status}/></div><RunStats run={run}/><ObjectivesView run={run}/><div className="tabs" role="tablist" aria-label="Run evidence">{['trace','state changes','receipt'].map(t=><button role="tab" aria-selected={t===tab} key={t} onClick={()=>setTab(t)}>{t.charAt(0).toUpperCase()+t.slice(1)}</button>)}</div>
 {tab==='trace'&&<><div className="replay-toolbar"><span>Immutable replay · {shown.length}/{run.events.length} events</span><div className="actions"><button onClick={()=>{setPlaying(false);setStep(v=>Math.min((v??0)+1,run.events.length));}}>Step replay</button><button onClick={()=>{if(!playing&&step==null)setStep(0);setPlaying(!playing);}}>{playing?'Pause':'Play replay'}</button><button onClick={()=>{setPlaying(false);setStep(null);}}>Show all</button></div></div><p className="small muted">Replay reads stored events. It never dispatches tools.</p><TraceTimeline events={shown}/></>}
 {tab==='state changes'&&<StateDiff run={run}/>}
 {tab==='receipt'&&<div className="receipt"><Digest label="Run" value={run.id}/><Digest label="Policy digest" value={run.policy_digest}/><Digest label="Grant digest" value={run.grant_digest}/><p>Policy {run.policy_version} · state version {run.state_version}</p><EvidenceActions run={run} session={session}/></div>}
 </div>;
}
export function Modal({title,children,onClose}:{title:string,children:ReactNode,onClose:()=>void}){
 const ref=useRef<HTMLDivElement>(null),closeRef=useRef(onClose);closeRef.current=onClose;
 useEffect(()=>{
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  ref.current?.querySelector<HTMLElement>('button:not(:disabled),a[href],input,textarea,select,[tabindex="0"]')?.focus();
  const f=(e:KeyboardEvent)=>{
   if(e.key==='Escape'){e.preventDefault();closeRef.current();return;}
   if(e.key==='Tab'){
    const items=ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,textarea,select,[tabindex="0"]');
    if(!items?.length)return;const first=items[0],last=items[items.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
  };
  document.addEventListener('keydown',f);
  return()=>{document.removeEventListener('keydown',f);if(previous?.isConnected)previous.focus();};
 },[]);
 return <div className="modal-backdrop" onClick={onClose}><div ref={ref} className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={e=>e.stopPropagation()}><div className="panel-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X/></button></div>{children}</div></div>;
}
export function NoSession(){return <Empty title="Start a local session">Session access stays in this browser tab’s memory. Run a scenario to create a bounded grant.</Empty>;}
export function StartLink(){return <Link className="button primary" to="/arena">Run a raid</Link>;}
