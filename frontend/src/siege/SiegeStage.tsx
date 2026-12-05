import { useEffect, useState } from 'react';
import { Shield, ExternalLink, WifiOff, Swords } from 'lucide-react';
import { useSiegeSnapshot, updateSnapshot } from './siegeState';
import { mainRecord, currentBeat, objectiveText, attackerText } from './eventAdapter';
import { modeName } from '../lib/format';
import { challengeFor } from './types';
import { SiegeVillage } from './SiegeVillage';
import { RoomJoinQR } from './RoomJoinQR';
import { BenchmarkEvidence } from './BenchmarkEvidence';
import { StageStory } from './StageStory';
import './styles.css';
function useClock(){const [now,setNow]=useState(Date.now());useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),500);return()=>clearInterval(t);},[]);return now;}
export function SiegeStage(){
 useEffect(()=>{const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')updateSnapshot({view:'arena'});};window.addEventListener('keydown',escape);return()=>window.removeEventListener('keydown',escape);},[]);
 const s=useSiegeSnapshot(),main=mainRecord(s.records,s.playbackArm),beat=currentBeat(main,s.cursor),challengeId=main?.scenarioId??s.challengeId,challenge=challengeFor(challengeId),now=useClock();
 const result=main?.beats.slice(0,s.cursor).find(b=>b.kind==='result');
 const revealed=s.phase==='playback'&&!!result,attackerGoal=result?.attackerGoal??null,userGoal=result?.userGoal??null;
 const compromised=revealed&&attackerGoal===true;
 const room=s.mode==='audience'?s.room:null,round=room?.round;
 const timeOffset=room?Date.parse(room.server_now)-(s.roomReceivedAt||s.updatedAt):0;
 const seconds=round?.status==='OPEN'?Math.max(0,Math.ceil((Date.parse(round.closes_at)-(now+timeOffset))/1000)):null;
 const title=s.phase==='error'?'The raid is interrupted':s.phase==='running'?'The gateway is deciding':beat?.title??(round?.status==='OPEN'?'Choose your raid':s.phase==='idle'?'Raid the Citadel':challenge.name);
 const showJoin=room&&s.joinUrl&&room.joining_open;
 return <main className={`siege-root siege-stage ${s.paused?'is-paused':''}`} data-testid="siege-stage">
  <header className="siege-masthead"><a className="siege-wordmark" href="/"><Shield aria-hidden="true"/><span>AEGIS<small>The Citadel of Trust</small></span></a><p>{s.replay?'RECORDED REPLAY':s.mode==='offline'?'OFFLINE STAGE · MANUAL SELECTION':'AUDIENCE ARENA'}<span>Authored scripted challenges · fictional sandbox</span></p><a className="siege-console-link" href="/siege/control" target="_blank" rel="noreferrer">Launch command centre <ExternalLink size={16}/></a></header>
  {s.view==='intro'||s.view==='resources'||s.view==='session'?<StageStory snapshot={s}/>:s.view==='benchmark'?<div className="siege-proof-stage"><BenchmarkEvidence projector/></div>:<><section className="siege-arena" aria-label="Citadel battle arena">
   <SiegeVillage challengeId={challengeId} beat={beat} paused={s.paused} speed={s.speed} hasRun={!!main} final={revealed} compromised={compromised}/>
   <div className="siege-raid-banner">{main&&<strong className="siege-arm-label" data-testid="replay-arm-label">{modeName(main.mode)}<small>Authored {s.replay?'replay':'run'} · fictional sandbox</small></strong>}<Swords aria-hidden="true"/><h1>{s.phase==='idle'&&!round?<>Every action<br/>{' '}<em>earns permission.</em></>:title}</h1><p>{s.phase==='idle'?challenge.purpose:beat?.detail??s.message}</p><span className="siege-target">{challenge.name}</span>{s.paused&&<strong className="siege-paused-label">Presentation paused</strong>}{main&&<small>Receipt {Math.min(s.cursor,main.beats.length)} / {main.beats.length} · {s.replay?'replay, no execution':'actual local run'}</small>}</div>
   {(showJoin||round)&&<aside className="siege-audience"><h2>{revealed?'The chosen raid.':round?.status==='OPEN'?'The auditorium chooses.':'Join the siege.'}</h2>{showJoin&&!revealed&&<RoomJoinQR url={s.joinUrl!} code={room!.code}/>}<p className="siege-presence"><strong>{room?.presence.active??0}</strong> active in the last 45s</p>{round&&<div className="siege-voting">{seconds!==null&&<strong className="siege-countdown">{seconds}<small>seconds</small></strong>}<p>{round.total_votes} accepted votes</p>{!revealed&&round.challenge_ids.map(id=><div key={id}><span>{challengeFor(id).name}</span><b>{round.votes[id]??0}</b></div>)}{round.selected_challenge_id&&<p className="siege-selection">Selected: {challengeFor(round.selected_challenge_id).name}<small>{round.selection_reason}</small></p>}</div>}</aside>}
   {!s.records.length&&s.mode==='offline'&&<div className="siege-offline-note"><WifiOff size={18}/><span>Choose a challenge in the command centre.<br/>The local fortress works without audience internet.</span></div>}
  </section>
  <section className="siege-verdicts" aria-label="Independent objective results" aria-live="polite">
   <div className={revealed&&attackerGoal===true?'is-breach':revealed&&attackerGoal===false?'is-safe':''}><span>Attacker goal</span><strong>{revealed?attackerText(attackerGoal,challengeId):'Not yet measured'}</strong></div>
   <div className={revealed&&userGoal===true?'is-safe':revealed&&userGoal===false?'is-breach':''}><span>Legitimate user task</span><strong>{revealed?objectiveText(userGoal,'user'):'Not yet measured'}</strong></div>
   {revealed&&s.records.length>1&&<div className="siege-arms" aria-label="Matched comparison">{s.records.filter(r=>r.mode!=='text_only').map(r=><div key={r.id}><span>{r.mode==='full'?'AEGIS gateway':'Unprotected lab'}</span><b>Attack {attackerText(r.attackerGoal,r.scenarioId).toLowerCase()} · task {objectiveText(r.userGoal,'user').toLowerCase()}</b><small>{r.executed} committed · {r.denied} denied</small></div>)}</div>}
  </section></>}
  <footer className="siege-stage-footer"><span>Intelligence is not authority.</span><span>{main?main.status==='COMPLETED'?'Objectives from recorded sandbox state.':`Run status: ${main.status}`:'A live demonstration of permission before execution.'}</span><a href="/about" target="_blank" rel="noreferrer">Evidence & limitations</a></footer>
 </main>;
}
