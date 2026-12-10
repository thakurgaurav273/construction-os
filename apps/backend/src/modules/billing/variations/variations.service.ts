import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { VariationKind, VariationRateBasis } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { DocumentsService } from '../../documents/documents.service';
import { nextDocumentNumber, withDocumentNumberRetry } from '../../procurement/document-numbers';
import {
  MAX_VARIATIONS_PER_CONTRACT, MAX_VARIATION_ATTACHMENTS, VARIATION_ATTACHMENT_MIME_TYPES,
} from '../billing.constants';
import { LoadedContract } from '../contract.mapper';
import { ContractsService } from '../contracts.service';
import { CreateVariationDto, UpdateVariationDto } from '../dto/variation.dto';
import {
  LoadedVariation, VARIATION_ATTACHMENT_TYPE, VARIATION_INCLUDE, VariationAttachmentView, VariationView, toVariationView,
} from './variation.mapper';

interface VariationFields {
  kind: VariationKind;
  contractItemId: string | null;
  itemNo: string;
  rateCode: string | null;
  description: string;
  unit: string;
  rateBasis: VariationRateBasis | null;
  quantity: number;
  rate: number;
  reason: string;
}

type VariationInput = Partial<Omit<VariationFields, 'kind'>> & { kind: VariationKind };

const ATTACHMENT_SELECT = { id: true, name: true, type: true, mimeType: true, size: true, createdAt: true, entityId: true } as const;

/** Raising and editing variation orders, and their supporting documents. The approval steps live in VariationWorkflowService. */
@Injectable()
export class VariationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly contracts: ContractsService,
    private readonly documents: DocumentsService,
  ) {}

  async findAll(contractId: string, organizationId: string): Promise<VariationView[]> {
    await this.contracts.findContractOrThrow(contractId, organizationId);
    const variations = await this.prisma.variationOrder.findMany({
      where: { contractId, organizationId },
      include: VARIATION_INCLUDE,
      orderBy: { createdAt: 'desc' },
    });
    const attachments = await this.prisma.document.findMany({
      where: { organizationId, entityType: VARIATION_ATTACHMENT_TYPE, entityId: { in: variations.map((variation) => variation.id) } },
      select: ATTACHMENT_SELECT,
      orderBy: { createdAt: 'asc' },
    });
    return variations.map((variation) => toVariationView(
      variation,
      attachments.filter((attachment) => attachment.entityId === variation.id).map(toAttachmentView),
    ));
  }

  async findOne(contractId: string, variationId: string, organizationId: string): Promise<VariationView> {
    const variation = await this.findVariationOrThrow(contractId, variationId, organizationId);
    const attachments = await this.prisma.document.findMany({
      where: { organizationId, entityType: VARIATION_ATTACHMENT_TYPE, entityId: variation.id },
      select: ATTACHMENT_SELECT,
      orderBy: { createdAt: 'asc' },
    });
    return toVariationView(variation, attachments.map(toAttachmentView));
  }

  async create(contractId: string, organizationId: string, userId: string, dto: CreateVariationDto): Promise<VariationView> {
    const contract = await this.findActiveContract(contractId, organizationId);
    const count = await this.prisma.variationOrder.count({ where: { contractId } });
    if (count >= MAX_VARIATIONS_PER_CONTRACT) throw new BadRequestException('This contract has reached the limit on variations.');

    const fields = this.resolveFields(contract, dto);
    const variation = await withDocumentNumberRetry(async () => this.prisma.variationOrder.create({
      data: {
        ...fields,
        code: await this.nextCode(contractId),
        contractId,
        raisedById: userId,
        organizationId,
      },
    }));
    return this.findOne(contractId, variation.id, organizationId);
  }

  /** Only a variation that hasn't gone to the client yet can be edited. */
  async update(contractId: string, variationId: string, organizationId: string, dto: UpdateVariationDto): Promise<VariationView> {
    const contract = await this.findActiveContract(contractId, organizationId);
    const variation = await this.findVariationOrThrow(contractId, variationId, organizationId);
    if (variation.status !== 'RAISED') throw new ConflictException(`${variation.code} has been submitted, so it can no longer be edited.`);

    const current: VariationInput = {
      kind: variation.kind,
      contractItemId: variation.contractItemId,
      itemNo: variation.itemNo,
      rateCode: variation.rateCode,
      description: variation.description,
      unit: variation.unit,
      rateBasis: variation.rateBasis,
      quantity: variation.quantity.toNumber(),
      rate: variation.rate.toNumber(),
      reason: variation.reason,
    };
    const merged: VariationInput = {
      ...current,
      contractItemId: dto.contractItemId ?? current.contractItemId,
      itemNo: dto.itemNo ?? current.itemNo,
      rateCode: dto.rateCode === undefined ? current.rateCode : dto.rateCode,
      description: dto.description ?? current.description,
      unit: dto.unit ?? current.unit,
      rateBasis: dto.rateBasis ?? current.rateBasis,
      quantity: dto.quantity ?? current.quantity,
      rate: dto.rate ?? current.rate,
      reason: dto.reason ?? current.reason,
    };
    const fields = this.resolveFields(contract, merged);
    await this.prisma.variationOrder.updateMany({ where: { id: variation.id, status: 'RAISED' }, data: fields });
    return this.findOne(contractId, variationId, organizationId);
  }

  async addAttachment(
    contractId: string,
    variationId: string,
    organizationId: string,
    userId: string,
    file: Express.Multer.File | undefined,
  ): Promise<VariationView> {
    if (!file) throw new BadRequestException('Select a file to upload.');
    if (!VARIATION_ATTACHMENT_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException('Attach photos, PDF, Excel or Word files only.');
    }
    const contract = await this.findActiveContract(contractId, organizationId);
    const variation = await this.findVariationOrThrow(contractId, variationId, organizationId);
    const count = await this.prisma.document.count({ where: { organizationId, entityType: VARIATION_ATTACHMENT_TYPE, entityId: variation.id } });
    if (count >= MAX_VARIATION_ATTACHMENTS) throw new BadRequestException(`A variation can have up to ${MAX_VARIATION_ATTACHMENTS} attachments.`);

    await this.documents.upload(contract.projectId, organizationId, userId, file, { entity: { type: VARIATION_ATTACHMENT_TYPE, id: variation.id } });
    return this.findOne(contractId, variationId, organizationId);
  }

  /** Once the client has decided, the documents are the record of that decision and stay. */
  async removeAttachment(contractId: string, variationId: string, documentId: string, organizationId: string): Promise<VariationView> {
    await this.findActiveContract(contractId, organizationId);
    const variation = await this.findVariationOrThrow(contractId, variationId, organizationId);
    if (variation.status === 'APPROVED' || variation.status === 'REJECTED') {
      throw new ConflictException(`${variation.code} has been decided, so its documents are kept.`);
    }
    const attachment = await this.prisma.document.findFirst({
      where: { id: documentId, organizationId, entityType: VARIATION_ATTACHMENT_TYPE, entityId: variation.id },
      select: { id: true },
    });
    if (!attachment) throw new NotFoundException('Attachment not found.');
    await this.documents.remove(attachment.id, organizationId);
    return this.findOne(contractId, variationId, organizationId);
  }

  private async nextCode(contractId: string): Promise<string> {
    const existing = await this.prisma.variationOrder.findMany({ where: { contractId }, select: { code: true } });
    return nextDocumentNumber('VO', existing.map((variation) => variation.code));
  }

  async findVariationOrThrow(contractId: string, variationId: string, organizationId: string): Promise<LoadedVariation> {
    const variation = await this.prisma.variationOrder.findFirst({
      where: { id: variationId, contractId, organizationId },
      include: VARIATION_INCLUDE,
    });
    if (!variation) throw new NotFoundException('Variation not found.');
    return variation;
  }

  async findActiveContract(contractId: string, organizationId: string): Promise<LoadedContract> {
    const contract = await this.contracts.findContractOrThrow(contractId, organizationId);
    if (contract.status === 'CLOSED') throw new ConflictException('This contract is closed. Reopen it to work on variations.');
    return contract;
  }

  /** A quantity change copies the BOQ item it changes and is paid at that item's rate. */
  private resolveFields(contract: LoadedContract, input: VariationInput): VariationFields {
    const reason = input.reason?.trim() ?? '';
    if (!reason) throw new BadRequestException('Say why this variation is needed.');
    const quantity = input.quantity ?? 0;

    if (input.kind === 'QUANTITY_CHANGE') {
      const item = contract.items.find((candidate) => candidate.id === input.contractItemId);
      if (!item) throw new BadRequestException('Choose the BOQ item whose quantity changes.');
      if (quantity === 0) throw new BadRequestException('Enter the change in quantity, negative for an omission.');
      if (item.quantity.toNumber() + quantity < 0) {
        throw new BadRequestException(`Item ${item.itemNo} only has ${item.quantity.toNumber()} ${item.unit}, so it can't be reduced by that much.`);
      }
      return {
        kind: 'QUANTITY_CHANGE', contractItemId: item.id, itemNo: item.itemNo, rateCode: item.rateCode, description: item.description,
        unit: item.unit, rateBasis: null, quantity, rate: item.rate.toNumber(), reason,
      };
    }

    const itemNo = input.itemNo?.trim() ?? '';
    const description = input.description?.trim() ?? '';
    const unit = input.unit?.trim() ?? '';
    if (!itemNo || !description || !unit) throw new BadRequestException('A new item needs an item number, description and unit.');
    if (!input.rateBasis) throw new BadRequestException('Say how the rate was arrived at: DSR, market rate analysis or agreed.');
    if (input.rate === undefined || input.rate === null) throw new BadRequestException('Enter the proposed rate.');
    if (quantity <= 0) throw new BadRequestException('Enter the quantity of the new item.');
    this.assertItemNoFree(contract, itemNo);
    return {
      kind: 'NEW_ITEM', contractItemId: null, itemNo, rateCode: input.rateCode?.trim() || null, description, unit,
      rateBasis: input.rateBasis, quantity, rate: input.rate, reason,
    };
  }

  assertItemNoFree(contract: LoadedContract, itemNo: string): void {
    if (contract.items.some((item) => item.itemNo.toLowerCase() === itemNo.toLowerCase())) {
      throw new ConflictException(`Item number ${itemNo} is already in the BOQ. Use a new number for the extra item.`);
    }
  }
}

function toAttachmentView(document: VariationAttachmentView & { entityId: string }): VariationAttachmentView {
  return { id: document.id, name: document.name, type: document.type, mimeType: document.mimeType, size: document.size, createdAt: document.createdAt };
}
