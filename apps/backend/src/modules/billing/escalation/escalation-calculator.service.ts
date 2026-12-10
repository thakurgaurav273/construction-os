import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { roundMoney } from '../billing-math';
import { averageIndex, escalationAmount, monthKey, monthsBetween, startOfNextMonth } from './escalation-math';

export interface MonthlyIndex {
  month: string;
  value: number;
}

export interface EscalationLineWorking {
  name: string;
  seriesName: string;
  sharePercent: number;
  baseIndex: number;
  currentIndex: number;
  monthlyIndices: MonthlyIndex[];
  amount: number;
  sortOrder: number;
}

export interface EscalationSourceWorking {
  raBillId: string;
  grossAmount: number;
  excludedAmount: number;
}

export interface EscalationWorking {
  clauseName: string;
  baseMonth: Date;
  grossWorkDone: number;
  excludedAmount: number;
  workDoneValue: number;
  totalAmount: number;
  sources: EscalationSourceWorking[];
  lines: EscalationLineWorking[];
}

const label = (month: Date): string => month.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });

/**
 * Works out a period's price variation. W is the gross of the certified RA bills whose period ends in the
 * escalation period, less extra items approved at market rates (those rates are already current). Each RA bill
 * counts in one escalation bill only.
 */
@Injectable()
export class EscalationCalculatorService {
  async calculate(
    tx: Prisma.TransactionClient,
    contractId: string,
    periodFrom: Date,
    periodTo: Date,
    /** When recalculating a draft, its own RA bills are available to it again. */
    recalculatingBillId?: string,
  ): Promise<EscalationWorking> {
    const months = monthsBetween(periodFrom, periodTo);
    const rule = await tx.escalationRule.findUnique({
      where: { contractId },
      include: { components: { orderBy: { sortOrder: 'asc' }, include: { series: { select: { name: true } } } } },
    });
    if (!rule) throw new BadRequestException('Set up the escalation clause for this contract first.');
    if (rule.baseMonth >= periodFrom) throw new BadRequestException(`The period has to start after the base month (${label(rule.baseMonth)}).`);

    const bills = await tx.raBill.findMany({
      where: {
        contractId,
        status: 'CERTIFIED',
        isOpeningBalance: false,
        periodTo: { gte: periodFrom, lt: startOfNextMonth(periodTo) },
        OR: [{ escalationSource: null }, ...(recalculatingBillId ? [{ escalationSource: { billId: recalculatingBillId } }] : [])],
      },
      include: {
        lines: {
          where: { contractItem: { variations: { some: { kind: 'NEW_ITEM', rateBasis: 'MARKET_RATE', status: 'APPROVED' } } } },
          select: { certifiedQuantity: true, rate: true },
        },
      },
      orderBy: { sequence: 'asc' },
    });
    if (bills.length === 0) {
      throw new BadRequestException(`No certified RA bills end between ${label(periodFrom)} and ${label(periodTo)} that aren't already in an escalation bill.`);
    }

    const sources = bills.map((bill) => ({
      raBillId: bill.id,
      grossAmount: bill.grossAmount.toNumber(),
      excludedAmount: roundMoney(bill.lines.reduce((sum, line) => sum + (line.certifiedQuantity?.toNumber() ?? 0) * (line.rate?.toNumber() ?? 0), 0)),
    }));
    const grossWorkDone = roundMoney(sources.reduce((sum, source) => sum + source.grossAmount, 0));
    const excludedAmount = roundMoney(sources.reduce((sum, source) => sum + source.excludedAmount, 0));
    const workDoneValue = roundMoney(grossWorkDone - excludedAmount);

    const values = await tx.priceIndexValue.findMany({
      where: { seriesId: { in: rule.components.map((component) => component.seriesId) }, month: { in: [rule.baseMonth, ...months] } },
    });
    const lookup = new Map(values.map((entry) => [`${entry.seriesId}:${monthKey(entry.month)}`, entry.value.toNumber()]));
    const missing: string[] = [];
    const lines = rule.components.map((component, index) => {
      const read = (month: Date): number | undefined => lookup.get(`${component.seriesId}:${monthKey(month)}`);
      const gaps = [rule.baseMonth, ...months].filter((month) => read(month) === undefined);
      if (gaps.length > 0) missing.push(`${component.series.name} (${gaps.map(label).join(', ')})`);
      const monthlyIndices = months.map((month) => ({ month: monthKey(month), value: read(month) ?? 0 }));
      const baseIndex = read(rule.baseMonth) ?? 0;
      const currentIndex = gaps.length > 0 ? 0 : averageIndex(monthlyIndices.map((entry) => entry.value));
      const sharePercent = component.sharePercent.toNumber();
      return {
        name: component.name,
        seriesName: component.series.name,
        sharePercent,
        baseIndex,
        currentIndex,
        monthlyIndices,
        amount: gaps.length > 0 ? 0 : escalationAmount(workDoneValue, sharePercent, baseIndex, currentIndex),
        sortOrder: index,
      };
    });
    if (missing.length > 0) throw new BadRequestException(`Enter the missing index values first: ${missing.join('; ')}.`);

    return {
      clauseName: rule.clauseName,
      baseMonth: rule.baseMonth,
      grossWorkDone,
      excludedAmount,
      workDoneValue,
      totalAmount: roundMoney(lines.reduce((sum, line) => sum + line.amount, 0)),
      sources,
      lines,
    };
  }
}
