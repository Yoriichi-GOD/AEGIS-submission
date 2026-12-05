import { z } from 'zod';
import { request, runSchema } from '../lib/api';
import type { Run, Session } from '../lib/types';
import { challengeIdSchema, roomSchema, type RoomCommand, type RoomState } from './types';
const configSchema=z.object({relay_configured:z.boolean(),relay_url:z.string().nullable(),join_base_url:z.string().nullable(),challenge_ids:z.array(challengeIdSchema)}).strict();
export type SiegeConfig=z.infer<typeof configSchema>;
const roomResponse=z.object({state:roomSchema}).strict();
const executeSchema=z.object({session:z.object({id:z.string(),token:z.string(),grant:z.record(z.string(),z.unknown()),scenario_id:challengeIdSchema.optional()}).passthrough(),runs:z.array(runSchema)}).strict();
const post=(data:unknown)=>({method:'POST',body:JSON.stringify(data)});
export const relayClient={
 config:()=>request<SiegeConfig>('/siege/config',{},undefined,configSchema),
 create:(token:string)=>request<{state:RoomState;join_url:string}>('/siege/relay/rooms',post({}),token,z.object({state:roomSchema,join_url:z.string()}).strict()),
 state:(token:string,code:string)=>request<{state:RoomState}>(`/siege/relay/rooms/${encodeURIComponent(code)}`,{},token,roomResponse),
 command:(token:string,code:string,command:RoomCommand)=>request<{state:RoomState}>(`/siege/relay/rooms/${encodeURIComponent(code)}/command`,post(command),token,roomResponse),
 recover:(token:string,code:string,roundId:string)=>request<{session:Session;runs:Run[]}>(`/siege/relay/rooms/${encodeURIComponent(code)}/execution?round_id=${encodeURIComponent(roundId)}`,{},token,executeSchema),
 execute:(token:string,code:string,roundId:string)=>request<{session:Session;runs:Run[]}>(`/siege/relay/rooms/${encodeURIComponent(code)}/execute`,post({round_id:roundId}),token,executeSchema),
 publish:(token:string,code:string,roundId:string,runIds:string[])=>request<{state:RoomState}>(`/siege/relay/rooms/${encodeURIComponent(code)}/results`,post({round_id:roundId,run_ids:runIds}),token,roomResponse),
};
