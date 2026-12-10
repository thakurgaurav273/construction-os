import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, PriceIndexSource } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { SaveEscalationRuleDto } from '../dto/escalation.dto';
import { monthKey } from './escalation-math';
import { parseMonth } from './month';

export interface EscalationComponentView {
  id: string;
  name: string;
  sharePercent: number;
  seriesId: string;
  seriesName: string;
  seriesSource: PriceIndexSource;
}

export interface EscalationRuleView {
  id: string;
  clauseName: string;
  baseMonth: string;
  notes: string;
  components: EscalationComponentView[];
  /** Sum of the component shares; the rest of the work value is fixed and never escalates. */
  escalableShare: number;
}

export const RULE_INCLUDE = {
  components: { orderBy: { sortOrder: 'asc' }, include: { series: { select: { id: true, name: true, source: true } } } },
} satisfies Prisma.EscalationRuleInclude;

type LoadedRule = Prisma.EscalationRuleGetPayload<{ include: typeof RULE_INCLUDE }>;

function toRuleView(rule: LoadedRule): EscalationRuleView {
  const components = rule.components.map((component) => ({
    id: component.id,
    name: component.name,
    sharePercent: component.sharePercent.toNumber(),
    seriesId: component.series.id,
    seriesName: component.series.name,
    seriesSource: component.series.source,
  }));
  return {
    id: rule.id,
    clauseName: rule.clauseName,
    baseMonth: monthKey(rule.baseMonth),
    notes: rule.notes,
    components,
    escalableShare: Math.round(components.reduce((sum, component) => sum + component.sharePercent, 0) * 100) / 100,
  };
}

/** A contract's price variation clause. Saving replaces the whole rule; bills already made keep their own copy. */
@Injectable()
export class EscalationRulesService {
  constructor(private readonly prisma: PrismaService) {}

  async find(contractId: string, organizationId: string): Promise<EscalationRuleView | null> {
    await this.assertContract(contractId, organizationId);
    const rule = await this.prisma.escalationRule.findUnique({ where: { contractId }, include: RULE_INCLUDE });
    return rule ? toRuleView(rule) : null;
  }

  async save(contractId: string, organizationId: string, dto: SaveEscalationRuleDto): Promise<EscalationRuleView> {
    await this.assertContract(contractId, organizationId);
    const names = dto.components.map((component) => component.name.toLowerCase());
    if (new Set(names).size !== names.length) throw new BadRequestException('Give each component a different name.');
    const totalShare = dto.components.reduce((sum, component) => sum + component.sharePercent, 0);
    if (totalShare > 100.0001) throw new BadRequestException(`The component shares add up to ${Math.round(totalShare * 100) / 100}%. They can't exceed 100%.`);
    const seriesIds = [...new Set(dto.components.map((component) => component.seriesId))];
    const owned = await this.prisma.priceIndexSeries.count({ where: { organizationId, id: { in: seriesIds } } });
    if (owned !== seriesIds.length) throw new NotFoundException('Index series not found.');

    const data = { clauseName: dto.clauseName, baseMonth: parseMonth(dto.baseMonth), notes: dto.notes ?? '' };
    const components = dto.components.map((component, index) => ({
      name: component.name, sharePercent: component.sharePercent, seriesId: component.seriesId, sortOrder: index,
    }));
    const rule = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.escalationRule.findUnique({ where: { contractId }, select: { id: true } });
      if (existing) await tx.escalationComponent.deleteMany({ where: { ruleId: existing.id } });
      return tx.escalationRule.upsert({
        where: { contractId },
        create: { ...data, contractId, organizationId, components: { create: components } },
        update: { ...data, components: { create: components } },
        include: RULE_INCLUDE,
      });
    });
    return toRuleView(rule);
  }

  /** Draft bills are worked out from the rule, so it stays until they are finalised or deleted. */
  async remove(contractId: string, organizationId: string): Promise<void> {
    await this.assertContract(contractId, organizationId);
    const drafts = await this.prisma.escalationBill.count({ where: { contractId, status: 'DRAFT' } });
    if (drafts > 0) throw new ConflictException('Finalise or delete the draft escalation bills before removing the clause.');
    await this.prisma.escalationRule.deleteMany({ where: { contractId } });
  }

  private async assertContract(contractId: string, organizationId: string): Promise<void> {
    const contract = await this.prisma.contract.findFirst({ where: { id: contractId, organizationId }, select: { id: true } });
    if (!contract) throw new NotFoundException('Contract not found.');
  }
}
