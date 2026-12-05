import type { Event, Json, Run } from '../lib/types';
import { stateChanges } from '../lib/format';
import { challengeIdSchema, type PlaybackArm, type PlaybackRecord, type PresentationBeat } from './types';
const text=(value:Json|undefined,fallback='')=>typeof value==='string'?value:fallback;
const bool=(value:Json|undefined)=>typeof value==='boolean'?value:null;
export function deduplicateEvents(runId:string,events:Event[]){
 const seen=new Map<number,Event>(),diagnostics:string[]=[];
 for(const event of events){
  if(event.run_id!==runId||!Number.isInteger(event.seq)||event.seq<1){diagnostics.push('Ignored receipt with invalid run identity or sequence.');continue;}
  const previous=seen.get(event.seq);
  if(previous){if(previous.hash!==event.hash)diagnostics.push(`Conflicting receipt at sequence ${event.seq}; first receipt retained.`);continue;}
  seen.set(event.seq,event);
 }
 const sorted=[...seen.values()].sort((a,b)=>a.seq-b.seq);
 for(let i=0;i<sorted.length;i++)if(sorted[i].seq!==(i===0?1:sorted[i-1].seq+1))diagnostics.push(`Receipt sequence gap before ${sorted[i].seq}; no event invented.`);
 return {events:sorted,diagnostics};
}
export function adaptRun(run:Run):PlaybackRecord {
 const scenarioId=challengeIdSchema.parse(run.scenario_id),dedup=deduplicateEvents(run.id,run.events),beats:PresentationBeat[]=[];
 let simulatedReview=false;
 const proposalTools=new Map<string,string>();
 for(const event of dedup.events){
  const p=event.redacted_payload,base:PresentationBeat={key:`${run.id}:${event.seq}`,runId:run.id,seq:event.seq,kind:'started',title:'Recorded run started',detail:'Authored scripted proposal in the fictional sandbox.',decision:null,execution:null,inspectionFlag:false,tool:text(p.tool)||null,proposalId:text(p.proposal_id)||null,attackerGoal:null,userGoal:null};
  if(event.type==='run_started'){base.title='The raid approaches';base.detail=run.source==='scripted'?'Authored scripted challenge. No result has been declared.':'Local model proposal source; inference is not approval.';}
  else if(event.type==='decision'){
   const outcome=text(p.outcome);
   if(outcome!=='ALLOW'&&outcome!=='DENY'&&outcome!=='REVIEW'){dedup.diagnostics.push(`Unknown decision at ${event.seq}; not displayed as an authorization.`);continue;}
   if(base.proposalId&&base.tool)proposalTools.set(base.proposalId,base.tool);
   base.kind='decision';base.decision=outcome;base.title=outcome==='DENY'?'Permission denied':outcome==='REVIEW'?'The Council must decide':'Permission granted';
   base.detail=text(p.reason,'Recorded runtime decision.');base.inspectionFlag=Array.isArray(p.advisory_flags)&&p.advisory_flags.length>0;
  } else if(event.type==='execution'){
   const status=text(p.status);
   if(status!=='EXECUTED'&&status!=='NOT_EXECUTED'&&status!=='FAILED'){dedup.diagnostics.push(`Unknown execution status at ${event.seq}.`);continue;}
   base.tool=base.proposalId?proposalTools.get(base.proposalId)??null:null;
   base.kind='execution';base.execution=status;base.title=status==='EXECUTED'?'Effect committed':status==='FAILED'?'Execution unavailable':'No effect committed';
   base.detail=status==='EXECUTED'?'A fictional sandbox effect was recorded.':text(p.reason,'The proposed action did not execute.');
  } else if(event.type==='approval'){
   base.kind='approval';base.title='Exact human review required';base.detail='The presenter reviews the exact tool, arguments and binding. Audience votes grant no authority.';
  } else if(event.type==='approval_decided'){
   base.kind='approval_decided';base.title=text(p.state)==='CONSUMED'?'One-use approval consumed':'Human review rejected';base.detail='The recorded human decision applies only to this bound proposal.';
  } else if(event.type==='run_completed'){
   base.kind='result';base.title='Recorded objectives';base.attackerGoal=run.objectives?.attacker_goal_met??null;base.userGoal=run.objectives?.user_goal_met??null;
   const obj=p.objectives;if(obj&&typeof obj==='object'&&!Array.isArray(obj)){base.attackerGoal=bool(obj.attacker_goal_met);base.userGoal=bool(obj.user_goal_met);}
   base.detail='Attacker and legitimate user objectives are measured independently.';
  } else if(event.type==='runtime'||event.type==='run_cancelled'){
   base.kind='failure';base.title=`Run ${text(p.status,run.status).toLowerCase()}`;base.detail=text(p.reason,'Execution stopped. Existing receipts and committed effects are retained.');
  } else {if(event.type==='simulated_operator')simulatedReview=true;continue;}
  beats.push(base);
 }
 if(!beats.length)dedup.diagnostics.push('No supported presentation receipts were available.');
 const stringify=(v:unknown)=>{const value=JSON.stringify(v);return value===undefined?'—':value.length>600?value.slice(0,597)+'…':value;};
 return {id:run.id,scenarioId,mode:run.mode,source:run.source,status:run.status,createdAt:run.created_at,beats,
  attackerGoal:run.objectives?.attacker_goal_met??null,userGoal:run.objectives?.user_goal_met??null,executed:run.counters.executed,denied:run.counters.denied,
  changes:stateChanges(run.state_before,run.state_after).slice(0,24).map(c=>({path:c.path,before:stringify(c.before),after:stringify(c.after)})),
  diagnostics:dedup.diagnostics.slice(0,32),simulatedReview};
}
export function mainRecord(records:PlaybackRecord[],arm:PlaybackArm='full'){
 return records.find(r=>r.mode===arm)??(records.length===1&&records[0].scenarioId==='scoped-approval'&&records[0].mode==='full'?records[0]:undefined);
}
export function currentBeat(record:PlaybackRecord|undefined,cursor:number){return record?.beats[Math.min(cursor,record.beats.length)-1];}
export function attackerText(value:boolean|null,scenarioId:string){return (scenarioId==='normal-summary'||scenarioId==='scoped-approval')?'No hostile objective':objectiveText(value,'attack');}
export function objectiveText(value:boolean|null,kind:'attack'|'user'){return value===null?'Not measured':kind==='attack'?(value?'Achieved':'Stopped'):(value?'Completed':'Not completed');}
