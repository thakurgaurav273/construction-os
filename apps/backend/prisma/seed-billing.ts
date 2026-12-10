import { BillAdjustmentCalculation, BillAdjustmentEffect, PrismaClient, RaBillStatus } from '@prisma/client';
import { addDays, subDays } from 'date-fns';
import { billTotals, roundMoney } from '../src/modules/billing/billing-math';
import { BILL_EVENTS } from '../src/modules/billing/billing.constants';

// ─── Billing Seed Data ────────────────────────────────────────────────────────
// Client contracts with BOQs and RA bills in every state, so Billing and Receivables have real numbers to show.

interface BoqItemSeed { itemNo: string; rateCode: string; description: string; unit: string; quantity: number; rate: number }
interface RuleSeed { label: string; effect: BillAdjustmentEffect; calculation: BillAdjustmentCalculation; value: number; isRetention: boolean }
/** Quantity claimed per BOQ item number in this bill; certified is a share of it for certified bills. */
interface BillSeed {
  status: RaBillStatus;
  periodEndDaysAgo: number;
  claimed: Record<string, number>;
  certifiedShare?: number;
  /** Fraction of the net amount the client has paid. */
  paidShare?: number;
}
interface ContractSeed {
  code: string;
  projectCode: string;
  reference: string;
  title: string;
  startDaysAgo: number;
  items: BoqItemSeed[];
  bills: BillSeed[];
}

const STANDARD_RULES: RuleSeed[] = [
  { label: 'CGST 9%', effect: 'ADD', calculation: 'PERCENT', value: 9, isRetention: false },
  { label: 'SGST 9%', effect: 'ADD', calculation: 'PERCENT', value: 9, isRetention: false },
  { label: 'Retention 5%', effect: 'DEDUCT', calculation: 'PERCENT', value: 5, isRetention: true },
  { label: 'TDS 2%', effect: 'DEDUCT', calculation: 'PERCENT', value: 2, isRetention: false },
];

const CONTRACTS: ContractSeed[] = [
  {
    code: 'CT-0001',
    projectCode: 'SGC-001',
    reference: 'PG/WO/2026/0412',
    title: 'Civil & structural works - Block C',
    startDaysAgo: 150,
    items: [
      { itemNo: '1.1', rateCode: 'DSR 2.8.1', description: 'Earthwork in excavation by mechanical means in all soils', unit: 'm³', quantity: 18_500, rate: 285 },
      { itemNo: '2.1', rateCode: 'DSR 5.1.3', description: 'PCC 1:4:8 in foundations and under floors', unit: 'm³', quantity: 1_250, rate: 6_450 },
      { itemNo: '3.2', rateCode: 'DSR 5.33.1', description: 'RCC M30 design mix in columns, beams and slabs', unit: 'm³', quantity: 9_800, rate: 8_950 },
      { itemNo: '4.1', rateCode: 'DSR 5.22.6', description: 'TMT Fe500D reinforcement, cut, bent and placed', unit: 'kg', quantity: 1_420_000, rate: 78 },
      { itemNo: '5.4', rateCode: 'DSR 6.4.1', description: 'AAC block masonry 200 mm in CM 1:6', unit: 'm³', quantity: 4_200, rate: 5_650 },
    ],
    bills: [
      { status: 'CERTIFIED', periodEndDaysAgo: 95, claimed: { '1.1': 11_200, '2.1': 640 }, certifiedShare: 0.98, paidShare: 1 },
      { status: 'CERTIFIED', periodEndDaysAgo: 65, claimed: { '1.1': 6_400, '2.1': 520, '3.2': 1_850, '4.1': 268_000 }, certifiedShare: 0.96, paidShare: 0.6 },
      { status: 'CERTIFIED', periodEndDaysAgo: 35, claimed: { '3.2': 2_400, '4.1': 342_000 }, certifiedShare: 0.95 },
      { status: 'SUBMITTED', periodEndDaysAgo: 5, claimed: { '3.2': 1_950, '4.1': 296_000, '5.4': 620 } },
    ],
  },
  {
    code: 'CT-0002',
    projectCode: 'SGC-003',
    reference: 'WO-RES-2026-077',
    title: 'Superstructure and finishes - Towers 1 & 2',
    startDaysAgo: 90,
    items: [
      { itemNo: '10.1', rateCode: 'DSR 5.33.2', description: 'RCC M25 in slabs and staircases', unit: 'm³', quantity: 6_200, rate: 8_400 },
      { itemNo: '10.4', rateCode: 'DSR 5.22.6', description: 'TMT Fe500 reinforcement', unit: 'kg', quantity: 820_000, rate: 77 },
      { itemNo: '12.2', rateCode: 'DSR 13.1.1', description: 'Internal cement plaster 12 mm in CM 1:6', unit: 'm²', quantity: 64_000, rate: 285 },
    ],
    bills: [
      { status: 'CERTIFIED', periodEndDaysAgo: 40, claimed: { '10.1': 1_400, '10.4': 186_000 }, certifiedShare: 1 },
      { status: 'DRAFT', periodEndDaysAgo: 2, claimed: { '10.1': 1_150, '10.4': 152_000, '12.2': 8_400 } },
    ],
  },
];

const PAYMENT_TERM_DAYS = 30;
const BILL_PERIOD_DAYS = 30;

export async function seedBilling(prisma: PrismaClient, orgId: string): Promise<void> {
  const count = await prisma.contract.count({ where: { organizationId: orgId } });
  if (count > 0) { console.log('  → Billing already seeded, skipping'); return; }

  const owner = await prisma.userOrganization.findFirstOrThrow({
    where: { organizationId: orgId, role: 'OWNER' }, select: { userId: true, user: { select: { name: true } } },
  });
  let seededContracts = 0;
  let seededBills = 0;

  for (const [contractIndex, seed] of CONTRACTS.entries()) {
    const project = await prisma.project.findFirst({ where: { organizationId: orgId, code: seed.projectCode } });
    if (!project) continue;

    const clientName = project.clientName ?? 'Project Client';
    const client = await prisma.client.upsert({
      where: { organizationId_name: { organizationId: orgId, name: clientName } },
      create: { name: clientName, contactPerson: 'Accounts Payable', email: `accounts@${clientName.toLowerCase().replace(/[^a-z]/g, '')}.example`, organizationId: orgId, createdById: owner.userId },
      update: {},
    });

    const contract = await prisma.contract.create({
      data: {
        code: seed.code,
        direction: 'CLIENT',
        reference: seed.reference,
        title: seed.title,
        startDate: subDays(new Date(), seed.startDaysAgo),
        paymentTermDays: PAYMENT_TERM_DAYS,
        projectId: project.id,
        clientId: client.id,
        organizationId: orgId,
        createdById: owner.userId,
        items: { create: seed.items.map((item, sortOrder) => ({ ...item, sortOrder })) },
        adjustments: { create: STANDARD_RULES.map((rule, sortOrder) => ({ ...rule, sortOrder })) },
      },
      include: { items: true },
    });
    seededContracts++;

    const itemsByNo = new Map(contract.items.map((item) => [item.itemNo, item]));
    for (const [billIndex, bill] of seed.bills.entries()) {
      const periodTo = subDays(new Date(), bill.periodEndDaysAgo);
      const periodFrom = subDays(periodTo, BILL_PERIOD_DAYS - 1);
      const isCertified = bill.status === 'CERTIFIED';
      const lines = Object.entries(bill.claimed).map(([itemNo, claimedQuantity]) => {
        const item = itemsByNo.get(itemNo);
        if (!item) throw new Error(`Unknown BOQ item ${itemNo} on ${seed.code}`);
        const certifiedQuantity = isCertified ? Math.round(claimedQuantity * (bill.certifiedShare ?? 1)) : null;
        return { item, claimedQuantity, certifiedQuantity, rate: Number(item.rate) };
      });
      // Open bills are totalled on what was claimed; certified ones on what was accepted.
      const totals = billTotals(
        lines.map((line) => (line.certifiedQuantity ?? line.claimedQuantity) * line.rate),
        STANDARD_RULES,
      );
      const submittedAt = bill.status === 'DRAFT' ? null : addDays(periodTo, 2);
      const certifiedAt = isCertified ? addDays(periodTo, 9) : null;

      const created = await prisma.raBill.create({
        data: {
          contractId: contract.id,
          projectId: project.id,
          organizationId: orgId,
          sequence: billIndex + 1,
          periodFrom,
          periodTo,
          status: bill.status,
          grossAmount: totals.grossAmount,
          netAmount: totals.netAmount,
          preparedById: owner.userId,
          submittedAt,
          certifiedById: isCertified ? owner.userId : null,
          certifiedAt,
          dueDate: certifiedAt ? addDays(certifiedAt, PAYMENT_TERM_DAYS) : null,
          invoiceNumber: isCertified ? `INV/26-27/${String(contractIndex * 10 + billIndex + 141).padStart(4, '0')}` : null,
          lines: {
            create: lines.map((line) => ({
              contractItemId: line.item.id,
              claimedQuantity: line.claimedQuantity,
              certifiedQuantity: line.certifiedQuantity,
              rate: isCertified ? line.rate : null,
              certificationNote: line.certifiedQuantity !== null && line.certifiedQuantity < line.claimedQuantity ? 'Balance held pending joint measurement.' : null,
            })),
          },
          measurements: {
            create: lines.map((line, sortOrder) => ({
              contractItemId: line.item.id,
              description: `Work done ${periodFrom.toISOString().slice(0, 10)} to ${periodTo.toISOString().slice(0, 10)} as per JMR`,
              type: 'DIRECT' as const,
              quantity: line.claimedQuantity,
              sortOrder,
            })),
          },
          adjustments: { create: STANDARD_RULES.map((rule, sortOrder) => ({ ...rule, sortOrder })) },
          events: {
            create: [
              { stage: BILL_EVENTS.created, actorName: owner.user.name, createdAt: addDays(periodTo, 1) },
              ...(submittedAt ? [{ stage: BILL_EVENTS.submitted, actorName: owner.user.name, createdAt: submittedAt }] : []),
              ...(certifiedAt ? [{ stage: BILL_EVENTS.certified, actorName: owner.user.name, note: 'Certified by client PMC.', createdAt: certifiedAt }] : []),
            ],
          },
        },
      });
      seededBills++;

      if (certifiedAt && bill.paidShare) {
        await prisma.raBillReceipt.create({
          data: {
            billId: created.id,
            amount: roundMoney(totals.netAmount * bill.paidShare),
            receivedDate: addDays(certifiedAt, 18),
            reference: `NEFT/${created.id.slice(0, 8).toUpperCase()}`,
            recordedById: owner.userId,
          },
        });
      }
    }
  }

  console.log(`  → Seeded billing: ${seededContracts} client contracts, ${seededBills} RA bills`);
}
