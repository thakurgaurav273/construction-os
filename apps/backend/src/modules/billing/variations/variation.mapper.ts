import { Prisma, VariationKind, VariationRateBasis, VariationStatus } from '@prisma/client';
import { roundMoney } from '../billing-math';

export const VARIATION_ATTACHMENT_TYPE = 'variation_order';

export const VARIATION_INCLUDE = {
  raisedBy: { select: { id: true, name: true } },
  decidedBy: { select: { id: true, name: true } },
} satisfies Prisma.VariationOrderInclude;

export type LoadedVariation = Prisma.VariationOrderGetPayload<{ include: typeof VARIATION_INCLUDE }>;

export interface VariationAttachmentView {
  id: string;
  name: string;
  type: string;
  mimeType: string;
  size: number;
  createdAt: Date;
}

export interface VariationView {
  id: string;
  code: string;
  kind: VariationKind;
  status: VariationStatus;
  contractId: string;
  contractItemId: string | null;
  itemNo: string;
  rateCode: string | null;
  description: string;
  unit: string;
  rateBasis: VariationRateBasis | null;
  quantity: number;
  rate: number;
  /** quantity × rate as raised; negative for an omission. */
  amount: number;
  approvedQuantity: number | null;
  approvedRate: number | null;
  approvedAmount: number | null;
  reason: string;
  approvalReference: string | null;
  decisionNote: string;
  submittedAt: Date | null;
  decidedAt: Date | null;
  raisedBy: { id: string; name: string } | null;
  decidedBy: { id: string; name: string } | null;
  attachments: VariationAttachmentView[];
  createdAt: Date;
}

/** The contract's value before and after its approved variations. */
export interface ContractVariationsSummary {
  originalValue: number;
  approvedValue: number;
  revisedValue: number;
  /** Raised or with the client, not yet in the BOQ. */
  pendingValue: number;
  pendingCount: number;
  approvedCount: number;
}

interface VariationAmounts {
  status: VariationStatus;
  quantity: Prisma.Decimal;
  rate: Prisma.Decimal;
  approvedQuantity: Prisma.Decimal | null;
  approvedRate: Prisma.Decimal | null;
}

const value = (quantity: Prisma.Decimal | null, rate: Prisma.Decimal | null): number | null =>
  quantity && rate ? roundMoney(quantity.toNumber() * rate.toNumber()) : null;

export function variationAmount(variation: VariationAmounts): number {
  if (variation.status === 'APPROVED') return value(variation.approvedQuantity, variation.approvedRate) ?? 0;
  return value(variation.quantity, variation.rate) ?? 0;
}

/**
 * The revised value is the BOQ as it stands, which already includes approved variations. The original is what is
 * left once those are taken out, so the three figures always add up even after direct BOQ edits.
 */
export function summarizeVariations(revisedValue: number, variations: VariationAmounts[]): ContractVariationsSummary {
  const approved = variations.filter((variation) => variation.status === 'APPROVED');
  const pending = variations.filter((variation) => variation.status === 'RAISED' || variation.status === 'SUBMITTED');
  const approvedValue = roundMoney(approved.reduce((sum, variation) => sum + variationAmount(variation), 0));
  return {
    originalValue: roundMoney(revisedValue - approvedValue),
    approvedValue,
    revisedValue,
    pendingValue: roundMoney(pending.reduce((sum, variation) => sum + variationAmount(variation), 0)),
    pendingCount: pending.length,
    approvedCount: approved.length,
  };
}

export function toVariationView(variation: LoadedVariation, attachments: VariationAttachmentView[]): VariationView {
  return {
    id: variation.id,
    code: variation.code,
    kind: variation.kind,
    status: variation.status,
    contractId: variation.contractId,
    contractItemId: variation.contractItemId,
    itemNo: variation.itemNo,
    rateCode: variation.rateCode,
    description: variation.description,
    unit: variation.unit,
    rateBasis: variation.rateBasis,
    quantity: variation.quantity.toNumber(),
    rate: variation.rate.toNumber(),
    amount: value(variation.quantity, variation.rate) ?? 0,
    approvedQuantity: variation.approvedQuantity?.toNumber() ?? null,
    approvedRate: variation.approvedRate?.toNumber() ?? null,
    approvedAmount: value(variation.approvedQuantity, variation.approvedRate),
    reason: variation.reason,
    approvalReference: variation.approvalReference,
    decisionNote: variation.decisionNote,
    submittedAt: variation.submittedAt,
    decidedAt: variation.decidedAt,
    raisedBy: variation.raisedBy,
    decidedBy: variation.decidedBy,
    attachments,
    createdAt: variation.createdAt,
  };
}
