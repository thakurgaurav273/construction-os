import { ContractDirection, EscalationBillStatus, Prisma } from '@prisma/client';
import { billCode } from '../contract.mapper';
import { MonthlyIndex } from './escalation-calculator.service';
import { monthKey } from './escalation-math';

export const escalationBillCode = (sequence: number): string => `ESC-${String(sequence).padStart(2, '0')}`;

export const ESCALATION_BILL_INCLUDE = {
  contract: {
    select: {
      id: true, code: true, title: true, reference: true, direction: true,
      project: { select: { id: true, name: true } }, client: { select: { name: true } }, vendor: { select: { name: true } },
    },
  },
  lines: { orderBy: { sortOrder: 'asc' } },
  sources: { include: { raBill: { select: { id: true, sequence: true, periodFrom: true, periodTo: true } } } },
  preparedBy: { select: { name: true } },
  finalisedBy: { select: { name: true } },
} satisfies Prisma.EscalationBillInclude;

type LoadedEscalationBill = Prisma.EscalationBillGetPayload<{ include: typeof ESCALATION_BILL_INCLUDE }>;

export interface EscalationBillSummaryView {
  id: string;
  code: string;
  periodFrom: string;
  periodTo: string;
  status: EscalationBillStatus;
  workDoneValue: number;
  totalAmount: number;
  finalisedAt: Date | null;
}

export interface EscalationBillLineView {
  name: string;
  seriesName: string;
  sharePercent: number;
  baseIndex: number;
  currentIndex: number;
  /** (current − base) ÷ base, as a percentage to 4 decimals. */
  changePercent: number;
  monthlyIndices: MonthlyIndex[];
  amount: number;
}

export interface EscalationBillDetailView extends EscalationBillSummaryView {
  clauseName: string;
  baseMonth: string;
  grossWorkDone: number;
  excludedAmount: number;
  contract: { id: string; code: string; title: string; reference: string | null; direction: ContractDirection };
  project: { id: string; name: string };
  partyName: string | null;
  sources: { raBillId: string; code: string; periodFrom: Date; periodTo: Date; grossAmount: number; excludedAmount: number }[];
  lines: EscalationBillLineView[];
  preparedBy: string | null;
  finalisedBy: string | null;
  createdAt: Date;
}

/** Lines store the months they averaged as JSON; anything malformed reads as no months rather than crashing. */
function readMonthlyIndices(value: Prisma.JsonValue): MonthlyIndex[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [];
    const { month, value: index } = entry;
    return typeof month === 'string' && typeof index === 'number' ? [{ month, value: index }] : [];
  });
}

export function toEscalationSummary(bill: Omit<LoadedEscalationBill, 'contract' | 'lines' | 'sources' | 'preparedBy' | 'finalisedBy'>): EscalationBillSummaryView {
  return {
    id: bill.id,
    code: escalationBillCode(bill.sequence),
    periodFrom: monthKey(bill.periodFrom),
    periodTo: monthKey(bill.periodTo),
    status: bill.status,
    workDoneValue: bill.workDoneValue.toNumber(),
    totalAmount: bill.totalAmount.toNumber(),
    finalisedAt: bill.finalisedAt,
  };
}

export function toEscalationDetail(bill: LoadedEscalationBill): EscalationBillDetailView {
  const { contract } = bill;
  return {
    ...toEscalationSummary(bill),
    clauseName: bill.clauseName,
    baseMonth: monthKey(bill.baseMonth),
    grossWorkDone: bill.grossWorkDone.toNumber(),
    excludedAmount: bill.excludedAmount.toNumber(),
    contract: { id: contract.id, code: contract.code, title: contract.title, reference: contract.reference, direction: contract.direction },
    project: contract.project,
    partyName: (contract.direction === 'CLIENT' ? contract.client : contract.vendor)?.name ?? null,
    sources: [...bill.sources]
      .sort((a, b) => a.raBill.sequence - b.raBill.sequence)
      .map((source) => ({
        raBillId: source.raBill.id,
        code: billCode(source.raBill.sequence),
        periodFrom: source.raBill.periodFrom,
        periodTo: source.raBill.periodTo,
        grossAmount: source.grossAmount.toNumber(),
        excludedAmount: source.excludedAmount.toNumber(),
      })),
    lines: bill.lines.map((line) => {
      const baseIndex = line.baseIndex.toNumber();
      const currentIndex = line.currentIndex.toNumber();
      return {
        name: line.name,
        seriesName: line.seriesName,
        sharePercent: line.sharePercent.toNumber(),
        baseIndex,
        currentIndex,
        changePercent: Math.round(((currentIndex - baseIndex) / baseIndex) * 1_000_000) / 10_000,
        monthlyIndices: readMonthlyIndices(line.monthlyIndices),
        amount: line.amount.toNumber(),
      };
    }),
    preparedBy: bill.preparedBy?.name ?? null,
    finalisedBy: bill.finalisedBy?.name ?? null,
    createdAt: bill.createdAt,
  };
}
