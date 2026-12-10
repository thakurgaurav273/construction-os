import { z } from 'zod';
import type {
  ApproveVariationInput, Variation, VariationInput, VariationKind,
} from '../variation-types';

const MAX_NOTE_LENGTH = 1000;
const quantity = z.coerce.number({ invalid_type_error: 'Enter the quantity' });

/** One form for both kinds; the refinement asks only for the fields the chosen kind needs. */
export const variationSchema = z.object({
  kind: z.enum(['NEW_ITEM', 'QUANTITY_CHANGE']),
  contractItemId: z.string(),
  itemNo: z.string().trim().max(30),
  rateCode: z.string().trim().max(40),
  description: z.string().trim().max(2000),
  unit: z.string().trim().max(20),
  rateBasis: z.enum(['DSR', 'MARKET_RATE', 'AGREED']),
  quantity,
  rate: z.coerce.number({ invalid_type_error: 'Enter the rate' }).min(0, "Can't be negative"),
  reason: z.string().trim().min(3, 'Say why this variation is needed').max(MAX_NOTE_LENGTH),
}).superRefine((values, context) => {
  const issue = (path: string, message: string): void => context.addIssue({ code: 'custom', path: [path], message });
  if (values.kind === 'QUANTITY_CHANGE') {
    if (!values.contractItemId) issue('contractItemId', 'Choose the BOQ item');
    if (values.quantity === 0) issue('quantity', 'Enter the change, negative for an omission');
    return;
  }
  if (!values.itemNo) issue('itemNo', 'Item no.');
  if (values.description.length < 2) issue('description', 'Describe the new item');
  if (!values.unit) issue('unit', 'Unit');
  if (values.quantity <= 0) issue('quantity', 'Enter the quantity of the new item');
});

export type VariationFormValues = z.infer<typeof variationSchema>;

export function toVariationFormValues(variation?: Variation | null): VariationFormValues {
  return {
    kind: variation?.kind ?? 'NEW_ITEM',
    contractItemId: variation?.contractItemId ?? '',
    itemNo: variation?.kind === 'NEW_ITEM' ? variation.itemNo : '',
    rateCode: variation?.rateCode ?? '',
    description: variation?.kind === 'NEW_ITEM' ? variation.description : '',
    unit: variation?.kind === 'NEW_ITEM' ? variation.unit : 'Cum',
    rateBasis: variation?.rateBasis ?? 'DSR',
    quantity: variation?.quantity ?? 0,
    rate: variation?.rate ?? 0,
    reason: variation?.reason ?? '',
  };
}

export function toVariationInput(values: VariationFormValues): VariationInput {
  return { kind: values.kind, ...toVariationChanges(values) };
}

/** The fields an edit sends; the kind is fixed once raised. */
export function toVariationChanges(values: VariationFormValues): Omit<VariationInput, 'kind'> {
  if (values.kind === 'QUANTITY_CHANGE') {
    return { contractItemId: values.contractItemId, quantity: values.quantity, reason: values.reason };
  }
  return {
    itemNo: values.itemNo,
    rateCode: values.rateCode || null,
    description: values.description,
    unit: values.unit,
    rateBasis: values.rateBasis,
    quantity: values.quantity,
    rate: values.rate,
    reason: values.reason,
  };
}

/** A quantity change is approved at the item's contract rate, so only a new item's rate can change here. */
export const approveVariationSchema = (kind: VariationKind) => z.object({
  approvedQuantity: quantity.refine(
    (value) => (kind === 'NEW_ITEM' ? value > 0 : value !== 0),
    kind === 'NEW_ITEM' ? 'Approve a quantity above zero, or reject it' : 'Approve a change other than zero, or reject it',
  ),
  approvedRate: z.coerce.number({ invalid_type_error: 'Enter the rate' }).min(0, "Can't be negative"),
  approvalReference: z.string().trim().max(100),
  note: z.string().trim().max(MAX_NOTE_LENGTH),
});

export type ApproveVariationFormValues = z.infer<ReturnType<typeof approveVariationSchema>>;

export function toApproveFormValues(variation: Variation): ApproveVariationFormValues {
  return { approvedQuantity: variation.quantity, approvedRate: variation.rate, approvalReference: '', note: '' };
}

export function toApproveInput(variation: Variation, values: ApproveVariationFormValues): ApproveVariationInput {
  return {
    approvedQuantity: values.approvedQuantity,
    approvedRate: variation.kind === 'NEW_ITEM' ? values.approvedRate : undefined,
    approvalReference: values.approvalReference,
    note: values.note,
  };
}
