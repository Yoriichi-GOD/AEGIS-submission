import {z} from 'zod';
import type {Session} from './types';

export const SESSION_CACHE_KEY='aegis.tab-sessions.v1';
export const MAX_CACHED_SESSIONS=12;
export const MAX_CACHE_BYTES=16384;
export const MAX_CACHE_AGE_MS=8*60*60*1000;
const identifier=z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,63}$/);
const capability=z.object({id:identifier,token:z.string().regex(/^[A-Za-z0-9_-]{32,128}$/),scenario_id:identifier}).strict();
const cacheSchema=z.object({version:z.literal(1),savedAt:z.number().int().nonnegative(),sessions:z.array(capability).max(MAX_CACHED_SESSIONS),activeSessionId:identifier.nullable(),selectedRun:z.object({id:identifier,sessionId:identifier}).strict().nullable()}).strict();
export type CachedCapability=z.infer<typeof capability>;
export type SessionCache=z.infer<typeof cacheSchema>;
export type CacheIssue='invalid'|'expired'|'unavailable'|null;

function browserStorage():Storage|undefined{
 try{return typeof window==='undefined'?undefined:window.sessionStorage;}catch{return undefined;}
}
export function clearSessionCache(storage=browserStorage()):boolean{
 try{if(!storage)return false;storage.removeItem(SESSION_CACHE_KEY);return true;}catch{return false;}
}
export function readSessionCache(storage=browserStorage(),clock=Date.now()):{cache:SessionCache|null;issue:CacheIssue}{
 if(!storage)return {cache:null,issue:'unavailable'};
 try{
  const raw=storage.getItem(SESSION_CACHE_KEY);if(raw===null)return {cache:null,issue:null};
  if(raw.length>MAX_CACHE_BYTES)throw new Error('Invalid cache');
  const parsed=cacheSchema.safeParse(JSON.parse(raw));if(!parsed.success)throw new Error('Invalid cache');
  const cache=parsed.data,ids=new Set(cache.sessions.map(s=>s.id));
  if(ids.size!==cache.sessions.length||cache.activeSessionId!==null&&!ids.has(cache.activeSessionId)||cache.selectedRun!==null&&!ids.has(cache.selectedRun.sessionId))throw new Error('Invalid cache');
  if(cache.savedAt>clock+60000||clock-cache.savedAt>MAX_CACHE_AGE_MS){clearSessionCache(storage);return {cache:null,issue:'expired'};}
  return {cache,issue:null};
 }catch{clearSessionCache(storage);return {cache:null,issue:'invalid'};}
}
export function writeSessionCache(sessions:Session[],activeSessionId:string,selectedRun:{id:string;session_id:string}|null,storage=browserStorage(),clock=Date.now()):boolean{
 if(!storage)return false;
 try{
  if(!sessions.length)return clearSessionCache(storage);
  const priority=[activeSessionId,selectedRun?.session_id].filter(Boolean);
  const ordered=[...sessions.filter(s=>priority.includes(s.id)),...sessions.filter(s=>!priority.includes(s.id))].slice(0,MAX_CACHED_SESSIONS);
  const retained=new Set(ordered.map(s=>s.id));
  const cache:SessionCache={version:1,savedAt:clock,sessions:ordered.map(({id,token,scenario_id})=>({id,token,scenario_id})),activeSessionId:retained.has(activeSessionId)?activeSessionId:null,selectedRun:selectedRun&&retained.has(selectedRun.session_id)?{id:selectedRun.id,sessionId:selectedRun.session_id}:null};
  const parsed=cacheSchema.safeParse(cache);if(!parsed.success)return false;
  const raw=JSON.stringify(parsed.data);if(raw.length>MAX_CACHE_BYTES)return false;
  storage.setItem(SESSION_CACHE_KEY,raw);return true;
 }catch{return false;}
}
