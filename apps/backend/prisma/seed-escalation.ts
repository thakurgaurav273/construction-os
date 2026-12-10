import { PriceIndexSource, PrismaClient } from '@prisma/client';
import { EscalationCalculatorService } from '../src/modules/billing/escalation/escalation-calculator.service';

// ─── Price escalation ─────────────────────────────────────────────────────────
// A monthly index table, a clause 10CC rule on CT-0001 and one final escalation bill, so the contract page and the
// index table have something to show. The index values are illustrative, not official figures.

interface SeriesSeed {
  name: string;
  source: PriceIndexSource;
  notes: string;
  /** January 2026, then the change each month after it. */
  start: number;
  monthlyChanges: number[];
}

const SERIES: SeriesSeed[] = [
  { name: 'WPI - Cement', source: 'WPI', notes: 'Grey cement, base 2011-12 = 100', start: 136.2, monthlyChanges: [0.4, 0.6, 0.3, 0.8, 1.1, 0.9, 0.5, 0.7, 1.2, 0.6, 0.4] },
  { name: 'WPI - Steel bars & rods', source: 'WPI', notes: 'Bars and rods, base 2011-12 = 100', start: 148.5, monthlyChanges: [-0.6, 0.9, 1.4, 1.8, 0.7, -0.4, 1.1, 2.0, 1.6, 0.8, -0.3] },
  { name: 'CPI-IW (Labour)', source: 'CPI_IW', notes: 'Labour Bureau, base 2016 = 100', start: 142.0, monthlyChanges: [0.5, 0.4, 0.6, 0.7, 0.9, 1.0, 0.8, 0.6, 0.5, 0.7, 0.6] },
  { name: 'WPI - All commodities', source: 'WPI', notes: 'Other materials, base 2011-12 = 100', start: 154.3, monthlyChanges: [0.3, 0.2, 0.5, 0.6, 0.4, 0.3, 0.6, 0.5, 0.7, 0.4, 0.2] },
  { name: 'WPI - HSD', source: 'WPI', notes: 'High speed diesel, for POL', start: 168.8, monthlyChanges: [1.2, -0.8, 2.1, 1.5, -1.0, 0.6, 1.8, 2.4, -0.5, 1.1, 0.9] },
];

const COMPONENTS = [
  { name: 'Cement', sharePercent: 15, series: 'WPI - Cement' },
  { name: 'Steel', sharePercent: 20, series: 'WPI - Steel bars & rods' },
  { name: 'Labour', sharePercent: 25, series: 'CPI-IW (Labour)' },
  { name: 'Other materials', sharePercent: 10, series: 'WPI - All commodities' },
  { name: 'POL', sharePercent: 5, series: 'WPI - HSD' },
];

const month = (year: number, monthIndex: number): Date => new Date(Date.UTC(year, monthIndex, 1));

export async function seedEscalation(prisma: PrismaClient, organizationId: string): Promise<void> {
  const seriesIds = new Map<string, string>();
  for (const seed of SERIES) {
    const series = await prisma.priceIndexSeries.upsert({
      where: { organizationId_name: { organizationId, name: seed.name } },
      create: { organizationId, name: seed.name, source: seed.source, notes: seed.notes },
      update: {},
    });
    seriesIds.set(seed.name, series.id);
    let value = seed.start;
    for (let index = 0; index <= seed.monthlyChanges.length; index += 1) {
      if (index > 0) value = Math.round((value + seed.monthlyChanges[index - 1]) * 10) / 10;
      await prisma.priceIndexValue.upsert({
        where: { seriesId_month: { seriesId: series.id, month: month(2026, index) } },
        create: { seriesId: series.id, month: month(2026, index), value },
        update: {},
      });
    }
  }

  const contract = await prisma.contract.findFirst({ where: { organizationId, code: 'CT-0001' }, select: { id: true } });
  if (!contract) return;
  const existing = await prisma.escalationRule.findUnique({ where: { contractId: contract.id } });
  if (!existing) {
    await prisma.escalationRule.create({
      data: {
        contractId: contract.id,
        organizationId,
        clauseName: 'Clause 10CC',
        baseMonth: month(2026, 5),
        notes: 'Base month is the month before tenders were due. The remaining 25% of the work value is fixed.',
        components: {
          create: COMPONENTS.map((component, index) => ({
            name: component.name, sharePercent: component.sharePercent, seriesId: seriesIds.get(component.series) ?? '', sortOrder: index,
          })),
        },
      },
    });
  }

  if (await prisma.escalationBill.count({ where: { contractId: contract.id } }) > 0) return;
  const owner = await prisma.userOrganization.findFirst({ where: { organizationId, role: 'OWNER' }, select: { userId: true } });
  const periodFrom = month(2026, 8);
  const periodTo = month(2026, 9);
  const working = await new EscalationCalculatorService().calculate(prisma, contract.id, periodFrom, periodTo);
  await prisma.escalationBill.create({
    data: {
      contractId: contract.id,
      organizationId,
      sequence: 1,
      periodFrom,
      periodTo,
      status: 'FINAL',
      clauseName: working.clauseName,
      baseMonth: working.baseMonth,
      grossWorkDone: working.grossWorkDone,
      excludedAmount: working.excludedAmount,
      workDoneValue: working.workDoneValue,
      totalAmount: working.totalAmount,
      preparedById: owner?.userId,
      finalisedById: owner?.userId,
      finalisedAt: new Date(Date.UTC(2026, 10, 18)),
      lines: { create: working.lines.map((line) => ({ ...line, monthlyIndices: line.monthlyIndices.map(({ month: key, value }) => ({ month: key, value })) })) },
      sources: { create: working.sources },
    },
  });
}
