import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PriceIndexSource } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { MAX_INDEX_SERIES } from '../billing.constants';
import { CreatePriceIndexSeriesDto, PriceIndexEntryDto, UpdatePriceIndexSeriesDto } from '../dto/escalation.dto';
import { monthKey } from './escalation-math';
import { parseMonth } from './month';

export interface PriceIndexValueView {
  month: string;
  value: number;
}

export interface PriceIndexSeriesView {
  id: string;
  name: string;
  source: PriceIndexSource;
  notes: string;
  /** Escalation rules whose components use this series; it can't be deleted while any do. */
  usedByContracts: number;
  values: PriceIndexValueView[];
}

const SERIES_INCLUDE = {
  values: { orderBy: { month: 'asc' } },
  components: { select: { ruleId: true } },
} satisfies Prisma.PriceIndexSeriesInclude;

type LoadedSeries = Prisma.PriceIndexSeriesGetPayload<{ include: typeof SERIES_INCLUDE }>;

function toSeriesView(series: LoadedSeries): PriceIndexSeriesView {
  return {
    id: series.id,
    name: series.name,
    source: series.source,
    notes: series.notes,
    usedByContracts: new Set(series.components.map((component) => component.ruleId)).size,
    values: series.values.map((entry) => ({ month: monthKey(entry.month), value: entry.value.toNumber() })),
  };
}

/** The organization's monthly index table (WPI, CPI-IW, RBI and state series) that escalation clauses read from. */
@Injectable()
export class PriceIndicesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string): Promise<PriceIndexSeriesView[]> {
    const series = await this.prisma.priceIndexSeries.findMany({ where: { organizationId }, include: SERIES_INCLUDE, orderBy: { name: 'asc' } });
    return series.map(toSeriesView);
  }

  async create(organizationId: string, dto: CreatePriceIndexSeriesDto): Promise<PriceIndexSeriesView> {
    const count = await this.prisma.priceIndexSeries.count({ where: { organizationId } });
    if (count >= MAX_INDEX_SERIES) throw new BadRequestException(`An organization can track up to ${MAX_INDEX_SERIES} index series.`);
    await this.assertNameFree(organizationId, dto.name);
    const series = await this.prisma.priceIndexSeries.create({
      data: { organizationId, name: dto.name, source: dto.source, notes: dto.notes ?? '' },
      include: SERIES_INCLUDE,
    });
    return toSeriesView(series);
  }

  async update(id: string, organizationId: string, dto: UpdatePriceIndexSeriesDto): Promise<PriceIndexSeriesView> {
    const existing = await this.findSeriesOrThrow(id, organizationId);
    if (dto.name && dto.name.toLowerCase() !== existing.name.toLowerCase()) await this.assertNameFree(organizationId, dto.name);
    const series = await this.prisma.priceIndexSeries.update({
      where: { id },
      data: { name: dto.name, source: dto.source, notes: dto.notes },
      include: SERIES_INCLUDE,
    });
    return toSeriesView(series);
  }

  async remove(id: string, organizationId: string): Promise<void> {
    const series = await this.prisma.priceIndexSeries.findFirst({ where: { id, organizationId }, include: SERIES_INCLUDE });
    if (!series) throw new NotFoundException('Index series not found.');
    if (series.components.length > 0) {
      throw new ConflictException(`${series.name} is used in an escalation rule. Take it out of the rule first.`);
    }
    await this.prisma.priceIndexSeries.delete({ where: { id } });
  }

  /** Sets or clears monthly values in one go. Values already used in a final escalation bill stay printed there. */
  async saveValues(organizationId: string, entries: PriceIndexEntryDto[]): Promise<PriceIndexSeriesView[]> {
    const seriesIds = [...new Set(entries.map((entry) => entry.seriesId))];
    const owned = await this.prisma.priceIndexSeries.count({ where: { organizationId, id: { in: seriesIds } } });
    if (owned !== seriesIds.length) throw new NotFoundException('Index series not found.');

    await this.prisma.$transaction(entries.map((entry) => {
      const month = parseMonth(entry.month);
      const key = { seriesId_month: { seriesId: entry.seriesId, month } };
      if (entry.value === null) return this.prisma.priceIndexValue.deleteMany({ where: { seriesId: entry.seriesId, month } });
      return this.prisma.priceIndexValue.upsert({ where: key, create: { seriesId: entry.seriesId, month, value: entry.value }, update: { value: entry.value } });
    }));
    return this.findAll(organizationId);
  }

  private async findSeriesOrThrow(id: string, organizationId: string): Promise<{ id: string; name: string }> {
    const series = await this.prisma.priceIndexSeries.findFirst({ where: { id, organizationId }, select: { id: true, name: true } });
    if (!series) throw new NotFoundException('Index series not found.');
    return series;
  }

  private async assertNameFree(organizationId: string, name: string): Promise<void> {
    const clash = await this.prisma.priceIndexSeries.findFirst({ where: { organizationId, name: { equals: name, mode: 'insensitive' } } });
    if (clash) throw new ConflictException(`There is already a series called ${clash.name}.`);
  }
}
