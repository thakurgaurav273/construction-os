import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ClientMaterialMovementType, Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { normalizeOptionalText } from '../../../common/utils/normalize-text';
import { StockLedgerService } from '../../inventory/stock-ledger.service';
import { nextDocumentNumber, withDocumentNumberRetry } from '../../procurement/document-numbers';
import { isFutureDay } from '../../procurement/procurement-math';
import { roundQuantity } from '../billing-math';
import { RecordClientMaterialDto, SaveClientSuppliedMaterialsDto } from '../dto/reconciliation.dto';

export interface ClientSupplyView {
  materialId: string;
  name: string;
  unit: string;
  issueRate: number;
  penalRate: number;
  received: number;
  returnedToClient: number;
}

export interface ClientMaterialMovementView {
  id: string;
  code: string;
  type: ClientMaterialMovementType;
  materialName: string;
  unit: string;
  quantity: number;
  movedOn: string;
  warehouseName: string;
  challanNo: string | null;
  note: string | null;
  recordedBy: string;
}

export interface ClientMaterialsView {
  supplies: ClientSupplyView[];
  movements: ClientMaterialMovementView[];
}

const DOCUMENTS: Record<ClientMaterialMovementType, { prefix: string; title: string; verb: string }> = {
  RECEIVED: { prefix: 'CMR', title: 'Client material received', verb: 'received from the client into' },
  RETURNED: { prefix: 'CRN', title: 'Client material returned', verb: 'returned to the client from' },
};

const MOVEMENT_INCLUDE = {
  supply: { select: { material: { select: { name: true, unit: true } } } },
  warehouse: { select: { name: true } },
  recordedBy: { select: { name: true } },
} satisfies Prisma.ClientMaterialMovementInclude;

type LoadedMovement = Prisma.ClientMaterialMovementGetPayload<{ include: typeof MOVEMENT_INCLUDE }>;

function toMovementView(movement: LoadedMovement): ClientMaterialMovementView {
  return {
    id: movement.id,
    code: movement.code,
    type: movement.type,
    materialName: movement.supply.material.name,
    unit: movement.supply.material.unit,
    quantity: movement.quantity.toNumber(),
    movedOn: movement.movedOn.toISOString().slice(0, 10),
    warehouseName: movement.warehouse.name,
    challanNo: movement.challanNo,
    note: movement.note,
    recordedBy: movement.recordedBy.name,
  };
}

/**
 * Material the client supplies free on a contract. Receipts come into our stores at the client's issue rate (what
 * it recovers from our bills), so stock value stays right without distorting purchased stock of the same material;
 * unused material can be handed back. Both are numbered notes (CMR / CRN) that move stock through the ledger.
 */
@Injectable()
export class ClientMaterialsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedgerService,
  ) {}

  async find(contractId: string, organizationId: string): Promise<ClientMaterialsView> {
    await this.findContract(contractId, organizationId);
    const [supplies, movements] = await Promise.all([
      this.prisma.clientSuppliedMaterial.findMany({
        where: { contractId },
        orderBy: { createdAt: 'asc' },
        include: { material: { select: { name: true, unit: true } }, movements: { select: { type: true, quantity: true } } },
      }),
      this.prisma.clientMaterialMovement.findMany({
        where: { supply: { contractId } },
        include: MOVEMENT_INCLUDE,
        orderBy: [{ movedOn: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);
    return {
      supplies: supplies.map((supply) => {
        const total = (type: ClientMaterialMovementType): number => roundQuantity(supply.movements
          .filter((movement) => movement.type === type)
          .reduce((sum, movement) => sum + movement.quantity.toNumber(), 0));
        return {
          materialId: supply.materialId,
          name: supply.material.name,
          unit: supply.material.unit,
          issueRate: supply.issueRate.toNumber(),
          penalRate: supply.penalRate.toNumber(),
          received: total('RECEIVED'),
          returnedToClient: total('RETURNED'),
        };
      }),
      movements: movements.map(toMovementView),
    };
  }

  /** Replaces the list. A material already received can't come off it, since its notes would lose their contract. */
  async save(contractId: string, organizationId: string, dto: SaveClientSuppliedMaterialsDto): Promise<ClientMaterialsView> {
    const contract = await this.findContract(contractId, organizationId);
    if (contract.direction !== 'CLIENT') throw new BadRequestException('Client-supplied material applies to client contracts.');
    const ids = dto.materials.map((entry) => entry.materialId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Each material can appear once.');
    const found = await this.prisma.material.count({ where: { id: { in: ids }, organizationId, deletedAt: null } });
    if (found !== ids.length) throw new NotFoundException('A material was not found.');

    const removed = await this.prisma.clientSuppliedMaterial.findMany({
      where: { contractId, materialId: { notIn: ids } },
      select: { id: true, material: { select: { name: true } }, _count: { select: { movements: true } } },
    });
    const inUse = removed.find((supply) => supply._count.movements > 0);
    if (inUse) throw new ConflictException(`${inUse.material.name} has already been received on this contract, so it stays on the list.`);

    await this.prisma.$transaction([
      this.prisma.clientSuppliedMaterial.deleteMany({ where: { id: { in: removed.map((supply) => supply.id) } } }),
      ...dto.materials.map((entry) => this.prisma.clientSuppliedMaterial.upsert({
        where: { contractId_materialId: { contractId, materialId: entry.materialId } },
        create: { contractId, materialId: entry.materialId, issueRate: entry.issueRate, penalRate: entry.penalRate, organizationId },
        update: { issueRate: entry.issueRate, penalRate: entry.penalRate },
      })),
    ]);
    return this.find(contractId, organizationId);
  }

  async record(contractId: string, organizationId: string, userId: string, dto: RecordClientMaterialDto): Promise<ClientMaterialMovementView> {
    const contract = await this.findContract(contractId, organizationId);
    const supply = await this.prisma.clientSuppliedMaterial.findUnique({
      where: { contractId_materialId: { contractId, materialId: dto.materialId } },
      include: { material: { select: { name: true, unit: true } }, movements: { select: { type: true, quantity: true } } },
    });
    if (!supply) throw new BadRequestException('Add the material to the client-supplied list first.');
    if (dto.type === 'RECEIVED' && contract.status !== 'ACTIVE') throw new BadRequestException(`${contract.code} is closed, so nothing more can be received on it.`);
    const warehouse = await this.prisma.warehouse.findFirst({ where: { id: dto.warehouseId, organizationId, deletedAt: null }, select: { id: true, name: true } });
    if (!warehouse) throw new NotFoundException('Store not found.');
    const movedOn = new Date(`${dto.movedOn.slice(0, 10)}T00:00:00Z`);
    if (isFutureDay(movedOn)) throw new BadRequestException("The date can't be in the future.");

    if (dto.type === 'RETURNED') {
      const net = supply.movements.reduce((sum, movement) => sum + (movement.type === 'RECEIVED' ? 1 : -1) * movement.quantity.toNumber(), 0);
      if (dto.quantity > roundQuantity(net)) {
        throw new BadRequestException(`Only ${roundQuantity(net).toLocaleString('en-IN')} ${supply.material.unit} of ${supply.material.name} has been received from the client and not returned.`);
      }
    }

    const document = DOCUMENTS[dto.type];
    const note = normalizeOptionalText(dto.note) ?? null;
    const saved = await withDocumentNumberRetry(() => this.prisma.$transaction(async (tx) => {
      const existing = await tx.clientMaterialMovement.findMany({
        where: { organizationId, code: { startsWith: `${document.prefix}-` } },
        select: { code: true },
      });
      const code = nextDocumentNumber(document.prefix, existing.map((movement) => movement.code));
      const ledgerNote = note ?? `${document.title} - ${contract.code}`;
      if (dto.type === 'RECEIVED') {
        await this.ledger.receive(tx, {
          organizationId,
          warehouseId: warehouse.id,
          projectId: contract.projectId,
          reference: code,
          note: ledgerNote,
          occurredAt: movedOn,
          lines: [{ materialId: dto.materialId, quantity: dto.quantity, unitCost: supply.issueRate.toNumber() }],
          fromPurchase: false,
        });
      } else {
        await this.ledger.dispatchFromStore(tx, {
          organizationId,
          warehouseId: warehouse.id,
          materialId: dto.materialId,
          projectId: contract.projectId,
          quantity: dto.quantity,
          reference: code,
          note: ledgerNote,
          occurredAt: movedOn,
        });
      }
      const movement = await tx.clientMaterialMovement.create({
        data: {
          code,
          type: dto.type,
          supplyId: supply.id,
          warehouseId: warehouse.id,
          quantity: dto.quantity,
          movedOn,
          challanNo: normalizeOptionalText(dto.challanNo) ?? null,
          note,
          recordedById: userId,
          organizationId,
        },
        include: MOVEMENT_INCLUDE,
      });
      await tx.activity.create({
        data: {
          type: 'update',
          title: document.title,
          description: `${code}: ${dto.quantity} ${supply.material.unit} of ${supply.material.name} ${document.verb} ${warehouse.name} (${contract.code}).`,
          entityType: 'contract',
          entityId: contract.id,
          metadata: { code, materialId: dto.materialId, quantity: dto.quantity },
          actorId: userId,
          projectId: contract.projectId,
          organizationId,
        },
      });
      return movement;
    }));
    return toMovementView(saved);
  }

  private async findContract(contractId: string, organizationId: string): Promise<{ id: string; code: string; direction: 'CLIENT' | 'SUBCONTRACT'; status: 'ACTIVE' | 'CLOSED'; projectId: string }> {
    const contract = await this.prisma.contract.findFirst({
      where: { id: contractId, organizationId },
      select: { id: true, code: true, direction: true, status: true, projectId: true },
    });
    if (!contract) throw new NotFoundException('Contract not found.');
    return contract;
  }
}
