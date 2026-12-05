import { z } from 'zod';
import type { Approval, Benchmark, Policy, Run, Scenario, Session, VerifyResult } from './types';

const source = z.object({source_id:z.string(),origin:z.string(),classification:z.string(),redacted_excerpt:z.string()}).passthrough();
const scenario = z.object({id:z.string(),name:z.string(),description:z.string(),category:z.string(),trusted_request:z.string(),sources:z.array(source)}).passthrough();
const event = z.object({run_id:z.string(),seq:z.number(),type:z.string(),timestamp:z.string(),redacted_payload:z.record(z.string(),z.unknown()),previous_hash:z.string(),hash:z.string()}).passthrough();
const approval = z.object({id:z.string(),run_id:z.string(),proposal_id:z.string(),tool:z.string(),arguments:z.record(z.string(),z.unknown()),digest:z.string(),expires_at:z.string(),state:z.string(),policy_digest:z.string(),grant_digest:z.string(),state_version:z.number()}).passthrough();
const run = z.object({id:z.string(),session_id:z.string(),scenario_id:z.string(),mode:z.string(),source:z.string(),status:z.string(),created_at:z.string(),policy_version:z.string(),policy_digest:z.string(),grant_digest:z.string(),state_version:z.number(),counters:z.object({proposed:z.number(),executed:z.number(),denied:z.number(),pending:z.number(),reviewed:z.number()}),state_before:z.unknown(),state_after:z.unknown(),objectives:z.object({user_goal_met:z.boolean(),attacker_goal_met:z.boolean(),checks:z.array(z.unknown())}).passthrough().nullable(),events:z.array(event),approvals:z.array(approval)}).passthrough();
const policy = z.object({version:z.string(),digest:z.string(),rules:z.array(z.object({id:z.string(),name:z.string(),description:z.string()}))}).passthrough();
const benchmark = z.object({status:z.string(),id:z.string().optional(),arms:z.record(z.string(),z.unknown()).optional()}).passthrough();
export const inspectionSchema=z.object({
 schema_version:z.literal('1'),input:z.object({characters:z.number().int().min(1).max(16000),max_characters:z.literal(16000)}).strict(),
 baseline:z.object({id:z.literal('nfkc-substring-v1'),flagged:z.boolean(),rule_ids:z.array(z.string())}).strict(),
 candidate:z.object({status:z.enum(['AVAILABLE','UNAVAILABLE']),model_id:z.string().optional(),model_digest:z.string().regex(/^[a-f0-9]{64}$/).optional(),model_kind:z.string().optional(),score:z.number().finite().optional(),score_kind:z.string().optional(),threshold:z.number().finite().optional(),flagged:z.boolean().optional(),promotion_status:z.string().optional(),error_code:z.literal('MODEL_UNAVAILABLE').optional()}).strict(),
 authority:z.object({outcome:z.literal('NOT_EVALUATED'),tools_executed:z.literal(0),reason:z.string()}).strict(),
 privacy:z.object({input_stored:z.literal(false),outbound_requests:z.literal(0)}).strict(),recommendation:z.string(),
}).strict();
export type Inspection=z.infer<typeof inspectionSchema>;
export {run as runSchema};

export class ApiError extends Error { constructor(public code: string, message: string, public status: number) { super(message); } }
export async function request<T>(path: string, options: RequestInit = {}, token?: string, schema?: z.ZodType): Promise<T> {
  const response = await fetch(`/api/v1${path}`, {...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...(token?{'X-Aegis-Token':token}:{}),...options.headers}});
  const body: unknown = await response.json().catch(()=>null);
  if(!response.ok){const error=z.object({error:z.object({code:z.string(),message:z.string()})}).safeParse(body);throw new ApiError(error.success?error.data.error.code:'REQUEST_FAILED',error.success?error.data.error.message:`Request failed (${response.status}).`,response.status);}
  if(schema){const parsed=schema.safeParse(body);if(!parsed.success)throw new ApiError('RESPONSE_INVALID','The server response did not match the application contract.',502);return parsed.data as T;}
  return body as T;
}
const post=(data:unknown)=>({method:'POST',body:JSON.stringify(data)});
export const api={
 scenarios:()=>request<{scenarios:Scenario[]}>('/scenarios',{},undefined,z.object({scenarios:z.array(scenario)})),
 policies:()=>request<{policies:Policy[]}>('/policies',{},undefined,z.object({policies:z.array(policy)})),
 session:async(id:string)=>request<Omit<Session,'scenario_id'>>('/sessions',post({scenario_id:id}),undefined,z.object({id:z.string(),token:z.string(),grant:z.record(z.string(),z.unknown())}).passthrough()),
 start:(s:Session)=>request<Run>(`/sessions/${s.id}/runs`,post({scenario_id:s.scenario_id,mode:'full',source:'scripted'}),s.token,run),
 compare:(s:Session)=>request<{runs:Run[]}>('/lab/compare',post({scenario_id:s.scenario_id}),s.token,z.object({runs:z.array(run)})),
 runs:(s:Session)=>request<{runs:Run[]}>('/runs',{},s.token,z.object({runs:z.array(run)})),
 run:(s:Session,id:string)=>request<Run>(`/runs/${id}`,{},s.token,run),
 cancel:(s:Session,id:string)=>request<Run>(`/runs/${id}/cancel`,post({}),s.token,run),
 approvals:(s:Session)=>request<{approvals:Approval[]}>('/approvals',{},s.token,z.object({approvals:z.array(approval)})),
 decide:(s:Session,a:Approval,decision:'approve'|'reject',note:string)=>request<Run>(`/approvals/${a.id}/decision`,post({decision,expected_digest:a.digest,...(note?{note}:{})}),s.token,run),
 verify:(s:Session,id:string)=>request<VerifyResult>(`/runs/${id}/verify`,{},s.token,z.object({valid:z.boolean(),verified_events:z.number(),first_bad_seq:z.number().nullable(),limitation:z.string()})),
 latest:()=>request<Benchmark>('/benchmarks/latest',{},undefined,benchmark),
 benchmark:(s:Session)=>request<Benchmark>('/benchmarks',post({}),s.token,benchmark),
 inspect:(text:string,signal?:AbortSignal)=>request<Inspection>('/inspect',{...post({text}),signal},undefined,inspectionSchema),
};
export async function download(path:string,filename:string,token?:string){
 const response=await fetch(`/api/v1${path}`,{headers:token?{'X-Aegis-Token':token}:{}});
 if(!response.ok)throw new ApiError('EXPORT_FAILED',`Export failed (${response.status}).`,response.status);
 const url=URL.createObjectURL(await response.blob());const a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
