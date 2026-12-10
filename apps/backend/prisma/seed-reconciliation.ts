import { PrismaClient } from '@prisma/client';
import { StockLedgerService } from '../src/modules/inventory/stock-ledger.service';
import { ProjectMaterialsService } from '../src/modules/materials/project-materials.service';
import { ClientMaterialsService } from '../src/modules/billing/reconciliation/client-materials.service';
import { PrismaService } from '../src/database/prisma.service';

// ─── Material reconciliation ──────────────────────────────────────────────────
// Consumption norms on CT-0001's BOQ, with the client (Prestige) supplying cement and steel. Receipts and issues run
// August to November so cement ends a little over its allowance (a penal recovery) and steel inside it. Norm figures
// are typical values for the demo, not a substitute for a mix design.

interface NormSeed {
  name: string;
  workUnit: string;
  notes: string;
  sku: string;
  quantityPerUnit: number;
  wastagePercent: number;
  itemNo: string;
}

const NORMS: NormSeed[] = [
  { name: 'PCC 1:4:8', workUnit: 'cum', notes: 'Nominal mix, 1.54 m³ dry volume per m³', sku: 'CEM-OPC-53', quantityPerUnit: 3.4, wastagePercent: 2, itemNo: '2.1' },
  { name: 'RCC M30 design mix', workUnit: 'cum', notes: 'Per the approved mix design, 400 kg cement per m³', sku: 'CEM-OPC-53', quantityPerUnit: 8, wastagePercent: 2, itemNo: '3.2' },
  { name: 'RCC M25 design mix', workUnit: 'cum', notes: '420 kg cement per m³', sku: 'CEM-OPC-53', quantityPerUnit: 8.4, wastagePercent: 2, itemNo: 'EI-1' },
  { name: 'Reinforcement steel', workUnit: 'kg', notes: 'Measured weight; wastage covers cut lengths and laps', sku: 'STL-TMT-500D-16', quantityPerUnit: 0.001, wastagePercent: 3, itemNo: '4.1' },
];

const SUPPLIES = [
  { sku: 'CEM-OPC-53', issueRate: 390, penalRate: 780 },
  { sku: 'STL-TMT-500D-16', issueRate: 58_000, penalRate: 116_000 },
];

const RECEIPTS: { sku: string; quantity: number; on: string; challan: string }[] = [
  { sku: 'CEM-OPC-53', quantity: 9000, on: '2026-08-10', challan: 'PG/BLR/CH/0811' },
  { sku: 'STL-TMT-500D-16', quantity: 180, on: '2026-08-12', challan: 'PG/BLR/CH/0817' },
  { sku: 'CEM-OPC-53', quantity: 12_000, on: '2026-09-08', challan: 'PG/BLR/CH/0902' },
  { sku: 'STL-TMT-500D-16', quantity: 210, on: '2026-09-10', challan: 'PG/BLR/CH/0909' },
  { sku: 'CEM-OPC-53', quantity: 11_500, on: '2026-10-06', challan: 'PG/BLR/CH/1004' },
  { sku: 'STL-TMT-500D-16', quantity: 225, on: '2026-10-09', challan: 'PG/BLR/CH/1012' },
  { sku: 'CEM-OPC-53', quantity: 5900, on: '2026-11-04', challan: 'PG/BLR/CH/1103' },
];

const ISSUES: { sku: string; quantity: number; on: string; type: 'ISSUE' | 'RETURN' }[] = [
  { sku: 'CEM-OPC-53', quantity: 8200, on: '2026-08-20', type: 'ISSUE' },
  { sku: 'STL-TMT-500D-16', quantity: 160, on: '2026-08-22', type: 'ISSUE' },
  { sku: 'CEM-OPC-53', quantity: 11_800, on: '2026-09-18', type: 'ISSUE' },
  { sku: 'STL-TMT-500D-16', quantity: 205, on: '2026-09-20', type: 'ISSUE' },
  { sku: 'CEM-OPC-53', quantity: 11_900, on: '2026-10-16', type: 'ISSUE' },
  { sku: 'STL-TMT-500D-16', quantity: 231.5, on: '2026-10-18', type: 'ISSUE' },
  { sku: 'CEM-OPC-53', quantity: 5550, on: '2026-11-12', type: 'ISSUE' },
  { sku: 'CEM-OPC-53', quantity: 150, on: '2026-11-25', type: 'RETURN' },
];

export async function seedReconciliation(prisma: PrismaClient, organizationId: string): Promise<void> {
  const contract = await prisma.contract.findFirst({
    where: { organizationId, code: 'CT-0001' },
    select: { id: true, projectId: true, project: { select: { name: true } }, items: { select: { id: true, itemNo: true } } },
  });
  const owner = await prisma.userOrganization.findFirst({ where: { organizationId, role: 'OWNER' }, select: { userId: true } });
  const store = await prisma.warehouse.findFirst({ where: { organizationId, code: 'WH-CEN-01' }, select: { id: true, name: true } });
  if (!contract || !owner || !store) return;
  const materials = await prisma.material.findMany({
    where: { organizationId, sku: { in: [...new Set(NORMS.map((norm) => norm.sku))] } },
    select: { id: true, sku: true, name: true, unit: true, unitCost: true },
  });
  const material = (sku: string): (typeof materials)[number] | undefined => materials.find((entry) => entry.sku === sku);

  for (const seed of NORMS) {
    const target = material(seed.sku);
    const item = contract.items.find((entry) => entry.itemNo === seed.itemNo);
    if (!target) continue;
    const norm = await prisma.consumptionNorm.upsert({
      where: { organizationId_name: { organizationId, name: seed.name } },
      create: {
        name: seed.name, workUnit: seed.workUnit, notes: seed.notes, organizationId,
        components: { create: [{ materialId: target.id, quantityPerUnit: seed.quantityPerUnit, wastagePercent: seed.wastagePercent }] },
      },
      update: {},
    });
    if (item) await prisma.contractItem.update({ where: { id: item.id }, data: { normId: norm.id } });
  }

  for (const supply of SUPPLIES) {
    const target = material(supply.sku);
    if (!target) continue;
    await prisma.clientSuppliedMaterial.upsert({
      where: { contractId_materialId: { contractId: contract.id, materialId: target.id } },
      create: { contractId: contract.id, materialId: target.id, issueRate: supply.issueRate, penalRate: supply.penalRate, organizationId },
      update: {},
    });
  }

  const alreadyMoved = await prisma.clientMaterialMovement.count({ where: { supply: { contractId: contract.id } } });
  if (alreadyMoved > 0) return;

  // The services take Nest's PrismaService, so they get their own connection for the seed run.
  const database = new PrismaService();
  const ledger = new StockLedgerService();
  const clientMaterials = new ClientMaterialsService(database, ledger);
  const siteMaterials = new ProjectMaterialsService(database, ledger);
  const events = [
    ...RECEIPTS.map((receipt) => ({ on: receipt.on, run: async (): Promise<void> => {
      const target = material(receipt.sku);
      if (!target) return;
      await clientMaterials.record(contract.id, organizationId, owner.userId, {
        type: 'RECEIVED', materialId: target.id, warehouseId: store.id, quantity: receipt.quantity, movedOn: receipt.on, challanNo: receipt.challan,
      });
    } })),
    ...ISSUES.map((issue) => ({ on: issue.on, run: async (): Promise<void> => {
      const target = await prisma.material.findFirst({ where: { organizationId, sku: issue.sku }, select: { id: true, name: true, unit: true, unitCost: true } });
      if (!target) return;
      await prisma.$transaction((tx) => siteMaterials.writeNote(tx, {
        type: issue.type, organizationId, userId: owner.userId, project: { id: contract.projectId, name: contract.project.name },
        material: target, warehouse: store, quantity: issue.quantity, issuedOn: new Date(`${issue.on}T00:00:00Z`), note: null,
      }));
    } })),
  ].sort((a, b) => a.on.localeCompare(b.on));
  try {
    for (const event of events) await event.run();
  } finally {
    await database.$disconnect();
  }
}
