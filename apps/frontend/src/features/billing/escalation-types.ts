import type { ContractDirection } from './types';

export type PriceIndexSource = 'WPI' | 'CPI_IW' | 'RBI' | 'STATE' | 'OTHER';

/** Mirrors PriceIndexSeriesView in the backend's price-indices.service.ts. Months are YYYY-MM. */
export interface PriceIndexSeries {
  id: string;
  name: string;
  source: PriceIndexSource;
  notes: string;
  usedByContracts: number;
  values: { month: string; value: number }[];
}

export interface PriceIndexEntry {
  seriesId: string;
  month: string;
  /** null clears the month. */
  value: number | null;
}

export interface EscalationComponent {
  id: string;
  name: string;
  sharePercent: number;
  seriesId: string;
  seriesName: string;
  seriesSource: PriceIndexSource;
}

export interface EscalationRule {
  id: string;
  clauseName: string;
  baseMonth: string;
  notes: string;
  components: EscalationComponent[];
  escalableShare: number;
}

export interface EscalationRuleInput {
  clauseName: string;
  baseMonth: string;
  notes?: string;
  components: { name: string; sharePercent: number; seriesId: string }[];
}

export type EscalationBillStatus = 'DRAFT' | 'FINAL';

export interface EscalationBillSummary {
  id: string;
  code: string;
  periodFrom: string;
  periodTo: string;
  status: EscalationBillStatus;
  workDoneValue: number;
  totalAmount: number;
  finalisedAt: string | null;
}

export interface EscalationBillLine {
  name: string;
  seriesName: string;
  sharePercent: number;
  baseIndex: number;
  currentIndex: number;
  changePercent: number;
  monthlyIndices: { month: string; value: number }[];
  amount: number;
}

/** Mirrors EscalationBillDetailView in the backend's escalation-bill.mapper.ts. */
export interface EscalationBillDetail extends EscalationBillSummary {
  clauseName: string;
  baseMonth: string;
  grossWorkDone: number;
  excludedAmount: number;
  contract: { id: string; code: string; title: string; reference: string | null; direction: ContractDirection };
  project: { id: string; name: string };
  partyName: string | null;
  sources: { raBillId: string; code: string; periodFrom: string; periodTo: string; grossAmount: number; excludedAmount: number }[];
  lines: EscalationBillLine[];
  preparedBy: string | null;
  finalisedBy: string | null;
  createdAt: string;
}
