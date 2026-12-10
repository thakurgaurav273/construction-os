import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { roundMoney, roundQuantity } from '../billing-math';
import { allowedQuantity, consumptionBalance, penalRecovery, theoreticalQuantity, type ConsumptionUse } from './reconciliation-math';
import type { ReconciliationBreakdownView, ReconciliationMaterialView, ReconciliationView } from './reconciliation-view';

const CONTRACT_SELECT = {
  id: true, code: true, title: true, reference: true, direction: true, projectId: true,
  project: { select: { id: true, name: true } },
  client: { select: { name: true } },
  vendor: { select: { name: true } },
  items: {
    orderBy: [{ sortOrder: 'asc' }, { itemNo: 'asc' }],
    select: {
      id: true, itemNo: true, description: true, unit: true,
      norm: {
        select: {
          id: true, name: true, workUnit: true,
          components: { orderBy: { sortOrder: 'asc' }, include: { material: { select: { id: true, name: true, unit: true } } } },
        },
      },
    },
  },
} satisfies Prisma.ContractSelect;

interface MaterialEntry {
  materialId: string;
  name: string;
  unit: string;
  uses: (ConsumptionUse & { itemNo: string; description: string; itemUnit: string })[];
}

/** The end of the given day in UTC, so a statement "as at 30 Nov" includes everything dated that day. */
function endOfDay(day: string): Date {
  return new Date(`${day.slice(0, 10)}T23:59:59.999Z`);
}

/**
 * Material reconciliation for a contract: what the certified work should have consumed by the norms on its BOQ
 * items, with permissible wastage, against what the stores actually issued (net of returns). On a client contract
 * every issue to the project counts, since the client looks at the whole site; on a subcontract only issues made to
 * that subcontractor. Client-supplied material also shows what came in, what went back and the penal recovery.
 */
@Injectable()
export class MaterialReconciliationService {
  constructor(private readonly prisma: PrismaService) {}

  async statement(contractId: string, organizationId: string, asOf?: string): Promise<ReconciliationView> {
    const contract = await this.prisma.contract.findFirst({ where: { id: contractId, organizationId }, select: CONTRACT_SELECT });
    if (!contract) throw new NotFoundException('Contract not found.');
    const cutoff = asOf ? endOfDay(asOf) : null;
    const itemIds = contract.items.map((item) => item.id);

    const [certified, supplies] = await Promise.all([
      this.prisma.raBillLine.groupBy({
        by: ['contractItemId'],
        where: { contractItemId: { in: itemIds }, bill: { status: 'CERTIFIED', ...(cutoff ? { periodTo: { lte: cutoff } } : {}) } },
        _sum: { certifiedQuantity: true },
      }),
      this.prisma.clientSuppliedMaterial.findMany({
        where: { contractId },
        orderBy: { createdAt: 'asc' },
        include: {
          material: { select: { id: true, name: true, unit: true } },
          movements: { where: cutoff ? { movedOn: { lte: cutoff } } : {}, select: { type: true, quantity: true } },
        },
      }),
    ]);
    const certifiedByItem = new Map(certified.map((entry) => [entry.contractItemId, entry._sum.certifiedQuantity?.toNumber() ?? 0]));

    const materials = new Map<string, MaterialEntry>();
    const entryFor = (material: { id: string; name: string; unit: string }): MaterialEntry => {
      const existing = materials.get(material.id);
      if (existing) return existing;
      const created: MaterialEntry = { materialId: material.id, name: material.name, unit: material.unit, uses: [] };
      materials.set(material.id, created);
      return created;
    };
    for (const item of contract.items) {
      for (const component of item.norm?.components ?? []) {
        entryFor(component.material).uses.push({
          itemNo: item.itemNo,
          description: item.description,
          itemUnit: item.unit,
          certifiedQuantity: certifiedByItem.get(item.id) ?? 0,
          quantityPerUnit: component.quantityPerUnit.toNumber(),
          wastagePercent: component.wastagePercent.toNumber(),
        });
      }
    }
    supplies.forEach((supply) => entryFor(supply.material));

    const issueScope = contract.direction === 'CLIENT' ? 'PROJECT' : 'SUBCONTRACT';
    const issues = materials.size === 0 ? [] : await this.prisma.materialIssue.groupBy({
      by: ['materialId', 'type'],
      where: {
        organizationId,
        materialId: { in: [...materials.keys()] },
        ...(issueScope === 'PROJECT' ? { projectId: contract.projectId } : { contractId }),
        ...(cutoff ? { issuedOn: { lte: cutoff } } : {}),
      },
      _sum: { quantity: true },
    });
    const issued = (materialId: string, type: 'ISSUE' | 'RETURN'): number =>
      issues.find((row) => row.materialId === materialId && row.type === type)?._sum.quantity?.toNumber() ?? 0;

    const rows: ReconciliationMaterialView[] = [...materials.values()].map((entry) => {
      const issuedQuantity = roundQuantity(issued(entry.materialId, 'ISSUE'));
      const returnedQuantity = roundQuantity(issued(entry.materialId, 'RETURN'));
      const balance = consumptionBalance(entry.uses, issuedQuantity - returnedQuantity);
      const supply = supplies.find((candidate) => candidate.materialId === entry.materialId);
      const moved = (type: 'RECEIVED' | 'RETURNED'): number =>
        roundQuantity(supply?.movements.filter((movement) => movement.type === type).reduce((sum, movement) => sum + movement.quantity.toNumber(), 0) ?? 0);
      const breakdown: ReconciliationBreakdownView[] = entry.uses.map((use) => ({
        itemNo: use.itemNo,
        description: use.description,
        itemUnit: use.itemUnit,
        certifiedQuantity: use.certifiedQuantity,
        quantityPerUnit: use.quantityPerUnit,
        wastagePercent: use.wastagePercent,
        theoretical: theoreticalQuantity(use),
        allowance: allowedQuantity(use),
      }));
      return {
        materialId: entry.materialId,
        name: entry.name,
        unit: entry.unit,
        issued: issuedQuantity,
        returned: returnedQuantity,
        ...balance,
        breakdown,
        clientSupply: supply ? {
          issueRate: supply.issueRate.toNumber(),
          penalRate: supply.penalRate.toNumber(),
          received: moved('RECEIVED'),
          returnedToClient: moved('RETURNED'),
          inStores: roundQuantity(moved('RECEIVED') - moved('RETURNED') - balance.actual),
          penalRecovery: penalRecovery(balance.excess, supply.penalRate.toNumber()),
        } : null,
      };
    });

    return {
      contract: { id: contract.id, code: contract.code, title: contract.title, reference: contract.reference, direction: contract.direction },
      project: contract.project,
      partyName: (contract.direction === 'CLIENT' ? contract.client : contract.vendor)?.name ?? null,
      asOf: asOf ? asOf.slice(0, 10) : null,
      issueScope,
      items: contract.items.map((item) => ({
        itemId: item.id,
        itemNo: item.itemNo,
        description: item.description,
        unit: item.unit,
        certifiedQuantity: certifiedByItem.get(item.id) ?? 0,
        norm: item.norm ? { id: item.norm.id, name: item.norm.name, workUnit: item.norm.workUnit } : null,
      })),
      materials: rows,
      totals: {
        itemsWithNorms: contract.items.filter((item) => item.norm).length,
        certifiedItemsWithoutNorms: contract.items.filter((item) => !item.norm && (certifiedByItem.get(item.id) ?? 0) > 0).length,
        penalRecovery: roundMoney(rows.reduce((sum, row) => sum + (row.clientSupply?.penalRecovery ?? 0), 0)),
      },
    };
  }
}
