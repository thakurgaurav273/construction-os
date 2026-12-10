import type { ContractDirection } from './types';

/** Mirrors ConsumptionNormView in the backend's consumption-norms.service.ts. */
export interface ConsumptionNorm {
  id: string;
  name: string;
  workUnit: string;
  notes: string | null;
  components: { materialId: string; materialName: string; materialUnit: string; quantityPerUnit: number; wastagePercent: number }[];
  usedByItems: number;
}

export interface ConsumptionNormInput {
  name: string;
  workUnit: string;
  notes?: string;
  components: { materialId: string; quantityPerUnit: number; wastagePercent: number }[];
}

export type ConsumptionStatus = 'WITHIN' | 'EXCESS' | 'SHORT' | 'NONE';

export interface ReconciliationItem {
  itemId: string;
  itemNo: string;
  description: string;
  unit: string;
  certifiedQuantity: number;
  norm: { id: string; name: string; workUnit: string } | null;
}

export interface ReconciliationMaterial {
  materialId: string;
  name: string;
  unit: string;
  theoretical: number;
  allowance: number;
  issued: number;
  returned: number;
  actual: number;
  variance: number;
  variancePercent: number | null;
  excess: number;
  status: ConsumptionStatus;
  breakdown: {
    itemNo: string;
    description: string;
    itemUnit: string;
    certifiedQuantity: number;
    quantityPerUnit: number;
    wastagePercent: number;
    theoretical: number;
    allowance: number;
  }[];
  clientSupply: {
    issueRate: number;
    penalRate: number;
    received: number;
    returnedToClient: number;
    inStores: number;
    penalRecovery: number;
  } | null;
}

/** Mirrors ReconciliationView in the backend's reconciliation-view.ts. */
export interface Reconciliation {
  contract: { id: string; code: string; title: string; reference: string | null; direction: ContractDirection };
  project: { id: string; name: string };
  partyName: string | null;
  asOf: string | null;
  issueScope: 'PROJECT' | 'SUBCONTRACT';
  items: ReconciliationItem[];
  materials: ReconciliationMaterial[];
  totals: { itemsWithNorms: number; certifiedItemsWithoutNorms: number; penalRecovery: number };
}

export type ClientMaterialMovementType = 'RECEIVED' | 'RETURNED';

export interface ClientMaterials {
  supplies: { materialId: string; name: string; unit: string; issueRate: number; penalRate: number; received: number; returnedToClient: number }[];
  movements: {
    id: string;
    code: string;
    type: ClientMaterialMovementType;
    materialName: string;
    unit: string;
    quantity: number;
    movedOn: string;
    warehouseName: string;
    challanNo: string | null;
    note: string | null;
    recordedBy: string;
  }[];
}

export interface ClientMaterialMovementInput {
  type: ClientMaterialMovementType;
  materialId: string;
  warehouseId: string;
  quantity: number;
  movedOn: string;
  challanNo?: string;
  note?: string;
}
