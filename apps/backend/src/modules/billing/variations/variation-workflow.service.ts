import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma, VariationStatus } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { formatRupees } from '../../procurement/purchase-order-history.service';
import { roundQuantity } from '../billing-math';
import { MAX_CONTRACT_ITEMS } from '../billing.constants';
import { LoadedContract } from '../contract.mapper';
import { ApproveVariationDto, RejectVariationDto } from '../dto/variation.dto';
import { LoadedVariation, VariationView, variationAmount } from './variation.mapper';
import { VariationsService } from './variations.service';

interface ActivityEntry {
  type: 'approval' | 'alert' | 'update';
  title: string;
  description: string;
}

/**
 * RAISED → SUBMITTED (to the client, or to us on a subcontract) → APPROVED or REJECTED. Approving is the only step
 * that changes the BOQ: a new item is added as an extra item, a quantity change updates the item and keeps its
 * quantity at award. On a subcontract, approving commits money we owe, so whoever raised it can't approve it.
 */
@Injectable()
export class VariationWorkflowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly variations: VariationsService,
  ) {}

  async submit(contractId: string, variationId: string, organizationId: string, userId: string): Promise<VariationView> {
    const contract = await this.variations.findActiveContract(contractId, organizationId);
    const variation = await this.variations.findVariationOrThrow(contractId, variationId, organizationId);
    const toClient = contract.direction === 'CLIENT';
    await this.prisma.$transaction(async (tx) => {
      await this.moveStatus(tx, variation, 'RAISED', { status: 'SUBMITTED', submittedAt: new Date() });
      await this.recordActivity(tx, contract, userId, {
        type: 'update',
        title: toClient ? 'Variation submitted to client' : 'Variation submitted for approval',
        description: `${variation.code} on ${contract.code}: ${describe(variation)} for ${formatRupees(variationAmount(variation))}.`,
      });
    });
    return this.variations.findOne(contractId, variationId, organizationId);
  }

  async approve(contractId: string, variationId: string, organizationId: string, userId: string, dto: ApproveVariationDto): Promise<VariationView> {
    const contract = await this.variations.findActiveContract(contractId, organizationId);
    const variation = await this.variations.findVariationOrThrow(contractId, variationId, organizationId);
    if (variation.status !== 'SUBMITTED') throw new ConflictException(`Only submitted variations can be approved. ${variation.code} is ${variation.status.toLowerCase()}.`);
    if (contract.direction === 'SUBCONTRACT' && variation.raisedById === userId) {
      throw new ForbiddenException("You can't approve a subcontractor variation you raised. Ask another approver.");
    }

    const approvedQuantity = roundQuantity(dto.approvedQuantity ?? variation.quantity.toNumber());
    const approvedRate = variation.kind === 'NEW_ITEM' ? dto.approvedRate ?? variation.rate.toNumber() : variation.rate.toNumber();
    const applyToBoq = variation.kind === 'NEW_ITEM'
      ? this.newItemWriter(contract, variation, approvedQuantity, approvedRate)
      : await this.quantityChangeWriter(contract, variation, approvedQuantity);

    await this.prisma.$transaction(async (tx) => {
      const contractItemId = await applyToBoq(tx);
      await this.moveStatus(tx, variation, 'SUBMITTED', {
        status: 'APPROVED',
        approvedQuantity,
        approvedRate,
        approvalReference: dto.approvalReference?.trim() || null,
        decisionNote: dto.note?.trim() ?? '',
        decidedAt: new Date(),
        decidedById: userId,
        contractItemId,
      });
      await this.recordActivity(tx, contract, userId, {
        type: 'approval',
        title: 'Variation approved',
        description: `${variation.code} on ${contract.code}: item ${variation.itemNo} approved for ${formatRupees(approvedQuantity * approvedRate)} and added to the BOQ.`,
      });
    });
    return this.variations.findOne(contractId, variationId, organizationId);
  }

  async reject(contractId: string, variationId: string, organizationId: string, userId: string, dto: RejectVariationDto): Promise<VariationView> {
    const contract = await this.variations.findActiveContract(contractId, organizationId);
    const variation = await this.variations.findVariationOrThrow(contractId, variationId, organizationId);
    await this.prisma.$transaction(async (tx) => {
      await this.moveStatus(tx, variation, 'SUBMITTED', { status: 'REJECTED', decisionNote: dto.note, decidedAt: new Date(), decidedById: userId });
      await this.recordActivity(tx, contract, userId, {
        type: 'alert',
        title: 'Variation rejected',
        description: `${variation.code} on ${contract.code} (item ${variation.itemNo}) was rejected: ${dto.note}`,
      });
    });
    return this.variations.findOne(contractId, variationId, organizationId);
  }

  private newItemWriter(
    contract: LoadedContract,
    variation: LoadedVariation,
    quantity: number,
    rate: number,
  ): (tx: Prisma.TransactionClient) => Promise<string> {
    if (quantity <= 0) throw new BadRequestException('Approve a quantity above zero, or reject the variation.');
    if (contract.items.length >= MAX_CONTRACT_ITEMS) throw new BadRequestException(`A BOQ can have up to ${MAX_CONTRACT_ITEMS} items.`);
    this.variations.assertItemNoFree(contract, variation.itemNo);
    const sortOrder = contract.items.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1;
    return async (tx) => {
      const item = await tx.contractItem.create({
        data: {
          contractId: contract.id,
          itemNo: variation.itemNo,
          rateCode: variation.rateCode,
          description: variation.description,
          unit: variation.unit,
          quantity,
          rate,
          isExtra: true,
          originalQuantity: 0,
          sortOrder,
        },
      });
      return item.id;
    };
  }

  /** The item can't drop below what has already been certified against it. */
  private async quantityChangeWriter(
    contract: LoadedContract,
    variation: LoadedVariation,
    change: number,
  ): Promise<(tx: Prisma.TransactionClient) => Promise<string>> {
    const item = contract.items.find((candidate) => candidate.id === variation.contractItemId);
    if (!item) throw new ConflictException(`The BOQ item this variation changes has been removed. Reject ${variation.code} and raise it again.`);
    if (change === 0) throw new BadRequestException('Approve a change other than zero, or reject the variation.');

    const newQuantity = roundQuantity(item.quantity.toNumber() + change);
    const certified = await this.prisma.raBillLine.aggregate({
      where: { contractItemId: item.id, bill: { status: 'CERTIFIED' } },
      _sum: { certifiedQuantity: true },
    });
    const certifiedQuantity = certified._sum.certifiedQuantity?.toNumber() ?? 0;
    if (newQuantity < certifiedQuantity) {
      throw new BadRequestException(`${certifiedQuantity} ${item.unit} of item ${item.itemNo} is already certified, so it can't go down to ${newQuantity}.`);
    }
    return async (tx) => {
      await tx.contractItem.update({
        where: { id: item.id },
        data: { quantity: newQuantity, originalQuantity: item.originalQuantity ?? item.quantity },
      });
      return item.id;
    };
  }

  /** Guards against two people deciding the same variation at once. */
  private async moveStatus(
    tx: Prisma.TransactionClient,
    variation: LoadedVariation,
    from: VariationStatus,
    data: Prisma.VariationOrderUncheckedUpdateManyInput,
  ): Promise<void> {
    const { count } = await tx.variationOrder.updateMany({ where: { id: variation.id, status: from }, data });
    if (count === 0) {
      const action = data.status === 'SUBMITTED' ? 'submitted' : 'decided';
      throw new ConflictException(`${variation.code} can't be ${action} now. Reload the contract to see where it stands.`);
    }
  }

  private async recordActivity(tx: Prisma.TransactionClient, contract: LoadedContract, actorId: string, entry: ActivityEntry): Promise<void> {
    await tx.activity.create({
      data: {
        ...entry,
        entityType: 'contract',
        entityId: contract.id,
        metadata: { contractCode: contract.code },
        actorId,
        projectId: contract.projectId,
        organizationId: contract.organizationId,
      },
    });
  }
}

function describe(variation: LoadedVariation): string {
  const quantity = variation.quantity.toNumber();
  if (variation.kind === 'NEW_ITEM') return `new item ${variation.itemNo}, ${quantity} ${variation.unit}`;
  return `item ${variation.itemNo} ${quantity > 0 ? '+' : ''}${quantity} ${variation.unit}`;
}
