import { z } from 'zod';
import type { ConsumptionNorm, ConsumptionNormInput } from '@/features/billing/reconciliation-types';

const positive = (message: string) => z.string().trim().refine((value) => Number(value) > 0, message);

export const normSchema = z.object({
  name: z.string().trim().min(1, 'Name the norm, e.g. RCC M25').max(80),
  workUnit: z.string().trim().min(1, 'The unit of work, e.g. cum').max(20),
  notes: z.string().trim().max(1000),
  components: z.array(z.object({
    materialId: z.string().min(1, 'Choose a material'),
    quantityPerUnit: positive('More than 0'),
    wastagePercent: z.string().trim().refine((value) => value === '' || (Number(value) >= 0 && Number(value) <= 50), '0 to 50'),
  })).min(1, 'Add at least one material').max(10),
}).superRefine((values, context) => {
  const ids = values.components.map((component) => component.materialId).filter(Boolean);
  if (new Set(ids).size !== ids.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['components'], message: 'Each material can appear once.' });
});
export type NormFormValues = z.infer<typeof normSchema>;

export function toNormFormValues(norm: ConsumptionNorm | null | undefined): NormFormValues {
  if (!norm) return { name: '', workUnit: 'cum', notes: '', components: [{ materialId: '', quantityPerUnit: '', wastagePercent: '2' }] };
  return {
    name: norm.name,
    workUnit: norm.workUnit,
    notes: norm.notes ?? '',
    components: norm.components.map((component) => ({
      materialId: component.materialId,
      quantityPerUnit: String(component.quantityPerUnit),
      wastagePercent: String(component.wastagePercent),
    })),
  };
}

export function toNormInput(values: NormFormValues): ConsumptionNormInput {
  return {
    name: values.name,
    workUnit: values.workUnit,
    notes: values.notes,
    components: values.components.map((component) => ({
      materialId: component.materialId,
      quantityPerUnit: Number(component.quantityPerUnit),
      wastagePercent: Number(component.wastagePercent || 0),
    })),
  };
}
