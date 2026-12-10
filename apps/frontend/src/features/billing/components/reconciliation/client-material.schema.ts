import { z } from 'zod';

const amount = z.string().trim().refine((value) => value !== '' && Number(value) >= 0, 'Enter a rate');

export const clientSuppliesSchema = z.object({
  materials: z.array(z.object({
    materialId: z.string().min(1, 'Choose a material'),
    issueRate: amount,
    penalRate: amount,
  })).max(20),
}).superRefine((values, context) => {
  const ids = values.materials.map((entry) => entry.materialId).filter(Boolean);
  if (new Set(ids).size !== ids.length) context.addIssue({ code: z.ZodIssueCode.custom, path: ['materials'], message: 'Each material can appear once.' });
});
export type ClientSuppliesFormValues = z.infer<typeof clientSuppliesSchema>;

export const clientMovementSchema = z.object({
  type: z.enum(['RECEIVED', 'RETURNED']),
  materialId: z.string().min(1, 'Choose a material'),
  warehouseId: z.string().min(1, 'Choose a store'),
  quantity: z.string().trim().refine((value) => Number(value) > 0, 'More than 0'),
  movedOn: z.string().min(1, 'Pick the date'),
  challanNo: z.string().trim().max(60),
  note: z.string().trim().max(1000),
});
export type ClientMovementFormValues = z.infer<typeof clientMovementSchema>;
