import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { normalizeOptionalText } from '../../../common/utils/normalize-text';
import { MAX_CONSUMPTION_NORMS } from '../billing.constants';
import { SaveConsumptionNormDto } from '../dto/reconciliation.dto';

export interface NormComponentView {
  materialId: string;
  materialName: string;
  materialUnit: string;
  quantityPerUnit: number;
  wastagePercent: number;
}

export interface ConsumptionNormView {
  id: string;
  name: string;
  workUnit: string;
  notes: string | null;
  components: NormComponentView[];
  /** BOQ items using the norm; it can't be deleted while any do. */
  usedByItems: number;
}

const NORM_INCLUDE = {
  components: { orderBy: { sortOrder: 'asc' }, include: { material: { select: { name: true, unit: true } } } },
  _count: { select: { contractItems: true } },
} satisfies Prisma.ConsumptionNormInclude;

type LoadedNorm = Prisma.ConsumptionNormGetPayload<{ include: typeof NORM_INCLUDE }>;

function toNormView(norm: LoadedNorm): ConsumptionNormView {
  return {
    id: norm.id,
    name: norm.name,
    workUnit: norm.workUnit,
    notes: norm.notes,
    components: norm.components.map((component) => ({
      materialId: component.materialId,
      materialName: component.material.name,
      materialUnit: component.material.unit,
      quantityPerUnit: component.quantityPerUnit.toNumber(),
      wastagePercent: component.wastagePercent.toNumber(),
    })),
    usedByItems: norm._count.contractItems,
  };
}

/**
 * The organization's consumption norms: how much of each material a unit of work takes, with the permissible
 * wastage. BOQ items point at a norm, so correcting one corrects every contract's reconciliation that uses it.
 */
@Injectable()
export class ConsumptionNormsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string): Promise<ConsumptionNormView[]> {
    const norms = await this.prisma.consumptionNorm.findMany({ where: { organizationId }, include: NORM_INCLUDE, orderBy: { name: 'asc' } });
    return norms.map(toNormView);
  }

  async create(organizationId: string, dto: SaveConsumptionNormDto): Promise<ConsumptionNormView> {
    const count = await this.prisma.consumptionNorm.count({ where: { organizationId } });
    if (count >= MAX_CONSUMPTION_NORMS) throw new BadRequestException(`An organization can keep up to ${MAX_CONSUMPTION_NORMS} norms.`);
    await this.assertNameFree(organizationId, dto.name);
    await this.assertComponents(organizationId, dto);
    const norm = await this.prisma.consumptionNorm.create({
      data: {
        name: dto.name,
        workUnit: dto.workUnit,
        notes: normalizeOptionalText(dto.notes) ?? null,
        organizationId,
        components: { create: this.componentRows(dto) },
      },
      include: NORM_INCLUDE,
    });
    return toNormView(norm);
  }

  async update(id: string, organizationId: string, dto: SaveConsumptionNormDto): Promise<ConsumptionNormView> {
    await this.findOrThrow(id, organizationId);
    await this.assertNameFree(organizationId, dto.name, id);
    await this.assertComponents(organizationId, dto);
    const norm = await this.prisma.$transaction(async (tx) => {
      await tx.consumptionNormComponent.deleteMany({ where: { normId: id } });
      return tx.consumptionNorm.update({
        where: { id },
        data: {
          name: dto.name,
          workUnit: dto.workUnit,
          notes: normalizeOptionalText(dto.notes) ?? null,
          components: { create: this.componentRows(dto) },
        },
        include: NORM_INCLUDE,
      });
    });
    return toNormView(norm);
  }

  async remove(id: string, organizationId: string): Promise<void> {
    const norm = await this.findOrThrow(id, organizationId);
    if (norm._count.contractItems > 0) {
      throw new ConflictException(`${norm.name} is used by ${norm._count.contractItems} BOQ ${norm._count.contractItems === 1 ? 'item' : 'items'}. Take it off them first.`);
    }
    await this.prisma.consumptionNorm.delete({ where: { id } });
  }

  private async findOrThrow(id: string, organizationId: string): Promise<LoadedNorm> {
    const norm = await this.prisma.consumptionNorm.findFirst({ where: { id, organizationId }, include: NORM_INCLUDE });
    if (!norm) throw new NotFoundException('Norm not found.');
    return norm;
  }

  private async assertNameFree(organizationId: string, name: string, exceptId?: string): Promise<void> {
    const clash = await this.prisma.consumptionNorm.findFirst({
      where: { organizationId, name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });
    if (clash) throw new ConflictException(`A norm called ${name} already exists.`);
  }

  private async assertComponents(organizationId: string, dto: SaveConsumptionNormDto): Promise<void> {
    const ids = dto.components.map((component) => component.materialId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Each material can appear once in a norm.');
    const found = await this.prisma.material.count({ where: { id: { in: ids }, organizationId, deletedAt: null } });
    if (found !== ids.length) throw new NotFoundException('A material in the norm was not found.');
  }

  private componentRows(dto: SaveConsumptionNormDto): Prisma.ConsumptionNormComponentCreateWithoutNormInput[] {
    return dto.components.map((component, index) => ({
      material: { connect: { id: component.materialId } },
      quantityPerUnit: component.quantityPerUnit,
      wastagePercent: component.wastagePercent,
      sortOrder: index,
    }));
  }
}
