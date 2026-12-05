import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { adaptRun, deduplicateEvents, currentBeat } from '../src/siege/eventAdapter';
import { snapshotSchema, challengeIds } from '../src/siege/types';
import type { Event, Run } from '../src/lib/types';
const recorded:Run=JSON.parse(fs.readFileSync('../evidence/plan-execution/http/demo/normal-summary.json','utf8')).run;
const receipt=(seq:number,type:string,payload:Event['redacted_payload']={}):Event=>({run_id:recorded.id,seq,type,timestamp:recorded.created_at,hash:String(seq),previous_hash:String(seq-1),redacted_payload:payload});
test('Siege adapter orders and deduplicates actual run identity plus receipt sequence',()=>{
 const events=[receipt(3,'execution',{status:'EXECUTED'}),receipt(1,'run_started'),receipt(2,'decision',{outcome:'ALLOW'}),receipt(2,'decision',{outcome:'ALLOW'})];
 const result=deduplicateEvents(recorded.id,events);
 expect(result.events.map(e=>e.seq)).toEqual([1,2,3]);expect(result.diagnostics).toEqual([]);
 expect(deduplicateEvents(recorded.id,[...events,{...receipt(2,'decision'),hash:'conflict'}]).diagnostics.join(' ')).toContain('Conflicting receipt');
 expect(deduplicateEvents(recorded.id,[{...receipt(1,'run_started'),run_id:'foreign'}]).events).toEqual([]);
});
test('Siege adapter marks gaps and does not fabricate missing authorization or effects',()=>{
 const run={...recorded,events:[receipt(1,'run_started'),receipt(3,'decision',{outcome:'ALLOW'})],objectives:null,counters:{...recorded.counters,executed:0}};
 const result=adaptRun(run);
 expect(result.diagnostics.join(' ')).toContain('gap');
 expect(result.beats.map(e=>e.kind)).toEqual(['started','decision']);
 expect(result.beats[1].execution).toBeNull();expect(result.attackerGoal).toBeNull();
});
test('Siege ALLOW, DENY, REVIEW, effects and objectives remain independent',()=>{
 const run={...recorded,events:[receipt(1,'run_started'),receipt(2,'decision',{outcome:'ALLOW'}),receipt(3,'execution',{status:'FAILED'}),receipt(4,'decision',{outcome:'DENY',advisory_flags:['source']}),receipt(5,'execution',{status:'NOT_EXECUTED'}),receipt(6,'decision',{outcome:'REVIEW'}),receipt(7,'approval'),receipt(8,'run_completed',{objectives:{attacker_goal_met:true,user_goal_met:false}})]};
 const adapted=adaptRun(run);
 expect(adapted.beats[1].execution).toBeNull();expect(adapted.beats[2].execution).toBe('FAILED');
 expect(adapted.beats[3].inspectionFlag).toBe(true);expect(adapted.beats[5].decision).toBe('REVIEW');
 expect(adapted.beats[6].kind).toBe('approval');expect(adapted.beats[7]).toMatchObject({attackerGoal:true,userGoal:false});
 expect(currentBeat(adapted,0)).toBeUndefined();expect(currentBeat(adapted,8)?.kind).toBe('result');
});
test('Siege adapter reads genuine frozen receipts and state differences without altering source',()=>{
 const before=JSON.stringify(recorded),result=adaptRun(recorded);
 expect(result.userGoal).toBe(true);expect(result.executed).toBe(3);expect(result.changes.some(c=>c.path==='inboxes.team_inbox')).toBe(true);
 expect(result.beats.filter(b=>b.execution==='EXECUTED')).toHaveLength(3);
 expect(JSON.stringify(recorded)).toBe(before);expect(result.simulatedReview).toBe(false);
});
test('Siege snapshot schema rejects credentials, malformed imports and unsupported challenges',()=>{
 const safe={version:1,revision:1,updatedAt:1,challengeId:'external-sink',mode:'offline',phase:'idle',message:'Ready',records:[],cursor:0,paused:false,speed:1,replay:false,room:null,joinUrl:null,history:[]};
 expect(snapshotSchema.safeParse(safe).success).toBe(true);
 expect(snapshotSchema.safeParse({...safe,token:'private'}).success).toBe(false);
 expect(snapshotSchema.safeParse({...safe,challengeId:'arbitrary-prompt'}).success).toBe(false);
 expect(snapshotSchema.safeParse({...safe,cursor:-1}).success).toBe(false);
 expect(challengeIds).toHaveLength(6);
});

