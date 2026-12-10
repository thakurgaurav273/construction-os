import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../src/database/prisma.service';
import { EscalationBillsService } from '../../src/modules/billing/escalation/escalation-bills.service';
import { EscalationCalculatorService } from '../../src/modules/billing/escalation/escalation-calculator.service';
import { EscalationRulesService } from '../../src/modules/billing/escalation/escalation-rules.service';
import { PriceIndicesService } from '../../src/modules/billing/escalation/price-indices.service';
import { connectTestDatabase } from './support/test-database';
import { OrganizationFixture, createOrganization } from './support/fixtures';

const utc = (value: string): Date => new Date(`${value}T00:00:00Z`);

/**
 * One client contract with two certified RA bills in April–June: ₹5,90,000 gross, of which ₹90,000 is an extra
 * item approved at market rate, so W = ₹5,00,000. Cement (20%) averages 104 on a base of 100 (+4%), labour (30%)
 * 210 on 200 (+5%): ₹4,000 + ₹7,500 = ₹11,500.
 */
describe('price escalation', () => {
  let prisma: PrismaService;
  let indices: PriceIndicesService;
  let rules: EscalationRulesService;
  let bills: EscalationBillsService;
  let org: OrganizationFixture;
  let contractId: string;
  let cementId: string;
  let labourId: string;

  async function raBill(sequence: number, periodTo: string, status: 'CERTIFIED' | 'SUBMITTED', lines: { itemId: string; quantity: number; rate: number }[]): Promise<void> {
    await prisma.raBill.create({
      data: {
        contractId, projectId: org.projectId, organizationId: org.organizationId, sequence, status,
        periodFrom: utc(`${periodTo.slice(0, 7)}-01`), periodTo: utc(periodTo),
        grossAmount: lines.reduce((sum, line) => sum + line.quantity * line.rate, 0),
        lines: { create: lines.map((line) => ({ contractItemId: line.itemId, claimedQuantity: line.quantity, certifiedQuantity: line.quantity, rate: line.rate })) },
      },
    });
  }

  before(async () => {
    prisma = await connectTestDatabase();
    indices = new PriceIndicesService(prisma);
    rules = new EscalationRulesService(prisma);
    bills = new EscalationBillsService(prisma, new EscalationCalculatorService());
    org = await createOrganization(prisma, 'Escalation');

    const client = await prisma.client.create({ data: { name: 'CPWD Division 4', organizationId: org.organizationId } });
    const contract = await prisma.contract.create({
      data: {
        code: 'CT-ESC', direction: 'CLIENT', title: 'Hostel block', projectId: org.projectId, clientId: client.id, organizationId: org.organizationId,
        items: {
          create: [
            { itemNo: '1', description: 'RCC M25', unit: 'cum', quantity: 1000, rate: 1000 },
            { itemNo: 'EI-1', description: 'Waterproofing', unit: 'sqm', quantity: 200, rate: 450, isExtra: true, originalQuantity: 0 },
          ],
        },
      },
      include: { items: true },
    });
    contractId = contract.id;
    const [boqItem, extraItem] = contract.items.sort((a, b) => a.itemNo.localeCompare(b.itemNo));
    await prisma.variationOrder.create({
      data: {
        code: 'VO-0001', contractId, kind: 'NEW_ITEM', contractItemId: extraItem.id, itemNo: 'EI-1', description: 'Waterproofing', unit: 'sqm',
        rateBasis: 'MARKET_RATE', quantity: 200, rate: 450, reason: 'Client instruction', status: 'APPROVED', organizationId: org.organizationId,
      },
    });

    cementId = (await indices.create(org.organizationId, { name: 'WPI - Cement', source: 'WPI' })).id;
    labourId = (await indices.create(org.organizationId, { name: 'CPI-IW', source: 'CPI_IW' })).id;
    await indices.saveValues(org.organizationId, [
      { seriesId: cementId, month: '2026-03', value: 100 }, { seriesId: cementId, month: '2026-04', value: 102 },
      { seriesId: cementId, month: '2026-05', value: 104 }, { seriesId: cementId, month: '2026-06', value: 106 },
      { seriesId: labourId, month: '2026-03', value: 200 }, { seriesId: labourId, month: '2026-04', value: 210 },
      { seriesId: labourId, month: '2026-05', value: 210 }, { seriesId: labourId, month: '2026-06', value: 210 },
    ]);
    await rules.save(contractId, org.organizationId, {
      clauseName: 'Clause 10CC', baseMonth: '2026-03',
      components: [{ name: 'Cement', sharePercent: 20, seriesId: cementId }, { name: 'Labour', sharePercent: 30, seriesId: labourId }],
    });

    await raBill(1, '2026-04-30', 'CERTIFIED', [{ itemId: boqItem.id, quantity: 400, rate: 1000 }]);
    await raBill(2, '2026-06-15', 'CERTIFIED', [{ itemId: boqItem.id, quantity: 100, rate: 1000 }, { itemId: extraItem.id, quantity: 200, rate: 450 }]);
    await raBill(3, '2026-06-28', 'SUBMITTED', [{ itemId: boqItem.id, quantity: 50, rate: 1000 }]);
    await raBill(4, '2026-07-31', 'CERTIFIED', [{ itemId: boqItem.id, quantity: 100, rate: 1000 }]);
  });
  after(() => prisma.$disconnect());

  it('works out the clause formula from certified bills, leaving out market-rate extra items', async () => {
    const bill = await bills.create(contractId, org.organizationId, org.manager.id, { periodFrom: '2026-04', periodTo: '2026-06' });
    assert.equal(bill.code, 'ESC-01');
    assert.equal(bill.status, 'DRAFT');
    assert.deepEqual(bill.sources.map((source) => source.code), ['RA-01', 'RA-02'], 'the submitted bill is not counted');
    assert.equal(bill.grossWorkDone, 590_000);
    assert.equal(bill.excludedAmount, 90_000);
    assert.equal(bill.workDoneValue, 500_000);
    assert.deepEqual(bill.lines.map((line) => [line.name, line.baseIndex, line.currentIndex, line.changePercent, line.amount]), [
      ['Cement', 100, 104, 4, 4_000],
      ['Labour', 200, 210, 5, 7_500],
    ]);
    assert.equal(bill.totalAmount, 11_500);
    assert.deepEqual(bill.lines[0].monthlyIndices.map((entry) => entry.month), ['2026-04', '2026-05', '2026-06']);
  });

  it('refuses overlapping periods and never counts an RA bill twice', async () => {
    await assert.rejects(bills.create(contractId, org.organizationId, org.manager.id, { periodFrom: '2026-06', periodTo: '2026-07' }), ConflictException);
    await assert.rejects(bills.create(contractId, org.organizationId, org.manager.id, { periodFrom: '2026-08', periodTo: '2026-08' }), BadRequestException);
    await assert.rejects(bills.create(contractId, org.organizationId, org.manager.id, { periodFrom: '2026-02', periodTo: '2026-02' }), BadRequestException, 'periods start after the base month');
  });

  it('names the missing index months, then works once they are entered', async () => {
    await assert.rejects(
      bills.create(contractId, org.organizationId, org.manager.id, { periodFrom: '2026-07', periodTo: '2026-07' }),
      (error: unknown) => error instanceof BadRequestException && /WPI - Cement \(Jul 2026\).*CPI-IW \(Jul 2026\)/.test(error.message),
    );
    await indices.saveValues(org.organizationId, [{ seriesId: cementId, month: '2026-07', value: 110 }, { seriesId: labourId, month: '2026-07', value: 220 }]);
    const july = await bills.create(contractId, org.organizationId, org.manager.id, { periodFrom: '2026-07', periodTo: '2026-07' });
    assert.equal(july.code, 'ESC-02');
    assert.equal(july.totalAmount, 100_000 * 0.2 * 0.1 + 100_000 * 0.3 * 0.1);
  });

  it('recalculates a draft with corrected indices, then fixes it when finalised', async () => {
    const [first] = await bills.findAll(contractId, org.organizationId);
    await indices.saveValues(org.organizationId, [{ seriesId: cementId, month: '2026-06', value: 112 }]);
    const recalculated = await bills.recalculate(first.id, org.organizationId);
    assert.equal(recalculated.lines[0].currentIndex, 106, '(102 + 104 + 112) ÷ 3');
    assert.equal(recalculated.lines[0].amount, 6_000);
    assert.deepEqual(recalculated.sources.map((source) => source.code), ['RA-01', 'RA-02'], 'its own RA bills are still available to it');

    const final = await bills.finalise(first.id, org.organizationId, org.owner.id);
    assert.equal(final.status, 'FINAL');
    assert.ok(final.finalisedBy);
    await indices.saveValues(org.organizationId, [{ seriesId: cementId, month: '2026-06', value: 150 }]);
    assert.equal((await bills.findOne(first.id, org.organizationId)).totalAmount, 13_500, 'later index edits leave a final bill alone');
    await assert.rejects(bills.recalculate(first.id, org.organizationId), ConflictException);
    await assert.rejects(bills.remove(first.id, org.organizationId), ConflictException);
    const activity = await prisma.activity.findFirst({ where: { entityId: contractId, title: 'ESC-01 finalised' } });
    assert.ok(activity);
  });

  it('checks the rule and keeps it while drafts depend on it', async () => {
    await assert.rejects(rules.save(contractId, org.organizationId, {
      clauseName: '10CC', baseMonth: '2026-03', components: [{ name: 'Cement', sharePercent: 60, seriesId: cementId }, { name: 'Labour', sharePercent: 45, seriesId: labourId }],
    }), BadRequestException);
    await assert.rejects(rules.remove(contractId, org.organizationId), ConflictException, 'ESC-02 is still a draft');
    await assert.rejects(indices.remove(cementId, org.organizationId), ConflictException, 'a series in use stays');
  });

  it('keeps every record inside its organization', async () => {
    const other = await createOrganization(prisma, 'Escalation other');
    const [first] = await bills.findAll(contractId, org.organizationId);
    await assert.rejects(bills.findOne(first.id, other.organizationId), NotFoundException);
    await assert.rejects(rules.find(contractId, other.organizationId), NotFoundException);
    await assert.rejects(indices.saveValues(other.organizationId, [{ seriesId: cementId, month: '2026-08', value: 1 }]), NotFoundException);
    const foreignSeries = await indices.create(other.organizationId, { name: 'Their index', source: 'OTHER' });
    await assert.rejects(rules.save(contractId, org.organizationId, {
      clauseName: '10CC', baseMonth: '2026-03', components: [{ name: 'Cement', sharePercent: 20, seriesId: foreignSeries.id }],
    }), NotFoundException);
  });
});
