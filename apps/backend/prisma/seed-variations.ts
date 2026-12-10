import { PrismaClient, VariationKind, VariationRateBasis, VariationStatus } from '@prisma/client';

// ─── Variation Orders ─────────────────────────────────────────────────────────
// A few variations on the seeded client contracts, at every stage, so the contract page shows the original,
// approved and revised contract value. Approved ones are already applied to the BOQ, as approval does in the app.

interface VariationSeed {
  contractCode: string;
  kind: VariationKind;
  status: VariationStatus;
  /** NEW_ITEM: the new item's number. QUANTITY_CHANGE: the BOQ item changed. */
  itemNo: string;
  description?: string;
  unit?: string;
  rateCode?: string;
  rateBasis?: VariationRateBasis;
  quantity: number;
  rate?: number;
  approvedQuantity?: number;
  approvedRate?: number;
  approvalReference?: string;
  decisionNote?: string;
  reason: string;
  daysAgo: number;
}

const VARIATIONS: VariationSeed[] = [
  {
    contractCode: 'CT-0001', kind: 'NEW_ITEM', status: 'APPROVED', itemNo: 'EI-1', rateCode: 'NS-1',
    description: 'RCC M25 retaining wall along the east boundary, including shuttering', unit: 'm³', rateBasis: 'MARKET_RATE',
    quantity: 140, rate: 9_200, approvedQuantity: 130, approvedRate: 9_000, approvalReference: 'PG/VO/014',
    reason: 'Client instruction after the soil survey showed a cut slope along the east boundary', daysAgo: 40,
  },
  {
    contractCode: 'CT-0001', kind: 'QUANTITY_CHANGE', status: 'APPROVED', itemNo: '3.2', quantity: 1_500,
    approvalReference: 'PG/VO/017', reason: 'Additional podium slab area per revised architectural drawing A-104 R2', daysAgo: 25,
  },
  {
    contractCode: 'CT-0001', kind: 'NEW_ITEM', status: 'SUBMITTED', itemNo: 'EI-2', rateCode: 'DSR 22.4.2',
    description: 'Crystalline waterproofing to lift pit and sump walls', unit: 'm²', rateBasis: 'DSR',
    quantity: 860, rate: 640, reason: 'Seepage seen in lift pits during dewatering; client asked for a rate', daysAgo: 6,
  },
  {
    contractCode: 'CT-0001', kind: 'QUANTITY_CHANGE', status: 'RAISED', itemNo: '5.4', quantity: -320,
    reason: 'Toilet partitions changed to dry wall in the revised layout', daysAgo: 2,
  },
  {
    contractCode: 'CT-0002', kind: 'NEW_ITEM', status: 'REJECTED', itemNo: 'EI-1',
    description: 'Decorative GRC jali panels at terrace parapet', unit: 'm²', rateBasis: 'AGREED',
    quantity: 240, rate: 3_800, decisionNote: 'Client dropped the jali from the elevation; parapet stays plain plaster',
    reason: 'Elevation change proposed by the client architect', daysAgo: 30,
  },
];

const daysAgo = (days: number): Date => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

export async function seedVariations(prisma: PrismaClient, orgId: string): Promise<void> {
  if (await prisma.variationOrder.count({ where: { organizationId: orgId } }) > 0) {
    console.log('  → Variations already seeded, skipping');
    return;
  }
  const owner = await prisma.userOrganization.findFirstOrThrow({ where: { organizationId: orgId, role: 'OWNER' }, select: { userId: true } });
  const manager = await prisma.userOrganization.findFirst({ where: { organizationId: orgId, role: 'PROJECT_MANAGER' }, select: { userId: true } });
  const raisedById = manager?.userId ?? owner.userId;
  const sequenceByContract = new Map<string, number>();
  let seeded = 0;

  for (const seed of VARIATIONS) {
    const contract = await prisma.contract.findFirst({ where: { organizationId: orgId, code: seed.contractCode }, include: { items: true } });
    if (!contract) continue;
    const sequence = (sequenceByContract.get(contract.id) ?? 0) + 1;
    sequenceByContract.set(contract.id, sequence);

    const changedItem = seed.kind === 'QUANTITY_CHANGE' ? contract.items.find((item) => item.itemNo === seed.itemNo) : undefined;
    if (seed.kind === 'QUANTITY_CHANGE' && !changedItem) continue;
    const rate = changedItem ? changedItem.rate.toNumber() : seed.rate ?? 0;
    const approved = seed.status === 'APPROVED';
    const decided = approved || seed.status === 'REJECTED';
    const approvedQuantity = approved ? seed.approvedQuantity ?? seed.quantity : null;
    const approvedRate = approved ? seed.approvedRate ?? rate : null;

    let contractItemId = changedItem?.id ?? null;
    if (approved && changedItem && approvedQuantity !== null) {
      await prisma.contractItem.update({
        where: { id: changedItem.id },
        data: { quantity: changedItem.quantity.toNumber() + approvedQuantity, originalQuantity: changedItem.originalQuantity ?? changedItem.quantity },
      });
    }
    if (approved && !changedItem && approvedQuantity !== null && approvedRate !== null) {
      const item = await prisma.contractItem.create({
        data: {
          contractId: contract.id, itemNo: seed.itemNo, rateCode: seed.rateCode ?? null, description: seed.description ?? '', unit: seed.unit ?? '',
          quantity: approvedQuantity, rate: approvedRate, isExtra: true, originalQuantity: 0,
          sortOrder: contract.items.length + sequence,
        },
      });
      contractItemId = item.id;
    }

    await prisma.variationOrder.create({
      data: {
        code: `VO-${String(sequence).padStart(4, '0')}`,
        contractId: contract.id,
        kind: seed.kind,
        contractItemId,
        itemNo: seed.itemNo,
        rateCode: changedItem ? changedItem.rateCode : seed.rateCode ?? null,
        description: changedItem ? changedItem.description : seed.description ?? '',
        unit: changedItem ? changedItem.unit : seed.unit ?? '',
        rateBasis: changedItem ? null : seed.rateBasis ?? 'AGREED',
        quantity: seed.quantity,
        rate,
        approvedQuantity,
        approvedRate,
        reason: seed.reason,
        approvalReference: seed.approvalReference ?? null,
        decisionNote: seed.decisionNote ?? '',
        status: seed.status,
        submittedAt: seed.status === 'RAISED' ? null : daysAgo(seed.daysAgo - 1),
        decidedAt: decided ? daysAgo(Math.max(seed.daysAgo - 5, 0)) : null,
        raisedById,
        decidedById: decided ? owner.userId : null,
        organizationId: orgId,
        createdAt: daysAgo(seed.daysAgo),
      },
    });
    seeded += 1;
  }
  console.log(`  → Seeded ${seeded} variation orders`);
}
