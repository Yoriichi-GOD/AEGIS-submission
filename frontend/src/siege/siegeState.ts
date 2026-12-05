import { useSyncExternalStore } from 'react';
import { snapshotSchema, type StageSnapshot } from './types';
export const snapshotKey='aegis.siege.presentation.v1';
const channelName='aegis.siege.presentation.v1';
export const initialSnapshot:StageSnapshot={version:1,revision:0,updatedAt:0,challengeId:'external-sink',mode:'offline',view:'arena',roomReceivedAt:0,phase:'idle',message:'Every kingdom has something worth protecting.',records:[],playbackArm:'full',cursor:0,paused:false,speed:1,replay:false,room:null,joinUrl:null,history:[]};
let snapshot:StageSnapshot=initialSnapshot;
const listeners=new Set<()=>void>();
let channel:BroadcastChannel|null=null;
function receive(value:unknown){
 const parsed=snapshotSchema.safeParse(value);if(!parsed.success)return false;
 if(parsed.data.updatedAt<snapshot.updatedAt||(parsed.data.updatedAt===snapshot.updatedAt&&parsed.data.revision<=snapshot.revision))return false;
 snapshot=parsed.data;listeners.forEach(l=>l());return true;
}
if(typeof window!=='undefined'){
 try{const raw=localStorage.getItem(snapshotKey);if(raw)receive(JSON.parse(raw));}catch{/* Malformed or unavailable storage is ignored; it never starts execution. */}
 if(typeof BroadcastChannel!=='undefined'){channel=new BroadcastChannel(channelName);channel.onmessage=e=>receive(e.data);}
 window.addEventListener('storage',e=>{if(e.key===snapshotKey&&e.newValue)try{receive(JSON.parse(e.newValue));}catch{/* Ignore invalid imported presentation data. */}});
}
export function getSnapshot(){return snapshot;}
export function updateSnapshot(update:Partial<StageSnapshot>|((s:StageSnapshot)=>Partial<StageSnapshot>)){
 const patch=typeof update==='function'?update(snapshot):update;
 const candidate=snapshotSchema.parse({...snapshot,...patch,...(patch.room!==undefined?{roomReceivedAt:Date.now()}:{}),revision:snapshot.revision+1,updatedAt:Math.max(Date.now(),snapshot.updatedAt+1)});
 snapshot=candidate;listeners.forEach(l=>l());channel?.postMessage(candidate);
 try{localStorage.setItem(snapshotKey,JSON.stringify(candidate));}catch{/* The live channel still works when storage is unavailable. */}
 return candidate;
}
export function useSiegeSnapshot(){return useSyncExternalStore(callback=>{listeners.add(callback);return()=>{listeners.delete(callback);};},getSnapshot,()=>initialSnapshot);}
