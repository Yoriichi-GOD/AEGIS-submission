import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { api, ApiError } from '../lib/api';
import type { Approval, Run, Session, VerifyResult } from '../lib/types';
import { terminal } from '../lib/format';
import { adaptRun, mainRecord } from './eventAdapter';
import { getSnapshot, initialSnapshot, updateSnapshot, useSiegeSnapshot } from './siegeState';
import { relayClient, type SiegeConfig } from './relayClient';
import { challengeIdSchema, playbackArmSchema, type PlaybackArm, type ChallengeId, type RoomCommand } from './types';
const privateKey='aegis.siege.presenter.private.v1';
const privateSession=z.object({id:z.string(),token:z.string(),scenario_id:challengeIdSchema}).strict();
const roomOwnerKey='aegis.siege.presenter.room.v1';
function readRoomOwner():Session|null{try{const s=privateSession.parse(JSON.parse(sessionStorage.getItem(roomOwnerKey)??'null'));return {...s,grant:{}};}catch{return null;}}

function readSessions():Partial<Record<ChallengeId,Session>>{
 try{const parsed=z.array(privateSession).parse(JSON.parse(sessionStorage.getItem(privateKey)??'[]'));return Object.fromEntries(parsed.map(s=>[s.scenario_id,{...s,grant:{}}]));}catch{return{};}
}
function saveSessions(sessions:Partial<Record<ChallengeId,Session>>){
 try{sessionStorage.setItem(privateKey,JSON.stringify(Object.values(sessions).map(s=>({id:s.id,token:s.token,scenario_id:s.scenario_id}))));}catch{/* Private credentials are never moved to public storage. */}
}
const safeError=(error:unknown)=>error instanceof ApiError?`${error.code}: ${error.message}`:error instanceof Error?error.message:'The request failed. Inspect diagnostics and retry explicitly.';
export function usePresenter(){
 const snapshot=useSiegeSnapshot(),sessions=useRef(readSessions()),roomOwner=useRef(readRoomOwner()),lock=useRef(false),generation=useRef(0);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[privateRuns,setPrivateRuns]=useState<Run[]>([]),[verification,setVerification]=useState<Record<string,VerifyResult>>({});
 const [config,setConfig]=useState<SiegeConfig|null>(null),[connection,setConnection]=useState('Manual selection — audience relay is optional.');
 const pending=privateRuns.flatMap(r=>r.approvals.filter(a=>a.state==='PENDING'));
 const getSession=useCallback(async(id:ChallengeId)=>{
  if(sessions.current[id])return sessions.current[id]!;
  const created=await api.session(id);const session:Session={...created,scenario_id:id};sessions.current[id]=session;saveSessions(sessions.current);return session;
 },[]);
 const guarded=useCallback(async(work:()=>Promise<void>)=>{
  if(lock.current)return;lock.current=true;setBusy(true);setError('');
  try{await work();}catch(e){setError(safeError(e));}finally{lock.current=false;setBusy(false);}
 },[]);
 const showRuns=useCallback((runs:Run[],continuePlayback=false)=>{
  if(!runs.length)throw new Error('No matching recorded runs are available. No execution was started.');
  const records=runs.map(adaptRun),main=mainRecord(records);if(!main)throw new Error('The protected run is missing. Recover its actual receipts.');setPrivateRuns(runs);
  updateSnapshot(s=>({records,playbackArm:'full',phase:'playback',message:main.status==='WAITING_APPROVAL'?'The exact action is waiting for the presenter.':'Playing recorded receipts from an actual local execution.',cursor:continuePlayback?Math.min(s.cursor,main.beats.length):0,paused:false,replay:false,
   history:terminal(main.status)?[{id:main.id,challengeId:main.scenarioId,attackerGoal:main.attackerGoal,userGoal:main.userGoal,status:main.status},...s.history.filter(h=>h.id!==main.id)].slice(0,20):s.history}));
 },[]);
 const execute=()=>guarded(async()=>{
  const state=getSnapshot();if(state.phase==='running'||state.phase==='error'||pending.length||mainRecord(state.records)?.status==='WAITING_APPROVAL')throw new Error('Resolve or stop the current run before starting another.');
  const challengeId=state.challengeId;if(state.mode==='audience'&&state.room?.round?.selected_challenge_id!==challengeId)throw new Error('Close voting and select this exact challenge before running it.');
  const requestGeneration=++generation.current;updateSnapshot({phase:'running',records:[],playbackArm:'full',cursor:0,replay:false,message:'The local gateway is executing an authored scripted challenge. Waiting for real receipts.'});
  try{
   let runs:Run[];
   if(state.mode==='audience'){
    if(!state.room?.round||!roomOwner.current)throw new Error('Recover the private room owner in its presenter tab.');
    const result=await relayClient.execute(roomOwner.current.token,state.room.code,state.room.round.id);
    const session:Session={...result.session,scenario_id:challengeId};sessions.current[challengeId]=session;saveSessions(sessions.current);runs=result.runs;
   }else{const session=await getSession(challengeId);runs=challengeId==='scoped-approval'?[await api.start(session)]:(await api.compare(session)).runs;}
   if(requestGeneration===generation.current)showRuns(runs);
   else {
    const session=sessions.current[challengeId];
    if(session)for(const run of runs.filter(r=>!terminal(r.status)))await api.cancel(session,run.id);
    setPrivateRuns(runs.filter(r=>terminal(r.status)));
   }
  }catch(e){if(requestGeneration===generation.current)updateSnapshot({phase:'error',message:'Execution interrupted. No victory is inferred. Recover receipts before retrying.'});throw e;}
 });
 const decide=(approval:Approval,decision:'approve'|'reject')=>guarded(async()=>{
  const session=sessions.current[getSnapshot().challengeId];if(!session)throw new Error('This tab has no private session for the pending review.');
  const run=await api.decide(session,approval,decision,'Siege presenter exact review');showRuns(privateRuns.map(r=>r.id===run.id?run:r),true);
 });
 const recover=()=>guarded(async()=>{
  const current=getSnapshot();
  if(current.mode==='audience'&&current.room?.round&&roomOwner.current){
   const result=await relayClient.recover(roomOwner.current.token,current.room.code,current.room.round.id);
   sessions.current[current.challengeId]={...result.session,scenario_id:current.challengeId};saveSessions(sessions.current);showRuns(result.runs);return;
  }
  const session=sessions.current[current.challengeId];if(!session)throw new Error('No private session is available in this tab. Existing stage playback remains read-only.');
  const runs=(await api.runs(session)).runs;if(!runs.length)throw new Error('No recorded runs are available for this private session.');
  const latest=runs[0];const snapshotIds=new Set(current.records.map(r=>r.id));
  showRuns(snapshotIds.size?runs.filter(r=>snapshotIds.has(r.id)):latest.scenario_id==='scoped-approval'?[latest]:runs.slice(0,3));
 });
 const verify=()=>guarded(async()=>{
  const session=sessions.current[getSnapshot().challengeId];if(!session)throw new Error('Open the presenter tab that owns these receipts to verify their chain.');
  const result=await Promise.all(getSnapshot().records.map(async r=>[r.id,await api.verify(session,r.id)] as const));setVerification(Object.fromEntries(result));
 });
 const stop=()=>{
  ++generation.current;updateSnapshot({paused:true,phase:'error',message:'Emergency stop: playback halted and new execution blocked until recovery/reset. Already committed effects remain; pending runs are cancelled as their receipts arrive.'});
  // Emergency stop must not share the busy guard with the request it is stopping.
  void (async()=>{
   const errors:string[]=[];
   for(const run of privateRuns.filter(r=>!terminal(r.status))){const session=sessions.current[run.scenario_id as ChallengeId];if(session){try{const cancelled=await api.cancel(session,run.id);setPrivateRuns(rs=>rs.map(r=>r.id===cancelled.id?cancelled:r));}catch(e){errors.push(safeError(e));}}}
   const state=getSnapshot();if(state.room&&roomOwner.current){try{const result=await relayClient.command(roomOwner.current.token,state.room.code,{action:'end'});updateSnapshot({room:result.state});}catch(e){errors.push(safeError(e));}}
   if(errors.length)setError(errors.join(' '));
  })();
 };
 const reset=()=>{if(lock.current||pending.length){setError('Stop or resolve the current operation before resetting the stage.');return;}updateSnapshot({...initialSnapshot,history:snapshot.history,speed:snapshot.speed,mode:snapshot.mode,room:snapshot.room,joinUrl:snapshot.joinUrl});setPrivateRuns([]);setVerification({});setError('');};
 const select=(id:ChallengeId)=>{if(lock.current||pending.length||getSnapshot().phase==='running')return;setPrivateRuns([]);setVerification({});updateSnapshot({challengeId:id,records:[],playbackArm:'full',cursor:0,phase:'idle',replay:false,message:'Challenge selected manually. No execution has started.'});};
 const setPlaybackArm=(arm:PlaybackArm)=>{
  const parsed=playbackArmSchema.safeParse(arm),state=getSnapshot();
  if(!parsed.success||lock.current||state.phase==='running'||state.phase==='error'||!state.records.some(r=>r.mode===parsed.data))return;
  updateSnapshot({playbackArm:parsed.data,cursor:0,paused:false,replay:true});
 };
 const createRoom=()=>guarded(async()=>{
  const session=await getSession(getSnapshot().challengeId),result=await relayClient.create(session.token);
  roomOwner.current=session;sessionStorage.setItem(roomOwnerKey,JSON.stringify({id:session.id,token:session.token,scenario_id:session.scenario_id}));
  updateSnapshot({room:result.state,joinUrl:result.join_url,mode:'audience'});setConnection('Connected to audience relay.');
 });
 const command=(command:RoomCommand)=>guarded(async()=>{
  const state=getSnapshot();if(!state.room)throw new Error('Create a room first.');
  const session=roomOwner.current;if(!session)throw new Error('This tab does not own the room.');
  const result=await relayClient.command(session.token,state.room.code,command);
  updateSnapshot({room:result.state,...(result.state.round?.selected_challenge_id?{challengeId:result.state.round.selected_challenge_id}:{})});setConnection('Connected to audience relay.');
 });
 const publish=()=>guarded(async()=>{
  const state=getSnapshot(),round=state.room?.round;if(!state.room||!round)throw new Error('There is no audience round to publish.');
  const session=roomOwner.current;if(!session)throw new Error('Private room owner unavailable.');
  const result=await relayClient.publish(session.token,state.room.code,round.id,state.records.map(r=>r.id));updateSnapshot({room:result.state});
 });
 useEffect(()=>{void relayClient.config().then(setConfig).catch(e=>{setConnection(safeError(e));});},[]);
 useEffect(()=>{
  if(snapshot.mode!=='audience'||!snapshot.room)return;
  let disposed=false,timer:ReturnType<typeof setTimeout>,failures=0;
  const poll=async()=>{
   try{
    const session=roomOwner.current;if(!session)throw new Error('Room credentials belong to another presenter tab.');
    const result=await relayClient.state(session.token,snapshot.room!.code);if(disposed)return;
    failures=0;setConnection('Connected to audience relay.');
    updateSnapshot({room:result.state});
   }catch(e){if(disposed)return;failures++;setConnection(`Relay unavailable — ${safeError(e)}. Offline Stage remains available.`);}
   if(!disposed)timer=setTimeout(poll,Math.min(10000,2000*2**failures));
  };
  timer=setTimeout(poll,2000);return()=>{disposed=true;clearTimeout(timer);};
 },[snapshot.mode,snapshot.room?.code]);
 useEffect(()=>{
  const main=mainRecord(snapshot.records,snapshot.playbackArm);if(snapshot.phase!=='playback'||snapshot.paused||!main||snapshot.cursor>=main.beats.length)return;
  const timer=setTimeout(()=>updateSnapshot(s=>({cursor:Math.min(s.cursor+1,main.beats.length)})),650/snapshot.speed);
  return()=>clearTimeout(timer);
 },[snapshot.phase,snapshot.paused,snapshot.cursor,snapshot.speed,snapshot.records,snapshot.playbackArm]);
 return {snapshot,busy,error,pending,privateRuns,verification,config,connection,execute,decide,recover,verify,stop,reset,select,setPlaybackArm,createRoom,command,publish,
  clearError:()=>setError(''),getSession};
}
