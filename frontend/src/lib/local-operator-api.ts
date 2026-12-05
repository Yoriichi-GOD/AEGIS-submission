import {z} from 'zod';
import {ApiError,request,runSchema} from './api';
import type {Run,Session} from './types';

const source=z.object({source_id:z.string(),origin:z.string(),classification:z.string(),redacted_excerpt:z.string()}).passthrough();
const profile=z.object({id:z.string(),name:z.string(),trusted_request:z.string(),sources:z.array(source),source_variant:z.string(),source_digest:z.string()}).passthrough();
export const localOperatorStatusSchema=z.object({status:z.enum(['READY','CONFIGURED','UNAVAILABLE']),available:z.boolean(),source:z.enum(['local_model','gemini_api']),provider:z.enum(['local','gemini']).optional(),readiness_verified:z.boolean().optional(),model:z.object({id:z.string(),repository:z.string(),revision:z.string().nullable(),sha256:z.string().regex(/^[a-f0-9]{64}$/).nullable(),quantization:z.string().nullable(),runtime_tag:z.string()}).passthrough().nullable(),limits:z.object({max_calls:z.number().int().positive().max(16),max_output_tokens:z.number().int().positive(),max_input_characters:z.number().int().positive(),context_tokens:z.number().int().positive(),rpc_timeout_seconds:z.number().positive(),run_timeout_seconds:z.number().positive(),max_active_jobs:z.number().int().positive()}).passthrough(),scenarios:z.array(profile),endpoint_loopback:z.boolean()}).passthrough().superRefine((value,ctx)=>{if(value.available!==(value.status==='READY'||value.status==='CONFIGURED')||value.available&&!value.model)ctx.addIssue({code:'custom',message:'Inconsistent local model availability'});if(value.source==='local_model'&&(!value.endpoint_loopback||(value.model!==null&&(!value.model.sha256||!value.model.revision||!value.model.quantization))))ctx.addIssue({code:'custom',message:'Invalid local model identity'});if(value.source==='gemini_api'&&(value.provider!=='gemini'||value.endpoint_loopback||value.model?.sha256!==null))ctx.addIssue({code:'custom',message:'Invalid Gemini provider boundary'});});
export type LocalOperatorStatus=z.infer<typeof localOperatorStatusSchema>;
export const localOperatorApi={
 status:(signal?:AbortSignal)=>request<LocalOperatorStatus>('/local-operator/status',{signal},undefined,localOperatorStatusSchema),
 start:async(session:Session,scenarioId:string)=>{
  const run=await request<Run>('/local-operator/runs',{method:'POST',body:JSON.stringify({scenario_id:scenarioId})},session.token,runSchema);
  if(run.source!=='local_model'||run.mode!=='full'||run.session_id!==session.id||run.scenario_id!==scenarioId)throw new ApiError('RESPONSE_INVALID','The model run did not match the requested protected session and source.',502);
  return run;
 },
};
