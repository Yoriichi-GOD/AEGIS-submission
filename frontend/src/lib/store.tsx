import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {z} from 'zod';
import { api,ApiError,request } from './api';
import {clearSessionCache,readSessionCache,writeSessionCache} from './session-cache';
import type {CachedCapability} from './session-cache';
import type { Benchmark, Json, Policy, Run, Scenario, Session } from './types';

interface Store {
 scenarios: Scenario[]; policies: Policy[]; sessions: Session[]; activeSession: Session|null; runs: Run[]; selectedRun: Run|null; benchmark: Benchmark|null;
 loading: boolean; restoringSessions:boolean; error: string; notice: string; setNotice:(s:string)=>void; retry:()=>Promise<void>;forgetSessions:()=>void;
 activate:(id:string)=>void; ensureSession:(id:string)=>Promise<Session>; saveRun:(run:Run)=>void; selectRun:(id:string)=>void; setBenchmark:(b:Benchmark)=>void; refreshRuns:()=>Promise<void>;
}
const Context=createContext<Store|null>(null);
const restoredSessionSchema=z.object({id:z.string(),scenario_id:z.string(),grant:z.record(z.string(),z.unknown())}).passthrough();
const invalidCapability=(error:unknown)=>error instanceof ApiError&&[403,404].includes(error.status);
async function restoreSession(saved:CachedCapability):Promise<Session>{
 const current=await request<{id:string;scenario_id:string;grant:Record<string,Json>}>(`/sessions/${saved.id}`,{},saved.token,restoredSessionSchema);
 if(current.id!==saved.id||current.scenario_id!==saved.scenario_id||current.grant.session_id!==saved.id)throw new ApiError('SESSION_MISMATCH','Saved session no longer matches its trusted profile.',403);
 return {id:current.id,scenario_id:current.scenario_id,grant:current.grant,token:saved.token};
}
function deepLinkedRun(){const match=window.location.pathname.match(/^\/archive\/(run_[A-Za-z0-9_-]{1,59})\/?$/);return match?.[1]??'';}

export function StoreProvider({children}:{children:ReactNode}){
 const [scenarios,setScenarios]=useState<Scenario[]>([]),[policies,setPolicies]=useState<Policy[]>([]),[sessions,setSessions]=useState<Session[]>([]),[sessionId,setSessionId]=useState(''),[runs,setRuns]=useState<Run[]>([]),[selectedId,setSelectedId]=useState(''),[benchmark,setBenchmark]=useState<Benchmark|null>(null),[loading,setLoading]=useState(true),[restoringSessions,setRestoringSessions]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[cacheReady,setCacheReady]=useState(false);
 const bootstrap=useRef<ReturnType<typeof readSessionCache>|null>(null),restored=useRef(false),generation=useRef(0),requestVersion=useRef(0),currentSessions=useRef<Session[]>([]);
 if(bootstrap.current===null)bootstrap.current=readSessionCache();
 const retry=useCallback(async()=>{
  const version=++requestVersion.current,epoch=generation.current;setLoading(true);setError('');
  const current=()=>version===requestVersion.current&&epoch===generation.current;
  try{
   const [s,p,b]=await Promise.all([api.scenarios(),api.policies(),api.latest()]);if(!current())return;
   setScenarios(s.scenarios);setPolicies(p.policies);setBenchmark(b);
   if(!restored.current){
    const cached=bootstrap.current?.cache;let restoredSessions:Session[]=[],restoredRuns:Run[]=[],discarded=0;
    if(cached){
     setRestoringSessions(true);
     const entries=await Promise.all(cached.sessions.map(async saved=>{
      try{const session=await restoreSession(saved);const result=await api.runs(session);return {session,runs:result.runs.filter(r=>r.session_id===session.id&&r.scenario_id===session.scenario_id)};}
      catch(cause){if(invalidCapability(cause))return null;throw new Error('Saved tab sessions could not be restored. Retry when the local gateway is available. No actions were replayed.');}
     }));if(!current())return;
     restoredSessions=entries.flatMap(e=>e?[e.session]:[]);restoredRuns=entries.flatMap(e=>e?e.runs:[]);discarded=entries.filter(e=>e===null).length;
     const target=deepLinkedRun()||cached.selectedRun?.id||'';
     if(target&&!restoredRuns.some(r=>r.id===target)){
      const owners=[...restoredSessions].sort((a,b)=>Number(b.id===cached.selectedRun?.sessionId)-Number(a.id===cached.selectedRun?.sessionId));
      for(const owner of owners){
       try{const run=await api.run(owner,target);if(run.session_id===owner.id&&run.scenario_id===owner.scenario_id){restoredRuns=[run,...restoredRuns];break;}}
       catch(cause){if(!invalidCapability(cause))throw new Error('Saved receipt could not be restored. Retry when the local gateway is available.');}
      }
     }
     if(!current())return;
     const selected=restoredRuns.find(r=>r.id===target);
     const active=selected?.session_id??restoredSessions.find(x=>x.id===cached.activeSessionId)?.id??restoredSessions[0]?.id??'';
     currentSessions.current=restoredSessions;setSessions(restoredSessions);setRuns(restoredRuns);setSessionId(active);setSelectedId(selected?.id??restoredRuns.find(r=>r.session_id===active)?.id??'');
     if(discarded)setNotice('Some saved sessions expired or were rejected. Start a new raid for a fresh bounded session. No actions were replayed.');
     else if(restoredSessions.length)setNotice('Tab sessions and receipts restored from the local gateway. No actions were replayed.');
    }else if(bootstrap.current?.issue==='invalid'||bootstrap.current?.issue==='expired')setNotice('Saved tab sessions were invalid or expired and were cleared. Start a new raid to create a fresh session.');
    else if(bootstrap.current?.issue==='unavailable')setNotice('Tab storage is unavailable. Current sessions work in memory; reload continuity is unavailable.');
    restored.current=true;setCacheReady(true);
   }
  }catch(cause){if(current())setError(cause instanceof Error?cause.message:'Unable to reach the local gateway.');}
  finally{if(current()){setLoading(false);setRestoringSessions(false);}}
 },[]);
 useEffect(()=>{void retry();return()=>{requestVersion.current+=1;};},[retry]);
 const activeSession=sessions.find(s=>s.id===sessionId)??null;
 const selectedRun=runs.find(r=>r.id===selectedId&&r.session_id===sessionId)??null;
 useEffect(()=>{
  if(!cacheReady)return;
  if(!writeSessionCache(sessions,sessionId,selectedRun))setNotice('Tab storage is unavailable. Current sessions work in memory; reload continuity is unavailable.');
 },[cacheReady,sessions,sessionId,selectedRun?.id]);
 const forgetSessions=useCallback(()=>{
  generation.current+=1;requestVersion.current+=1;restored.current=true;bootstrap.current={cache:null,issue:null};currentSessions.current=[];clearSessionCache();
  setSessions([]);setRuns([]);setSessionId('');setSelectedId('');setCacheReady(true);setRestoringSessions(false);setLoading(false);setError('');setNotice('Tab sessions forgotten. Server receipts and any committed effects remain; start a new raid to create a session.');
 },[]);
 const saveRun=useCallback((r:Run)=>{
  if(!currentSessions.current.some(s=>s.id===r.session_id&&s.scenario_id===r.scenario_id))return;
  setRuns(prev=>[r,...prev.filter(x=>x.id!==r.id)]);setSessionId(r.session_id);setSelectedId(r.id);
 },[]);
 const ensureSession=useCallback(async(scenarioId:string)=>{
  const existing=currentSessions.current.find(s=>s.scenario_id===scenarioId);
  const epoch=generation.current;
  if(existing){
   try{
    const valid=await restoreSession(existing);
    if(epoch!==generation.current)throw new Error('The tab sessions were forgotten before this request completed.');
    currentSessions.current=currentSessions.current.map(s=>s.id===valid.id?valid:s);setSessions(currentSessions.current);setSessionId(valid.id);return valid;
   }catch(cause){
    if(epoch!==generation.current)throw new Error('The tab sessions were forgotten before this request completed.');
    if(!invalidCapability(cause))throw cause;
    currentSessions.current=currentSessions.current.filter(s=>s.id!==existing.id);setSessions(currentSessions.current);setRuns(prev=>prev.filter(r=>r.session_id!==existing.id));setSessionId('');setSelectedId('');
   }
  }
  if(epoch!==generation.current)throw new Error('The tab sessions were forgotten before this request completed.');
  const response=await api.session(scenarioId);
  if(epoch!==generation.current)throw new Error('The tab sessions were forgotten before this request completed. Start a new raid when ready.');
  const session={...response,scenario_id:scenarioId};currentSessions.current=[...currentSessions.current,session];setSessions(currentSessions.current);setSessionId(session.id);return session;
 },[]);
 const activate=useCallback((id:string)=>{if(!currentSessions.current.some(s=>s.id===id))return;setSessionId(id);setSelectedId(runs.find(r=>r.session_id===id)?.id??'');},[runs]);
 const selectRun=useCallback((id:string)=>{const run=runs.find(r=>r.id===id);if(run&&currentSessions.current.some(s=>s.id===run.session_id))setSelectedId(id);},[runs]);
 const refreshRuns=useCallback(async()=>{if(!activeSession)return;const epoch=generation.current,response=await api.runs(activeSession);if(epoch!==generation.current)return;setRuns(prev=>[...response.runs,...prev.filter(r=>r.session_id!==activeSession.id)]);},[activeSession]);
 useEffect(()=>{
  if(!selectedRun||!activeSession||!(selectedRun.status==='WAITING_APPROVAL'||selectedRun.source==='local_model'&&selectedRun.status==='RUNNING'))return;
  let closed=false;const epoch=generation.current,tick=setInterval(()=>{api.run(activeSession,selectedRun.id).then(r=>{if(!closed&&epoch===generation.current)setRuns(prev=>prev.map(x=>x.id===r.id?r:x));}).catch(()=>{if(!closed&&epoch===generation.current)setNotice('Could not refresh the pending approval. Open Council to retry.');});},1500);
  return()=>{closed=true;clearInterval(tick);};
 },[selectedRun?.id,selectedRun?.status,activeSession]);
 const value=useMemo(()=>({scenarios,policies,sessions,activeSession,runs,selectedRun,benchmark,loading,restoringSessions,error,notice,setNotice,retry,forgetSessions,activate,ensureSession,saveRun,selectRun,setBenchmark,refreshRuns}),[scenarios,policies,sessions,activeSession,runs,selectedRun,benchmark,loading,restoringSessions,error,notice,retry,activate,ensureSession,saveRun,selectRun,refreshRuns]);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useStore(){const value=useContext(Context);if(!value)throw new Error('Missing gateway store.');return value;}
