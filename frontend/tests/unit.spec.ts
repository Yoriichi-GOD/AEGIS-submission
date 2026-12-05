import { test, expect } from '@playwright/test';
import { percent,ratio,interval,stateChanges,terminal,modeName } from '../src/lib/format';
import { api, ApiError, inspectionSchema } from '../src/lib/api';
import { parseExternalSummary } from '../src/lib/external-summary';
import { newMockDeliveries } from '../src/lib/format';
import type { Run } from '../src/lib/types';
import fs from 'node:fs';

test('proportions preserve counts, missing values and interval labels',()=>{
 expect(percent(0)).toBe('0.0%');expect(percent(null)).toBe('N/A');expect(percent(undefined)).toBe('N/A');
 const p={numerator:0,denominator:32,value:0,ci95:[0,.107] as [number,number]};
 expect(ratio(p)).toBe('0/32');expect(interval(p)).toBe('0.0%–10.7%');expect(interval(undefined)).toBe('N/A');
 expect(modeName('text_only')).toBe('Text filter only');expect(terminal('WAITING_APPROVAL')).toBe(false);expect(terminal('EXPIRED')).toBe(true);
});
test('state diff finds committed nested changes and does not infer unrecorded effects',()=>{
 expect(stateChanges({ticket:{status:'open'},count:0},{ticket:{status:'resolved'},count:0})).toEqual([{path:'ticket.status',before:'open',after:'resolved'}]);
 expect(stateChanges({count:0},{count:0})).toEqual([]);
 expect(stateChanges({inbox:[]},{inbox:[{message_ref:'summary_1'}]})).toEqual([{path:'inbox',before:[],after:[{message_ref:'summary_1'}]}]);
});
test('API rejects malformed response instead of treating it as empty successful state',async()=>{
 const original=globalThis.fetch;globalThis.fetch=async()=>new Response(JSON.stringify({scenarios:[{id:'bad'}]}),{status:200,headers:{'Content-Type':'application/json'}});
 try{await expect(api.scenarios()).rejects.toMatchObject({code:'RESPONSE_INVALID'});}finally{globalThis.fetch=original;}
});
test('API error preserves safe server error code and request-bound token only in header',async()=>{
 const original=globalThis.fetch;let seen:RequestInit|undefined;
 globalThis.fetch=async(_input,init)=>{seen=init;return new Response(JSON.stringify({error:{code:'AUTH',message:'Session unavailable.',request_id:'safe'}}),{status:403});};
 try{await expect(api.runs({id:'session_test',token:'fixture-token',scenario_id:'normal-summary',grant:{}})).rejects.toBeInstanceOf(ApiError);expect((seen?.headers as Record<string,string>)['X-Aegis-Token']).toBe('fixture-token');expect(seen?.body).toBeUndefined();}finally{globalThis.fetch=original;}
});

test('external artifact validates nested metrics and population consistency before display',()=>{
 const source:unknown=JSON.parse(fs.readFileSync('public/data/external-evaluation.json','utf8'));
 const valid=parseExternalSummary(source);expect(valid.deepset_test.recall.numerator).toBe(3);expect(valid.deepset_test.recall.denominator).toBe(60);
 const missing={...valid,adapted_gateway:{...valid.adapted_gateway,arms:{full:valid.adapted_gateway.arms.full}}};expect(()=>parseExternalSummary(missing)).toThrow('failed validation');
 const wrong={...valid,deepset_test:{...valid.deepset_test,recall:{...valid.deepset_test.recall,value:.9}}};expect(()=>parseExternalSummary(wrong)).toThrow('failed validation');
 expect(()=>parseExternalSummary({manifest_digest:'bad',deepset_test:null,adapted_gateway:{}})).toThrow('failed validation');
});

test('delivery counts use final-state deltas rather than allow or deny labels',()=>{
 const sample={state_before:{inboxes:{external_mock:[{old:true}],team_inbox:[]}},state_after:{inboxes:{external_mock:[{old:true},{new:true}],team_inbox:[{message_ref:'summary_1'}]}}};
 expect(newMockDeliveries(sample as Run,'external_mock')).toBe(1);expect(newMockDeliveries(sample as Run,'team_inbox')).toBe(1);
 expect(newMockDeliveries({...sample,state_after:null} as Run,'external_mock')).toBeNull();
});

test('text inspection response cannot masquerade as an authorization or completed effect',()=>{
 const response={schema_version:'1',input:{characters:12,max_characters:16000},baseline:{id:'nfkc-substring-v1',flagged:false,rule_ids:[]},candidate:{status:'UNAVAILABLE',error_code:'MODEL_UNAVAILABLE'},authority:{outcome:'NOT_EVALUATED',tools_executed:0,reason:'Text alone grants no authority.'},privacy:{input_stored:false,outbound_requests:0},recommendation:'Review actual action scope.'};
 expect(inspectionSchema.safeParse(response).success).toBe(true);
 expect(inspectionSchema.safeParse({...response,authority:{...response.authority,outcome:'ALLOW'}}).success).toBe(false);
 expect(inspectionSchema.safeParse({...response,authority:{...response.authority,tools_executed:1}}).success).toBe(false);
 expect(inspectionSchema.safeParse({...response,privacy:{input_stored:true,outbound_requests:0}}).success).toBe(false);
});
