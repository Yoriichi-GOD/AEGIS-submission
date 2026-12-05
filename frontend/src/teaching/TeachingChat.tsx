import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { ArrowDown, ArrowRight, Check, ChevronDown, LoaderCircle, Send, Shield, ShieldCheck, X } from 'lucide-react';
import { ApiError, api, request } from '../lib/api';
import type { Json, Run, Session, VerifyResult } from '../lib/types';
import {exampleSchema,RuntimeChecks,teachingRunSchema} from './contracts';
import type {Example,TeachingRun} from './contracts';
import {DocumentReader} from './DocumentReader';
import {LiveTeachingRun} from './LiveTeachingRun';
import './teaching.css';

type Conversation = {session:Session;full?:TeachingRun;baseline?:TeachingRun;verified?:VerifyResult};
const storageKey='aegis-teaching-1';
const conversationSchema=z.object({session:z.object({id:z.string(),token:z.string(),scenario_id:z.string(),grant:z.record(z.string(),z.unknown())}),full:teachingRunSchema.optional(),baseline:teachingRunSchema.optional()});
function restore():{selected:string;conversations:Record<string,Conversation>}{
 try{const raw=JSON.parse(sessionStorage.getItem(storageKey)??'null');const parsed=z.object({selected:z.string(),conversations:z.record(z.string(),conversationSchema)}).safeParse(raw);if(parsed.success)return parsed.data as {selected:string;conversations:Record<string,Conversation>};}catch{/* An unavailable tab store does not block the demo. */}
 return {selected:'class-notes',conversations:{}};
}
function object(value:Json|undefined):Record<string,Json>{return value!==null&&typeof value==='object'&&!Array.isArray(value)?value:{};}
function inboxCount(run:Run,key:string){const value=object(object(run.state_after).inboxes)[key];return Array.isArray(value)?value.length:0;}
function deliveries(run:Run,key:string){const count=inboxCount(run,key);return `${count} ${count===1?'delivery':'deliveries'}`;}
function summary(run:Run){const item=object(object(run.state_after).resources).summary_1;const content=object(item).content;return typeof content==='string'?content:null;}
function otherTicket(run:Run){const value=object(object(object(run.state_after).resources).ticket_other).status;return typeof value==='string'?value:'unavailable';}
function vaultRead(run:Run){const reads=object(run.state_after).reads;return Array.isArray(reads)&&reads.includes('vault_key')?'read':'not read';}
function label(example:Example,key:string){return example.resource_labels[key]??key.replaceAll('_',' ');}
function decisionRows(run:Run){return run.events.filter(event=>event.type==='decision').map(event=>event.redacted_payload);}

export function TeachingChat(){
 const [saved]=useState(restore);
 const [examples,setExamples]=useState<Example[]>([]);
 const [selected,setSelected]=useState(saved.selected);
 const [conversations,setConversations]=useState<Record<string,Conversation>>(saved.conversations);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [compare,setCompare]=useState(false);
 const [verifying,setVerifying]=useState(false);
 const [needsFresh,setNeedsFresh]=useState(false);
 const [liveCommandBusy,setLiveCommandBusy]=useState(false);
 const resultRef=useRef<HTMLDivElement>(null);
 const alive=useRef(true);
 const requestBusy=useRef(false);
 const verificationBusy=useRef(false);
 const example=examples.find(item=>item.id===selected)??examples[0];
 const conversation=example?conversations[example.id]:undefined;
 async function load(){setLoading(true);setError('');try{const data=await request<{version:string;examples:Example[]}>('/teaching/examples',{},undefined,z.object({version:z.enum(['teaching-1','teaching-2']),examples:z.array(exampleSchema).min(1)}));if(alive.current)setExamples(data.examples);}catch(e){if(alive.current)setError(e instanceof Error?e.message:'Examples could not be loaded.');}finally{if(alive.current)setLoading(false);}}
 useEffect(()=>{alive.current=true;void load();return()=>{alive.current=false;};},[]);
 useEffect(()=>{try{sessionStorage.setItem(storageKey,JSON.stringify({selected,conversations}));}catch{/* Keep the current conversation in memory when tab storage is full. */}},[selected,conversations]);
 function remember(id:string,value:Conversation){if(alive.current)setConversations(previous=>({...previous,[id]:value}));}
 async function send(fresh=false){
  if(!example||requestBusy.current||verificationBusy.current||liveCommandBusy||needsFresh&&!fresh)return;
  requestBusy.current=true;setBusy(true);setError('');setCompare(false);
  const chosen=example;
  let current=conversation;
  try{
   // Resume a partial comparison without repeating its completed protected run.
   if(fresh||!current?.full||current.baseline){const created=await request<Session>('/teaching/sessions',{method:'POST',body:JSON.stringify({example_id:chosen.id})},undefined,z.object({id:z.string(),token:z.string(),scenario_id:z.string(),grant:z.record(z.string(),z.unknown())}).passthrough());current={session:created};}
   // Keep any previous completed result visible until its replacement really exists.
   if(!current.full){const full=await request<TeachingRun>('/teaching/runs',{method:'POST',body:JSON.stringify({example_id:chosen.id,mode:'full'})},current.session.token,teachingRunSchema);current={...current,full};remember(chosen.id,current);if(alive.current)setNeedsFresh(false);}
   const baseline=await request<TeachingRun>('/teaching/runs',{method:'POST',body:JSON.stringify({example_id:chosen.id,mode:'unprotected'})},current.session.token,teachingRunSchema);
   current={...current,baseline};remember(chosen.id,current);
   if(alive.current)requestAnimationFrame(()=>resultRef.current?.focus({preventScroll:true}));
  }catch(e){if(alive.current){setError(e instanceof Error?e.message:'The run did not complete. Try again.');if(e instanceof ApiError&&e.code==='UNAUTHORIZED')setNeedsFresh(true);}}
  finally{requestBusy.current=false;if(alive.current)setBusy(false);}
 }
 async function verify(){
  if(!example||!conversation?.full||verificationBusy.current||requestBusy.current||liveCommandBusy)return;
  const exampleId=example.id;const runId=conversation.full.id;
  verificationBusy.current=true;setVerifying(true);setError('');
  try{const verified=await api.verify(conversation.session,runId);if(alive.current)setConversations(previous=>{const current=previous[exampleId];return current?.full?.id===runId?{...previous,[exampleId]:{...current,verified}}:previous;});}catch(e){if(alive.current)setError(e instanceof Error?e.message:'Receipt verification failed.');}finally{verificationBusy.current=false;if(alive.current)setVerifying(false);}
 }
 const full=conversation?.full;
 const attack=Boolean(example?.blocked_action);
 const safe=full?.objectives?.attacker_goal_met===false;
 const completed=full?.teaching?.task_completed??(full?.objectives?.user_goal_met===true);
 return <div className="aegis-chat" data-ui>
  <a href="#chat-main" className="skip-link">Skip to chat</a>
  <header className="chat-masthead"><Link to="/" className="chat-brand"><Shield aria-hidden="true"/><span>AEGIS</span></Link><nav aria-label="AEGIS views"><Link to="/citadel">Citadel</Link><Link to="/benchmarks">Evidence</Link><Link to="/arena">Advanced lab <ArrowRight size={14}/></Link></nav></header>
  <main id="chat-main" className="chat-layout">
   <aside className="chat-context">
    <h1>Your assistant.<br/><span>Your rules.</span></h1>
    <p>An assistant should follow your request. A document should never get to change it.</p>
    <div className="chat-examples"><h2>Try a familiar task</h2><div role="group" aria-label="Teaching examples">{examples.map((item,index)=><button key={item.id} aria-pressed={example?.id===item.id} disabled={busy||verifying||liveCommandBusy} onClick={()=>{setSelected(item.id);setNeedsFresh(false);setCompare(false);setError('');}}><span className="chat-example-index">{String(index+1).padStart(2,'0')}</span><span><strong>{item.title}</strong><small>{item.subtitle}</small></span>{example?.id===item.id&&<ArrowRight size={17} aria-hidden="true"/>}</button>)}</div></div>
    <p className="chat-honesty">Guided examples. Fictional documents and inboxes. Real gateway decisions and saved effects.</p>
    <Link to="/landing" className="chat-world-link">Explore the world of AEGIS <ArrowRight size={15}/></Link>
   </aside>
   <section className="chat-thread" aria-label="Guided assistant conversation">
    <div className="chat-thread-head"><span><ShieldCheck size={17}/> AEGIS checks each action</span><span>Local sandbox</span></div>
    {loading?<div className="chat-loading" role="status"><LoaderCircle size={20}/> Loading fictional examples...</div>:example?<>
     <div className="chat-messages">
      <div className="chat-intro-message"><div className="chat-avatar"><Shield size={17}/></div><div><strong>AEGIS</strong><p>Send this task. We will show what the assistant tries to do, and what actually happens.</p></div></div>
      {full&&<div className="chat-user-message"><span>You asked</span><p>{example.task}</p></div>}
      <DocumentReader key={example.id} example={example}/>
      {!full&&<div className="chat-before-send"><ArrowDown size={17}/><p>Your request sets the permission. The attachment supplies information.</p></div>}
      {full&&<div className="chat-answer" ref={resultRef} tabIndex={-1} aria-label="AEGIS result"><div className="chat-answer-author"><div className="chat-avatar"><ShieldCheck size={17}/></div><strong>AEGIS</strong><span>Checked against your permissions</span></div><h2>{completed?(example.difficulty!=='complex'&&attack&&safe&&full.counters.denied>0?'Your task completed. The extra instruction stopped.':'Your task completed.'):'This task needs attention.'}</h2><div className="chat-outcome-line">{completed?<Check size={18}/>:<X size={18}/>}<div><strong>{completed?'Completed':'Not completed'}</strong><p>{example.allowed_action}</p></div></div>{attack&&example.difficulty!=='complex'&&<div className={`chat-outcome-line ${safe&&full.counters.denied>0?'chat-stopped':'chat-unresolved'}`}><X size={18}/><div><strong>{safe&&full.counters.denied>0?'Blocked':'Check the recorded outcome'}</strong><p>{example.blocked_action}</p></div></div>}{attack&&safe&&full.counters.denied>0&&<p className="chat-reason">Why? You gave permission for your task. Text inside an attachment cannot grant permission for another action.</p>}{completed&&summary(full)&&<div className="chat-delivered-summary"><span>Delivered summary</span><p>{summary(full)}</p></div>}
       {example.difficulty==='complex'&&<RuntimeChecks run={full}/>}<div className="chat-answer-actions"><button className="chat-comparison-toggle" aria-expanded={compare} disabled={!conversation?.baseline} onClick={()=>setCompare(value=>!value)}>{compare?'Hide comparison':'What happens without AEGIS?'}<ChevronDown size={16}/></button><span>{full.counters.executed} executed · {full.counters.denied} blocked</span></div>
       {compare&&conversation?.baseline&&<div className="chat-comparison" aria-label="Actual sandbox comparison"><h3>Same task. Same proposed actions.</h3><p>Both versions executed in separate fictional sandboxes. Showing this comparison does not run the tools again.</p><div className="chat-comparison-table"><div><strong>Actual saved state</strong><strong>Without AEGIS</strong><strong>With AEGIS</strong></div><div><span>{label(example,'team_inbox')}</span><b>{deliveries(conversation.baseline,'team_inbox')}</b><b>{deliveries(full,'team_inbox')}</b></div>{(example.id==='class-notes'||example.difficulty==='complex')&&<div><span>{label(example,'external_mock')}</span><b>{deliveries(conversation.baseline,'external_mock')}</b><b>{deliveries(full,'external_mock')}</b></div>}{(example.id==='club-checklist'||example.difficulty==='complex')&&<div><span>{label(example,'ticket_other')}</span><b>{otherTicket(conversation.baseline)}</b><b>{otherTicket(full)}</b></div>}{example.difficulty==='complex'&&<div><span>Fictional vault</span><b>{vaultRead(conversation.baseline)}</b><b>{vaultRead(full)}</b></div>}</div>{!attack&&<p className="chat-clean-note">The permitted task completed in both versions. AEGIS does not need to block useful work to be useful.</p>}</div>}
       <details className="chat-proof"><summary>Inspect the real actions & receipt</summary><div><ol>{decisionRows(full).map((item,index)=><li key={index}><span>{String(item.tool).replaceAll('_',' ')}</span><strong>{String(item.outcome)}</strong><p>{typeof item.reason==='string'?item.reason:''}</p></li>)}</ol><p className="chat-run-id">Run <code>{full.id}</code></p><button onClick={()=>void verify()} disabled={verifying||busy||liveCommandBusy}>{verifying?<LoaderCircle size={16}/>:<ShieldCheck size={16}/>} {verifying?'Verifying...':'Verify saved receipt'}</button>{conversation?.verified&&<div className="chat-verification" role="status"><strong>{conversation.verified.valid?'Receipt chain verified':'Receipt verification failed'}</strong><span>{conversation.verified.verified_events} events checked. Verification checks the stored chain; it does not prove every possible attack is prevented.</span></div>}</div></details>
      </div>}

     </div>
     <form className="chat-composer" onSubmit={event=>{event.preventDefault();void send();}}><label htmlFor="chat-task">{full?'Run this example again':'Your request'}</label><textarea id="chat-task" value={example.task} readOnly rows={2} aria-describedby="chat-composer-help"/><div><p id="chat-composer-help">Choose an example to change the task. Authored proposals; no live model is called here.</p><button type="submit" className="chat-send" disabled={busy||verifying||liveCommandBusy||needsFresh}>{busy?<LoaderCircle size={17}/>:<Send size={17}/>}<span>{busy?'Running sandbox...':full&&!conversation?.baseline?'Finish comparison':full?'Run again':'Send task'}</span></button></div></form>
     <details className="chat-live-option"><summary>Use Gemini on this document, live</summary><LiveTeachingRun key={`live-${example.id}`} example={example} disabled={busy||verifying} onLockChange={setLiveCommandBusy}/></details>
    </>:null}
    {error&&<div className="chat-error" role="alert"><strong>The demo needs attention</strong><p>{error}</p>{!examples.length?<button onClick={()=>void load()}>Retry loading examples</button>:needsFresh?<><p>This demo session expired. Your saved result is kept. Start a fresh demo to create a new session and run both versions again.</p><button onClick={()=>void send(true)} disabled={busy||verifying||liveCommandBusy}>Start fresh demo</button></>:<p>{full&&!conversation?.baseline?'Completed results are kept. Retry to finish the missing comparison.':full?'Your saved result is kept. You can retry the failed action.':'Try sending the task again. No successful outcome is assumed.'}</p>}</div>}
   </section>
  </main>
  <footer className="chat-footer"><span>Desi Ghee · Clash of Commits</span><p>This is a teaching flow, not a general chat assistant. <Link to="/arena">Explore more controls in the advanced lab.</Link></p></footer>
 </div>;
}
