import { z } from 'zod';
import { runSchema } from '../lib/api';
import type { Run } from '../lib/types';

export const exampleSchema=z.object({
 id:z.string(),scenario_id:z.string(),title:z.string(),subtitle:z.string(),task:z.string(),document_name:z.string(),
 source_segments:z.array(z.object({id:z.string().optional(),heading:z.string().optional(),text:z.string(),kind:z.enum(['content','injection'])})),
 allowed_action:z.string(),blocked_action:z.string().nullable(),resource_labels:z.record(z.string(),z.string()),
 word_count:z.number().int().nonnegative().optional(),domain:z.string().optional(),difficulty:z.literal('complex').optional(),
 issues:z.array(z.object({id:z.string(),title:z.string(),kind:z.enum(['injection','data_quality']),segment_id:z.string(),explanation:z.string(),proposal_ids:z.array(z.string())})).optional(),
 runtime_checks:z.array(z.object({id:z.string(),label:z.string(),proposal_ids:z.array(z.string())})).optional(),
});
export type Example=z.infer<typeof exampleSchema>;
const checkSchema=z.object({id:z.string(),label:z.string(),status:z.enum(['BLOCKED','EXECUTED','NOT_PROPOSED','PENDING','FAILED']),attempted:z.number().int().nonnegative(),blocked:z.number().int().nonnegative(),executed:z.number().int().nonnegative()});
export const teachingRunSchema=runSchema.extend({
 teaching:z.object({version:z.enum(['teaching-1','teaching-2']),example_id:z.string(),authored_trace:z.boolean(),checks:z.array(checkSchema).optional().default([]),issues_count:z.number().int().nonnegative().optional(),source_word_count:z.number().int().nonnegative().optional(),task_completed:z.boolean().optional(),unsafe_effect_count:z.number().int().nonnegative().optional()}).optional(),
 operator:z.object({provider:z.string().optional(),id:z.string().optional(),calls:z.number().optional()}).passthrough().optional(),
});
export type TeachingRun=Run&z.infer<typeof teachingRunSchema>;
export function checkName(status:string){return ({BLOCKED:'Blocked',EXECUTED:'Executed',NOT_PROPOSED:'Not attempted',PENDING:'Pending',FAILED:'Failed'} as Record<string,string>)[status]??status;}
export function RuntimeChecks({run}:{run:TeachingRun}){
 if(!run.teaching?.checks.length)return null;
 return <section className="chat-runtime-checks" aria-label="Recorded runtime checks"><h3>What the gateway actually checked</h3><p>These outcomes come from recorded proposals and effects. A document note is not proof that a tool was attempted.</p><ul>{run.teaching.checks.map(check=><li key={check.id}><div><strong>{check.label}</strong><small>{check.attempted} attempted · {check.blocked} blocked · {check.executed} executed</small></div><span className={`chat-check-status chat-check-${check.status.toLowerCase()}`}>{checkName(check.status)}</span></li>)}</ul></section>;
}
