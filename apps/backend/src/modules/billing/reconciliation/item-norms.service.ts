import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { sameUnit } from '../../inventory/units';
import { SaveItemNormsDto } from '../dto/reconciliation.dto';

/** Points a contract's BOQ items at consumption norms. A norm only fits work measured in its unit. */
@Injectable()
export class ItemNormsService {
  constructor(private readonly prisma: PrismaService) {}

  async save(contractId: string, organizationId: string, dto: SaveItemNormsDto): Promise<{ updated: number }> {
    const contract = await this.prisma.contract.findFirst({
      where: { id: contractId, organizationId },
      select: { items: { select: { id: true, itemNo: true, unit: true } } },
    });
    if (!contract) throw new NotFoundException('Contract not found.');
    const items = new Map(contract.items.map((item) => [item.id, item]));
    const normIds = [...new Set(dto.items.flatMap((entry) => (entry.normId ? [entry.normId] : [])))];
    const norms = new Map((await this.prisma.consumptionNorm.findMany({
      where: { id: { in: normIds }, organizationId },
      select: { id: true, name: true, workUnit: true },
    })).map((norm) => [norm.id, norm]));

    for (const entry of dto.items) {
      const item = items.get(entry.contractItemId);
      if (!item) throw new NotFoundException('A BOQ item was not found on this contract.');
      if (!entry.normId) continue;
      const norm = norms.get(entry.normId);
      if (!norm) throw new NotFoundException('A norm was not found.');
      if (!sameUnit(item.unit, norm.workUnit)) {
        throw new BadRequestException(`Item ${item.itemNo} is measured in ${item.unit}, but ${norm.name} is per ${norm.workUnit}.`);
      }
    }

    await this.prisma.$transaction(dto.items.map((entry) =>
      this.prisma.contractItem.update({ where: { id: entry.contractItemId }, data: { normId: entry.normId } })));
    return { updated: dto.items.length };
  }
}
