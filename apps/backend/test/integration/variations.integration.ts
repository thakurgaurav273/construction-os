import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { ContractDirection } from '@prisma/client';
import type { PrismaService } from '../../src/database/prisma.service';
import { ClientsService } from '../../src/modules/billing/clients.service';
import { ContractItemsService } from '../../src/modules/billing/contract-items.service';
import { ContractsService } from '../../src/modules/billing/contracts.service';
import { RaBillHistoryService } from '../../src/modules/billing/ra-bill-history.service';
import { RaBillSettlementService } from '../../src/modules/billing/ra-bill-settlement.service';
import { RaBillTotalsService } from '../../src/modules/billing/ra-bill-totals.service';
import { RaBillWorkflowService } from '../../src/modules/billing/ra-bill-workflow.service';
import { RaBillsService } from '../../src/modules/billing/ra-bills.service';
import { MaterialRecoveryService } from '../../src/modules/billing/recovery/material-recovery.service';
import { RetentionService } from '../../src/modules/billing/retention.service';
import { VariationWorkflowService } from '../../src/modules/billing/variations/variation-workflow.service';
import { VariationsService } from '../../src/modules/billing/variations/variations.service';
import type { DocumentsService } from '../../src/modules/documents/documents.service';
import { BillingPayablesService } from '../../src/modules/finance/billing-payables.service';
import { FinanceHistoryService } from '../../src/modules/finance/finance-history.service';
import { VendorsService } from '../../src/modules/procurement/vendors.service';
import { connectTestDatabase } from './support/test-database';
import { OrganizationFixture, createOrganization, createVendor } from './support/fixtures';

describe('variation orders', () => {
  let prisma: PrismaService;
  let contracts: ContractsService;
  let items: ContractItemsService;
  let bills: RaBillsService;
  let billWorkflow: RaBillWorkflowService;
  let variations: VariationsService;
  let workflow: VariationWorkflowService;
  let org: OrganizationFixture;
  let vendorId: string;
  let clientId: string;

  before(async () => {
    prisma = await connectTestDatabase();
    const totals = new RaBillTotalsService();
    const history = new RaBillHistoryService();
    const payables = new BillingPayablesService(new FinanceHistoryService(prisma));
    const clients = new ClientsService(prisma);
    const retention = new RetentionService(prisma, payables);
    contracts = new ContractsService(prisma, clients, new VendorsService(prisma), retention, new MaterialRecoveryService(prisma, totals));
    items = new ContractItemsService(prisma, contracts, totals);
    bills = new RaBillsService(prisma, contracts, totals, history);
    billWorkflow = new RaBillWorkflowService(prisma, bills, totals, new RaBillSettlementService(payables), payables, history);
    // These tests attach no files, so storage is never reached.
    variations = new VariationsService(prisma, contracts, {} as unknown as DocumentsService);
    workflow = new VariationWorkflowService(prisma, variations);
    org = await createOrganization(prisma, 'Variations');
    vendorId = await createVendor(prisma, org.organizationId, 'Shakti Formwork');
    clientId = (await clients.create(org.organizationId, org.owner.id, { name: 'Metro Rail Corp' })).id;
  });
  after(() => prisma.$disconnect());

  const today = new Date().toISOString().slice(0, 10);

  /** One BOQ line: 500 cum at ₹1,000 = ₹5,00,000. */
  async function contractFor(direction: ContractDirection): Promise<{ contractId: string; itemId: string }> {
    const contract = await contracts.create(org.organizationId, org.owner.id, {
      direction,
      projectId: org.projectId,
      ...(direction === 'CLIENT' ? { clientId } : { vendorId }),
      title: `${direction} retaining walls`,
    });
    const detail = await items.replaceItems(contract.id, org.organizationId, {
      items: [{ itemNo: '1', description: 'RCC M25 in walls', unit: 'cum', quantity: 500, rate: 1000 }],
    });
    return { contractId: contract.id, itemId: detail.items[0].id };
  }

  it('adds an approved new item to the BOQ as an extra item, at the approved quantity and rate', async () => {
    const { contractId } = await contractFor('CLIENT');
    const raised = await variations.create(contractId, org.organizationId, org.manager.id, {
      kind: 'NEW_ITEM', itemNo: 'EI-1', description: 'Waterproofing to wall face', unit: 'sqm', quantity: 200, rate: 450,
      rateBasis: 'MARKET_RATE', reason: 'Client instruction after the monsoon',
    });
    assert.equal(raised.code, 'VO-0001');
    assert.equal((await contracts.findOne(contractId, org.organizationId)).items.length, 1, 'a raised variation is not billable yet');

    await workflow.submit(contractId, raised.id, org.organizationId, org.manager.id);
    await assert.rejects(variations.update(contractId, raised.id, org.organizationId, { quantity: 250 }), ConflictException);
    const approved = await workflow.approve(contractId, raised.id, org.organizationId, org.owner.id, { approvedQuantity: 180, approvedRate: 420 });
    assert.equal(approved.status, 'APPROVED');
    assert.equal(approved.approvedAmount, 75_600);

    const contract = await contracts.findOne(contractId, org.organizationId);
    const extra = contract.items.find((item) => item.itemNo === 'EI-1');
    assert.ok(extra);
    assert.equal(extra.isExtra, true);
    assert.equal(extra.quantity, 180);
    assert.equal(extra.rate, 420);
    assert.equal(extra.originalQuantity, 0);
    assert.deepEqual(extra.variationCodes, ['VO-0001']);
    assert.deepEqual(contract.variations, {
      originalValue: 500_000, approvedValue: 75_600, revisedValue: 575_600, pendingValue: 0, pendingCount: 0, approvedCount: 1,
    });
  });

  it('changes a BOQ quantity at the contract rate and keeps the quantity at award', async () => {
    const { contractId, itemId } = await contractFor('CLIENT');
    const first = await variations.create(contractId, org.organizationId, org.manager.id, {
      kind: 'QUANTITY_CHANGE', contractItemId: itemId, quantity: 50, rate: 5, reason: 'Wall raised by 600 mm',
    });
    assert.equal(first.rate, 1000, 'a quantity change is priced at the item rate, whatever is sent');
    await workflow.submit(contractId, first.id, org.organizationId, org.manager.id);
    await workflow.approve(contractId, first.id, org.organizationId, org.owner.id, { approvedRate: 9_999 });

    const second = await variations.create(contractId, org.organizationId, org.manager.id, {
      kind: 'QUANTITY_CHANGE', contractItemId: itemId, quantity: -30, reason: 'Return wall omitted',
    });
    await workflow.submit(contractId, second.id, org.organizationId, org.manager.id);
    await workflow.approve(contractId, second.id, org.organizationId, org.owner.id, {});

    const item = (await contracts.findOne(contractId, org.organizationId)).items[0];
    assert.equal(item.quantity, 520);
    assert.equal(item.rate, 1000);
    assert.equal(item.originalQuantity, 500, 'the quantity at award survives a second variation');
    assert.deepEqual(item.variationCodes, ['VO-0001', 'VO-0002']);
  });

  it('refuses to cut a quantity below what is already certified', async () => {
    const { contractId, itemId } = await contractFor('CLIENT');
    const bill = await bills.create(contractId, org.organizationId, org.manager.id, { periodFrom: today, periodTo: today });
    await bills.replaceMeasurements(bill.id, itemId, org.organizationId, { rows: [{ description: 'Walls 1-4', type: 'DIRECT', quantity: 450 }] });
    await billWorkflow.submit(bill.id, org.organizationId, org.manager.id);
    await billWorkflow.certify(bill.id, org.organizationId, org.owner.id, {});

    const cut = await variations.create(contractId, org.organizationId, org.manager.id, {
      kind: 'QUANTITY_CHANGE', contractItemId: itemId, quantity: -100, reason: 'Wall 5 dropped',
    });
    await workflow.submit(contractId, cut.id, org.organizationId, org.manager.id);
    await assert.rejects(workflow.approve(contractId, cut.id, org.organizationId, org.owner.id, {}), BadRequestException);
    assert.equal((await contracts.findOne(contractId, org.organizationId)).items[0].quantity, 500, 'nothing changes when refused');

    const rejected = await workflow.reject(contractId, cut.id, org.organizationId, org.owner.id, { note: '450 cum already certified' });
    assert.equal(rejected.status, 'REJECTED');
    assert.equal((await contracts.findOne(contractId, org.organizationId)).variations.pendingCount, 0);
  });

  it('on a subcontract, needs someone other than whoever raised it to approve', async () => {
    const { contractId } = await contractFor('SUBCONTRACT');
    const raised = await variations.create(contractId, org.organizationId, org.manager.id, {
      kind: 'NEW_ITEM', itemNo: 'EI-1', description: 'Extra shuttering', unit: 'sqm', quantity: 100, rate: 300, rateBasis: 'AGREED', reason: 'Curved wall',
    });
    await workflow.submit(contractId, raised.id, org.organizationId, org.manager.id);
    await assert.rejects(workflow.approve(contractId, raised.id, org.organizationId, org.manager.id, {}), ForbiddenException);
    assert.equal((await workflow.approve(contractId, raised.id, org.organizationId, org.owner.id, {})).status, 'APPROVED');
  });

  it('keeps variations inside their organization', async () => {
    const { contractId } = await contractFor('CLIENT');
    const other = await createOrganization(prisma, 'Variations Other');
    await assert.rejects(variations.findAll(contractId, other.organizationId), /Contract not found/);
  });
});
