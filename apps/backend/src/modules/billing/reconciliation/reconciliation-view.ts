import type { ContractDirection } from '@prisma/client';
import type { ConsumptionBalance } from './reconciliation-math';

export interface ReconciliationItemView {
  itemId: string;
  itemNo: string;
  description: string;
  unit: string;
  certifiedQuantity: number;
  norm: { id: string; name: string; workUnit: string } | null;
}

export interface ReconciliationBreakdownView {
  itemNo: string;
  description: string;
  itemUnit: string;
  certifiedQuantity: number;
  quantityPerUnit: number;
  wastagePercent: number;
  theoretical: number;
  allowance: number;
}

export interface ClientSupplyBalanceView {
  issueRate: number;
  penalRate: number;
  received: number;
  returnedToClient: number;
  /** Received less handed back less issued to site: still in our stores, to use or return. */
  inStores: number;
  /** Excess consumption at the penal rate. */
  penalRecovery: number;
}

export interface ReconciliationMaterialView extends ConsumptionBalance {
  materialId: string;
  name: string;
  unit: string;
  issued: number;
  returned: number;
  breakdown: ReconciliationBreakdownView[];
  clientSupply: ClientSupplyBalanceView | null;
}

/** Theoretical against actual consumption on one contract, as at a day. */
export interface ReconciliationView {
  contract: { id: string; code: string; title: string; reference: string | null; direction: ContractDirection };
  project: { id: string; name: string };
  partyName: string | null;
  /** YYYY-MM-DD, or null for everything to date. */
  asOf: string | null;
  /** Where actual consumption comes from: every issue to the project, or issues to this subcontractor. */
  issueScope: 'PROJECT' | 'SUBCONTRACT';
  items: ReconciliationItemView[];
  materials: ReconciliationMaterialView[];
  totals: { itemsWithNorms: number; certifiedItemsWithoutNorms: number; penalRecovery: number };
}
