import {z} from 'zod';
import {request} from './api';

export const semanticStatusSchema=z.object({schema_version:z.literal('1'),configured:z.boolean(),busy:z.boolean(),model_id:z.string(),model_revision:z.string(),model_digest:z.string().regex(/^[a-f0-9]{64}$/),promotion_status:z.enum(['RESEARCH_ONLY','PROMOTED_ADVISORY']),max_input_chars:z.literal(16000),max_wait_seconds:z.literal(30),max_windows:z.literal(8)}).strict();
const resultSchema=z.object({score:z.number().finite().min(0).max(1).nullable(),threshold:z.literal(.5),flagged:z.boolean().nullable(),input_chars:z.number().int().min(1).max(16000),processed_tokens:z.number().int().nonnegative(),total_tokens:z.number().int().nonnegative(),windows:z.number().int().min(1),max_windows:z.literal(8),truncated:z.boolean(),latency_ms:z.number().finite().nonnegative(),request_ms:z.number().finite().nonnegative()}).strict();
export const semanticResultSchema=z.object({schema_version:z.literal('1'),status:z.enum(['AVAILABLE','INCOMPLETE_COVERAGE','UNAVAILABLE','BUSY','TIMEOUT']),reason:z.string(),model:z.object({id:z.string(),revision:z.string(),digest:z.string().regex(/^[a-f0-9]{64}$/),promotion_status:z.enum(['RESEARCH_ONLY','PROMOTED_ADVISORY'])}).strict(),result:resultSchema.nullable(),error_code:z.string().nullable(),authority:z.object({outcome:z.literal('NOT_EVALUATED'),tools_executed:z.literal(0)}).strict(),privacy:z.object({input_stored:z.literal(false),outbound_requests:z.literal(0)}).strict()}).strict().superRefine((value,ctx)=>{
 const r=value.result;
 if(value.status==='AVAILABLE'&&(!r||r.score===null||r.flagged!==((r.score??0)>=r.threshold)||r.truncated||r.windows>8||r.processed_tokens!==r.total_tokens))ctx.addIssue({code:'custom',message:'Invalid complete semantic result'});
 if(value.status==='INCOMPLETE_COVERAGE'&&(!r||r.score!==null||r.flagged!==null||!r.truncated||r.windows<=8||r.processed_tokens!==0))ctx.addIssue({code:'custom',message:'Partial coverage must remain unscored'});
 if(!['AVAILABLE','INCOMPLETE_COVERAGE'].includes(value.status)&&r!==null)ctx.addIssue({code:'custom',message:'Failure cannot contain a score'});
});
export type SemanticStatus=z.infer<typeof semanticStatusSchema>;
export type SemanticResult=z.infer<typeof semanticResultSchema>;
export const semanticApi={status:(signal?:AbortSignal)=>request<SemanticStatus>('/inspect/semantic/status',{signal},undefined,semanticStatusSchema),inspect:(text:string,signal?:AbortSignal)=>request<SemanticResult>('/inspect/semantic',{method:'POST',body:JSON.stringify({text}),signal},undefined,semanticResultSchema)};
