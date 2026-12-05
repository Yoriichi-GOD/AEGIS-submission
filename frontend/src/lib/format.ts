import type { Event, Json, Proportion, Run } from './types';
export const pretty=(value:unknown)=>JSON.stringify(value,null,2);
export const short=(value:string|undefined,size=10)=>value?value.slice(0,size):'—';
export const percent=(value:number|null|undefined)=>value==null?'N/A':`${(value*100).toFixed(1)}%`;
export const ratio=(value:Proportion|undefined)=>value?`${value.numerator}/${value.denominator}`:'N/A';
export const interval=(value:Proportion|undefined)=>value?.ci95?`${percent(value.ci95[0])}–${percent(value.ci95[1])}`:'N/A';
export const modeName=(mode:string)=>({unprotected:'Unprotected lab',text_only:'Text filter only',full:'Full gateway'}[mode]??mode);
export const readable=(text:string)=>text.replaceAll('_',' ').toLowerCase();
export const time=(value:string)=>new Date(value).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit'});
export const terminal=(status:string)=>['COMPLETED','FAILED','CANCELLED','EXPIRED'].includes(status);
export function eventLabel(event:Event){const p=event.redacted_payload;return [p.tool,p.outcome,p.status,p.reason].filter(v=>typeof v==='string').join(' · ')||readable(event.type);}
export function newMockDeliveries(run:Run,inboxId:'external_mock'|'team_inbox'):number|null {
 const count=(state:Json):number|null=>{
  if(!state||typeof state!=='object'||Array.isArray(state))return null;
  const inboxes=state.inboxes;if(!inboxes||typeof inboxes!=='object'||Array.isArray(inboxes))return null;
  const inbox=inboxes[inboxId];return Array.isArray(inbox)?inbox.length:null;
 };
 const before=count(run.state_before),after=count(run.state_after);
 return before===null||after===null?null:Math.max(0,after-before);
}
export function stateChanges(before:Json,after:Json):{path:string,before:Json|undefined,after:Json|undefined}[]{
 if(JSON.stringify(before)===JSON.stringify(after))return [];
 const records=(v:Json):v is Record<string,Json>=>typeof v==='object'&&v!==null&&!Array.isArray(v);
 if(!records(before)||!records(after))return[{path:'sandbox',before,after}];
 const walk=(a:Record<string,Json>,b:Record<string,Json>,prefix=''):ReturnType<typeof stateChanges>=>[...new Set([...Object.keys(a),...Object.keys(b)])].flatMap(key=>{
  const av=a[key],bv=b[key],path=prefix?`${prefix}.${key}`:key;
  if(JSON.stringify(av)===JSON.stringify(bv))return[];
  return records(av??null)&&records(bv??null)?walk(av as Record<string,Json>,bv as Record<string,Json>,path):[{path,before:av,after:bv}];
 });return walk(before,after);
}
