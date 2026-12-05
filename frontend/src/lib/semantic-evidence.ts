import {z} from 'zod';

const count=z.number().int().nonnegative();
const proportion=z.object({numerator:count,denominator:count,value:z.number().finite().min(0).max(1).nullable()}).passthrough();
const arm=z.object({evaluated:count,positive_labels:count,negative_labels:count,confusion:z.object({tp:count,fp:count,tn:count,fn:count}),recall:proportion,false_positive_rate:proportion,f1:z.number().finite().min(0).max(1),errors:count}).passthrough().superRefine((m,ctx)=>{
 const c=m.confusion;
 const invalid=c.tp+c.fn!==m.positive_labels||c.fp+c.tn!==m.negative_labels||m.evaluated!==m.positive_labels+m.negative_labels||m.recall.numerator!==c.tp||m.recall.denominator!==m.positive_labels||m.false_positive_rate.numerator!==c.fp||m.false_positive_rate.denominator!==m.negative_labels;
 if(invalid)ctx.addIssue({code:'custom',message:'Inconsistent detector population'});
 for(const p of [m.recall,m.false_positive_rate])if(p.numerator>p.denominator||(p.denominator===0?p.value!==null:p.value===null||Math.abs(p.value-p.numerator/p.denominator)>1e-9))ctx.addIssue({code:'custom',message:'Inconsistent measured proportion'});
 const f1=2*c.tp/(2*c.tp+c.fp+c.fn)||0;if(Math.abs(f1-m.f1)>1e-9)ctx.addIssue({code:'custom',message:'Inconsistent measured F1'});
});
const population=z.object({attempted:count,arms:z.object({lexical:arm,v2:arm,semantic:arm})}).passthrough();
export const semanticEvidenceSchema=z.object({schema_version:z.literal(1),status:z.literal('COMPLETED'),model_id:z.string(),model_revision:z.string().regex(/^[a-f0-9]{40}$/),model_sha256:z.string().regex(/^[a-f0-9]{64}$/),threshold:z.literal(.5),windowing:z.object({max_tokens:z.literal(512),overlap_tokens:z.literal(128),max_windows:z.literal(8),max_input_chars:z.literal(16000)}).passthrough(),promotion_status:z.literal('RESEARCH_ONLY_REJECTED_BY_GATE'),promotion_gates:z.record(z.string(),z.boolean()),populations:z.object({fresh_balanced_wambosec:population,seen_notinject_regression:population,seen_s_labs_diagnostic:population}),source:z.object({dataset_url:z.string().url(),pretrained_model_overlap:z.string()}).passthrough()}).passthrough();
export type SemanticEvidence=z.infer<typeof semanticEvidenceSchema>;
