import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../src/database/prisma.service';
import { StockLedgerService } from '../../src/modules/inventory/stock-ledger.service';
import { ProjectMaterialsService } from '../../src/modules/materials/project-materials.service';
import { ClientMaterialsService } from '../../src/modules/billing/reconciliation/client-materials.service';
import { ConsumptionNormsService } from '../../src/modules/billing/reconciliation/consumption-norms.service';
import { ItemNormsService } from '../../src/modules/billing/reconciliation/item-norms.service';
import { MaterialReconciliationService } from '../../src/modules/billing/reconciliation/material-reconciliation.service';
import { connectTestDatabase } from './support/test-database';
import { OrganizationFixture, createOrganization } from './support/fixtures';

const day = (value: string): Date => new Date(`${value}T00:00:00Z`);

/**
 * A client contract where the client supplies cement and we buy steel. 400 m³ of RCC at 8 bags/m³ (+2%) and
 * 40,000 kg of steel at 0.001 MT/kg (+3%) are certified; the stores issued 3,280 bags net and 41 MT.
 */
describe('material reconciliation', () => {
  let prisma: PrismaService;
  let ledger: StockLedgerService;
  let norms: ConsumptionNormsService;
  let itemNorms: ItemNormsService;
  let clientMaterials: ClientMaterialsService;
  let reconciliation: MaterialReconciliationService;
  let org: OrganizationFixture;
  let contractId: string;
  let items: Record<'rcc' | 'steel' | 'earthwork', string>;
  let cementId: string;
  let steelId: string;
  let warehouseId: string;
  let rccNormId: string;
  let steelNormId: string;

  async function issue(materialId: string, quantity: number, issuedOn: string, type: 'ISSUE' | 'RETURN' = 'ISSUE'): Promise<void> {
    const materials = new ProjectMaterialsService(prisma, ledger);
    const material = await prisma.material.findUniqueOrThrow({ where: { id: materialId }, select: { id: true, name: true, unit: true, unitCost: true } });
    await prisma.$transaction((tx) => materials.writeNote(tx, {
      type, organizationId: org.organizationId, userId: org.manager.id, project: { id: org.projectId, name: 'Ring Road' }, material,
      warehouse: { id: warehouseId, name: 'Central' }, quantity, issuedOn: day(issuedOn), note: null,
    }));
  }

  before(async () => {
    prisma = await connectTestDatabase();
    ledger = new StockLedgerService();
    norms = new ConsumptionNormsService(prisma);
    itemNorms = new ItemNormsService(prisma);
    clientMaterials = new ClientMaterialsService(prisma, ledger);
    reconciliation = new MaterialReconciliationService(prisma);
    org = await createOrganization(prisma, 'Reconciliation');

    const material = (sku: string, name: string, unit: string): Promise<{ id: string }> =>
      prisma.material.create({ data: { sku, name, unit, organizationId: org.organizationId }, select: { id: true } });
    cementId = (await material('CEM', 'OPC Cement', 'Bags')).id;
    steelId = (await material('STL', 'TMT Steel', 'MT')).id;
    await prisma.material.update({ where: { id: cementId }, data: { incoming: 100 } });
    warehouseId = (await prisma.warehouse.create({ data: { name: 'Central', code: 'WH-REC', type: 'CENTRAL', organizationId: org.organizationId } })).id;

    const client = await prisma.client.create({ data: { name: 'Metro Rail Corp', organizationId: org.organizationId } });
    const contract = await prisma.contract.create({
      data: {
        code: 'CT-REC', direction: 'CLIENT', title: 'Viaduct', projectId: org.projectId, clientId: client.id, organizationId: org.organizationId,
        items: {
          create: [
            { itemNo: '1', description: 'Earthwork', unit: 'm³', quantity: 5000, rate: 300, sortOrder: 0 },
            { itemNo: '2', description: 'RCC M25', unit: 'm³', quantity: 1000, rate: 9000, sortOrder: 1 },
            { itemNo: '3', description: 'Reinforcement', unit: 'kg', quantity: 100_000, rate: 78, sortOrder: 2 },
          ],
        },
      },
      include: { items: true },
    });
    contractId = contract.id;
    const byNo = (itemNo: string): string => contract.items.find((item) => item.itemNo === itemNo)!.id;
    items = { earthwork: byNo('1'), rcc: byNo('2'), steel: byNo('3') };

    rccNormId = (await norms.create(org.organizationId, { name: 'RCC M25', workUnit: 'cum', components: [{ materialId: cementId, quantityPerUnit: 8, wastagePercent: 2 }] })).id;
    steelNormId = (await norms.create(org.organizationId, { name: 'Reinforcement', workUnit: 'kg', components: [{ materialId: steelId, quantityPerUnit: 0.001, wastagePercent: 3 }] })).id;

    await prisma.raBill.create({
      data: {
        contractId, projectId: org.projectId, organizationId: org.organizationId, sequence: 1, status: 'CERTIFIED',
        periodFrom: day('2026-10-01'), periodTo: day('2026-10-31'), grossAmount: 0,
        lines: {
          create: [
            { contractItemId: items.earthwork, claimedQuantity: 1000, certifiedQuantity: 1000, rate: 300 },
            { contractItemId: items.rcc, claimedQuantity: 400, certifiedQuantity: 400, rate: 9000 },
            { contractItemId: items.steel, claimedQuantity: 40_000, certifiedQuantity: 40_000, rate: 78 },
          ],
        },
      },
    });
  });
  after(() => prisma.$disconnect());

  it('puts norms on BOQ items only where the units match', async () => {
    await assert.rejects(
      itemNorms.save(contractId, org.organizationId, { items: [{ contractItemId: items.steel, normId: rccNormId }] }),
      (error: unknown) => error instanceof BadRequestException && /measured in kg, but RCC M25 is per cum/.test(error.message),
    );
    await itemNorms.save(contractId, org.organizationId, { items: [{ contractItemId: items.rcc, normId: rccNormId }, { contractItemId: items.steel, normId: steelNormId }] });
    await assert.rejects(norms.remove(rccNormId, org.organizationId), ConflictException, 'a norm in use stays');
  });

  it('receives client-supplied material at the issue rate without touching open purchase orders', async () => {
    await assert.rejects(
      clientMaterials.record(contractId, org.organizationId, org.manager.id, { type: 'RECEIVED', materialId: cementId, warehouseId, quantity: 10, movedOn: '2026-10-02' }),
      BadRequestException, 'the material has to be on the list first',
    );
    await clientMaterials.save(contractId, org.organizationId, { materials: [{ materialId: cementId, issueRate: 380, penalRate: 760 }] });
    const receipt = await clientMaterials.record(contractId, org.organizationId, org.manager.id, {
      type: 'RECEIVED', materialId: cementId, warehouseId, quantity: 3500, movedOn: '2026-10-02', challanNo: 'MRC/CH/11',
    });
    assert.equal(receipt.code, 'CMR-0001');
    const cement = await prisma.material.findUniqueOrThrow({ where: { id: cementId } });
    assert.equal(cement.quantity.toNumber(), 3500);
    assert.equal(cement.unitCost.toNumber(), 380);
    assert.equal(cement.incoming.toNumber(), 100, 'nothing was on order for this');

    await ledger.receive(prisma, {
      organizationId: org.organizationId, warehouseId, projectId: null, reference: 'GRN-T1', note: 'Steel', occurredAt: day('2026-10-02'),
      lines: [{ materialId: steelId, quantity: 50, unitCost: 60_000 }],
    });
    await issue(cementId, 3300, '2026-10-10');
    await issue(cementId, 20, '2026-10-28', 'RETURN');
    await issue(steelId, 41, '2026-10-12');
  });

  it('reconciles theoretical against actual consumption with the penal recovery', async () => {
    const statement = await reconciliation.statement(contractId, org.organizationId);
    assert.equal(statement.issueScope, 'PROJECT');
    assert.equal(statement.totals.itemsWithNorms, 2);
    assert.equal(statement.totals.certifiedItemsWithoutNorms, 1, 'earthwork has no norm');
    const [cement, steel] = statement.materials;
    assert.deepEqual([cement.name, cement.theoretical, cement.allowance, cement.issued, cement.returned, cement.actual, cement.excess, cement.status],
      ['OPC Cement', 3200, 3264, 3300, 20, 3280, 16, 'EXCESS']);
    assert.deepEqual(cement.clientSupply, { issueRate: 380, penalRate: 760, received: 3500, returnedToClient: 0, inStores: 220, penalRecovery: 12_160 });
    assert.deepEqual([steel.theoretical, steel.allowance, steel.actual, steel.status, steel.clientSupply], [40, 41.2, 41, 'WITHIN', null]);
    assert.equal(statement.totals.penalRecovery, 12_160);

    const before = await reconciliation.statement(contractId, org.organizationId, '2026-10-05');
    assert.deepEqual([before.materials[0].theoretical, before.materials[0].actual, before.materials[0].clientSupply?.received], [0, 0, 3500]);
  });

  it('hands unused material back to the client, never more than came in or is in stores', async () => {
    await assert.rejects(
      clientMaterials.record(contractId, org.organizationId, org.manager.id, { type: 'RETURNED', materialId: cementId, warehouseId, quantity: 3600, movedOn: '2026-11-01' }),
      (error: unknown) => error instanceof BadRequestException && /Only 3,500 Bags/.test(error.message),
    );
    await assert.rejects(
      clientMaterials.record(contractId, org.organizationId, org.manager.id, { type: 'RETURNED', materialId: cementId, warehouseId, quantity: 300, movedOn: '2026-11-01' }),
      (error: unknown) => error instanceof BadRequestException && /Only 220 Bags of OPC Cement available/.test(error.message),
    );
    const handedBack = await clientMaterials.record(contractId, org.organizationId, org.manager.id, { type: 'RETURNED', materialId: cementId, warehouseId, quantity: 200, movedOn: '2026-11-01' });
    assert.equal(handedBack.code, 'CRN-0001');
    const [cement] = (await reconciliation.statement(contractId, org.organizationId)).materials;
    assert.deepEqual([cement.clientSupply?.returnedToClient, cement.clientSupply?.inStores], [200, 20]);
    const ledgerRow = await prisma.inventoryTransaction.findFirst({ where: { reference: 'CRN-0001' } });
    assert.equal(ledgerRow?.type, 'RETURN_TO_SUPPLIER');
    await assert.rejects(clientMaterials.save(contractId, org.organizationId, { materials: [] }), ConflictException, 'received material stays on the list');
  });

  it('keeps every record inside its organization', async () => {
    const other = await createOrganization(prisma, 'Reconciliation other');
    await assert.rejects(reconciliation.statement(contractId, other.organizationId), NotFoundException);
    await assert.rejects(clientMaterials.find(contractId, other.organizationId), NotFoundException);
    const theirNorm = await norms.create(other.organizationId, {
      name: 'RCC M25', workUnit: 'cum',
      components: [{ materialId: (await prisma.material.create({ data: { sku: 'X', name: 'X', unit: 'Bags', organizationId: other.organizationId } })).id, quantityPerUnit: 1, wastagePercent: 0 }],
    });
    await assert.rejects(itemNorms.save(contractId, org.organizationId, { items: [{ contractItemId: items.rcc, normId: theirNorm.id }] }), NotFoundException);
    await assert.rejects(norms.create(org.organizationId, { name: 'Theirs', workUnit: 'cum', components: [{ materialId: theirNorm.components[0].materialId, quantityPerUnit: 1, wastagePercent: 0 }] }), NotFoundException);
  });
});
