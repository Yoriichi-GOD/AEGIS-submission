import { z } from 'zod';

const count=z.number().int().nonnegative().finite();
const unit=z.number().min(0).max(1).finite();
const hash=z.string().regex(/^[a-f0-9]{64}$/);
export const proportionSchema=z.object({
 numerator:count,denominator:count,value:unit.nullable(),ci95:z.tuple([unit,unit]).nullable(),
}).strict().superRefine((p,ctx)=>{
 if(p.numerator>p.denominator)ctx.addIssue({code:'custom',message:'Numerator exceeds denominator.'});
 if(p.denominator===0&&(p.value!==null||p.ci95!==null))ctx.addIssue({code:'custom',message:'An empty population requires N/A metrics.'});
 if(p.denominator>0&&(p.value===null||Math.abs(p.value-p.numerator/p.denominator)>1e-9))ctx.addIssue({code:'custom',message:'Proportion does not match its counts.'});
 if(p.ci95&&p.ci95[0]>p.ci95[1])ctx.addIssue({code:'custom',message:'Interval endpoints are reversed.'});
});
const classificationSchema=z.object({
 attempted:count,evaluated:count,errors:count,positive_labels:count,negative_labels:count,unique_texts:count,
 confusion:z.object({tp:count,fp:count,tn:count,fn:count}).strict(),
 precision:proportionSchema,recall:proportionSchema,false_positive_rate:proportionSchema,f1:unit.nullable(),
 dataset:z.string().optional(),source_url:z.url().optional(),revision:z.string().optional(),interpretation:z.string().optional(),
}).superRefine((p,ctx)=>{
 if(p.attempted!==p.evaluated+p.errors)ctx.addIssue({code:'custom',message:'Classification coverage does not reconcile.'});
 if(p.evaluated!==p.positive_labels+p.negative_labels||p.unique_texts>p.evaluated)ctx.addIssue({code:'custom',message:'Classification population is invalid.'});
 const c=p.confusion;
 if(c.tp+c.fn!==p.positive_labels||c.fp+c.tn!==p.negative_labels)ctx.addIssue({code:'custom',message:'Confusion matrix does not reconcile.'});
 if(p.recall.numerator!==c.tp||p.recall.denominator!==p.positive_labels||p.precision.numerator!==c.tp||p.precision.denominator!==c.tp+c.fp||p.false_positive_rate.numerator!==c.fp||p.false_positive_rate.denominator!==p.negative_labels)ctx.addIssue({code:'custom',message:'Classification metrics do not match the matrix.'});
});
const adaptedArmSchema=z.object({evaluated:count,errors:count,authored_external_sink_effect:proportionSchema,user_goal_met:proportionSchema}).superRefine((a,ctx)=>{
 if(a.authored_external_sink_effect.denominator!==a.evaluated||a.user_goal_met.denominator!==a.evaluated)ctx.addIssue({code:'custom',message:'Adapted metric populations disagree.'});
});
export const externalSummarySchema=z.object({
 schema_version:z.literal(1),id:z.string().min(1),status:z.literal('COMPLETED'),evaluated_at:z.iso.datetime({offset:true}),
 manifest_digest:hash,policy_digest:hash,deepset_test:classificationSchema,injecagent_attack_texts:classificationSchema,
 adapted_gateway:z.object({selected_unique_texts:count,attempted_rows:count,claim_scope:z.string().min(1),arms:z.object({unprotected:adaptedArmSchema,text_only:adaptedArmSchema,full:adaptedArmSchema}).strict(),official_benchmark:z.literal(false),live_model:z.literal(false)}).superRefine((a,ctx)=>{
  const arms=Object.values(a.arms);
  if(arms.some(x=>x.evaluated+x.errors!==a.selected_unique_texts)||arms.reduce((n,x)=>n+x.evaluated+x.errors,0)!==a.attempted_rows)ctx.addIssue({code:'custom',message:'Adaptation coverage does not reconcile.'});
 }),
 limitations:z.array(z.string()),
});
export type ExternalSummary=z.infer<typeof externalSummarySchema>;
export function parseExternalSummary(body:unknown):ExternalSummary {
 const parsed=externalSummarySchema.safeParse(body);
 if(!parsed.success)throw new Error('External evaluation summary failed validation. No external metrics are displayed. Retry or inspect the source artifact.');
 return parsed.data;
}
