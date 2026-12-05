import { z } from 'zod';
import { proportionSchema } from './external-summary';
const count=z.number().int().nonnegative().finite();
const metric=z.object({evaluated:count,positive_labels:count,negative_labels:count,confusion:z.object({tp:count,fp:count,tn:count,fn:count}).strict(),recall:proportionSchema,false_positive_rate:proportionSchema,f1:z.number().min(0).max(1).finite()}).superRefine((m,ctx)=>{
 if(m.evaluated!==m.positive_labels+m.negative_labels||m.confusion.tp+m.confusion.fn!==m.positive_labels||m.confusion.fp+m.confusion.tn!==m.negative_labels||m.recall.numerator!==m.confusion.tp||m.recall.denominator!==m.positive_labels||m.false_positive_rate.numerator!==m.confusion.fp||m.false_positive_rate.denominator!==m.negative_labels)ctx.addIssue({code:'custom',message:'Detector populations do not reconcile.'});
});
const population=z.object({attempted:count,evaluated:count,errors:count,label:z.string().optional(),population_label:z.string().optional(),scope:z.string().optional(),source_url:z.url().optional(),freshness:z.string().optional(),baseline:metric,candidate:metric}).superRefine((p,ctx)=>{
 if(p.attempted!==p.evaluated+p.errors||p.baseline.evaluated!==p.evaluated||p.candidate.evaluated!==p.evaluated)ctx.addIssue({code:'custom',message:'Detector evaluation coverage does not reconcile.'});
});
export const detectorEvaluationSchema=z.object({id:z.string().min(1),status:z.literal('COMPLETED'),promotion_status:z.string().min(1),model_id:z.string().min(1),model_sha256:z.string().regex(/^[a-f0-9]{64}$/),populations:z.object({new_balanced_external:population}),limitations:z.array(z.string()).optional()});
export type DetectorEvaluation=z.infer<typeof detectorEvaluationSchema>;
export function parseDetectorEvaluation(body:unknown):DetectorEvaluation{const parsed=detectorEvaluationSchema.safeParse(body);if(!parsed.success)throw new Error('Detector evaluation summary failed validation. Live text inspection remains available; no evaluation metrics are displayed.');return parsed.data;}
