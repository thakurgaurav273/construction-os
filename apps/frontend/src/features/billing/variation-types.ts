/** Mirrors the backend's variations/variation.mapper.ts. Dates arrive as ISO strings. */

export type VariationKind = 'NEW_ITEM' | 'QUANTITY_CHANGE';
export type VariationRateBasis = 'DSR' | 'MARKET_RATE' | 'AGREED';
export type VariationStatus = 'RAISED' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';

export interface VariationAttachment {
  id: string;
  name: string;
  type: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

export interface Variation {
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
  /** New item: its quantity. Quantity change: the change, negative for an omission. */
  quantity: number;
  rate: number;
  amount: number;
  approvedQuantity: number | null;
  approvedRate: number | null;
  approvedAmount: number | null;
  reason: string;
  approvalReference: string | null;
  decisionNote: string;
  submittedAt: string | null;
  decidedAt: string | null;
  raisedBy: { id: string; name: string } | null;
  decidedBy: { id: string; name: string } | null;
  attachments: VariationAttachment[];
  createdAt: string;
}

export interface ContractVariationsSummary {
  originalValue: number;
  approvedValue: number;
  revisedValue: number;
  pendingValue: number;
  pendingCount: number;
  approvedCount: number;
}

export interface VariationInput {
  kind: VariationKind;
  contractItemId?: string;
  itemNo?: string;
  rateCode?: string | null;
  description?: string;
  unit?: string;
  rateBasis?: VariationRateBasis;
  quantity: number;
  rate?: number;
  reason: string;
}

export interface ApproveVariationInput {
  approvedQuantity: number;
  approvedRate?: number;
  approvalReference: string;
  note: string;
}
