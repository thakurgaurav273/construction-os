import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';
import { MAX_ESCALATION_PERIOD_MONTHS } from '../billing.constants';
import { CreateEscalationBillDto } from '../dto/escalation.dto';
import { EscalationCalculatorService, EscalationWorking } from './escalation-calculator.service';
import {
  ESCALATION_BILL_INCLUDE, EscalationBillDetailView, EscalationBillSummaryView, escalationBillCode, toEscalationDetail,
  toEscalationSummary,
} from './escalation-bill.mapper';
import { monthsBetween } from './escalation-math';
import { parseMonth } from './month';

const DRAFT_INCLUDE = { contract: { select: { code: true, projectId: true } } } satisfies Prisma.EscalationBillInclude;
type DraftBill = Prisma.EscalationBillGetPayload<{ include: typeof DRAFT_INCLUDE }>;

interface StoredWorking {
  clauseName: string;
  baseMonth: Date;
  grossWorkDone: number;
  excludedAmount: number;
  workDoneValue: number;
  totalAmount: number;
  lines: { create: Prisma.EscalationBillLineUncheckedCreateWithoutBillInput[] };
  sources: { create: Prisma.EscalationBillSourceUncheckedCreateWithoutBillInput[] };
}

/** The stored working: totals, the component lines and the RA bills it counted. */
const workingData = (working: EscalationWorking): StoredWorking => ({
  clauseName: working.clauseName,
  baseMonth: working.baseMonth,
  grossWorkDone: working.grossWorkDone,
  excludedAmount: working.excludedAmount,
  workDoneValue: working.workDoneValue,
  totalAmount: working.totalAmount,
  lines: { create: working.lines.map((line) => ({ ...line, monthlyIndices: line.monthlyIndices.map(({ month, value }) => ({ month, value })) })) },
  sources: { create: working.sources },
});

const periodLabel = (from: Date, to: Date): string => {
  const format = (month: Date): string => month.toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
  return from.getTime() === to.getTime() ? format(from) : `${format(from)} – ${format(to)}`;
};

/**
 * DRAFT → FINAL. A draft is recalculated on request (after indices are corrected or more RA bills certified) and
 * once more when it is finalised; a final bill is a fixed record, so later index edits never change it.
 */
@Injectable()
export class EscalationBillsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly calculator: EscalationCalculatorService,
  ) {}

  async findAll(contractId: string, organizationId: string): Promise<EscalationBillSummaryView[]> {
    await this.assertContract(contractId, organizationId);
    const bills = await this.prisma.escalationBill.findMany({ where: { contractId, organizationId }, orderBy: { sequence: 'asc' } });
    return bills.map(toEscalationSummary);
  }

  async findOne(id: string, organizationId: string): Promise<EscalationBillDetailView> {
    const bill = await this.prisma.escalationBill.findFirst({ where: { id, organizationId }, include: ESCALATION_BILL_INCLUDE });
    if (!bill) throw new NotFoundException('Escalation bill not found.');
    return toEscalationDetail(bill);
  }

  async create(contractId: string, organizationId: string, userId: string, dto: CreateEscalationBillDto): Promise<EscalationBillDetailView> {
    await this.assertContract(contractId, organizationId);
    const periodFrom = parseMonth(dto.periodFrom);
    const periodTo = parseMonth(dto.periodTo);
    if (periodTo < periodFrom) throw new BadRequestException('The period ends before it starts.');
    if (monthsBetween(periodFrom, periodTo).length > MAX_ESCALATION_PERIOD_MONTHS) {
      throw new BadRequestException(`An escalation bill covers up to ${MAX_ESCALATION_PERIOD_MONTHS} months.`);
    }

    const id = await this.prisma.$transaction(async (tx) => {
      const overlapping = await tx.escalationBill.findFirst({
        where: { contractId, periodFrom: { lte: periodTo }, periodTo: { gte: periodFrom } },
        select: { sequence: true, periodFrom: true, periodTo: true },
      });
      if (overlapping) {
        throw new ConflictException(`${escalationBillCode(overlapping.sequence)} already covers ${periodLabel(overlapping.periodFrom, overlapping.periodTo)}.`);
      }
      const working = await this.calculator.calculate(tx, contractId, periodFrom, periodTo);
      const last = await tx.escalationBill.findFirst({ where: { contractId }, orderBy: { sequence: 'desc' }, select: { sequence: true } });
      const bill = await tx.escalationBill.create({
        data: { contractId, organizationId, sequence: (last?.sequence ?? 0) + 1, periodFrom, periodTo, preparedById: userId, ...workingData(working) },
        select: { id: true },
      });
      return bill.id;
    });
    return this.findOne(id, organizationId);
  }

  async recalculate(id: string, organizationId: string): Promise<EscalationBillDetailView> {
    await this.prisma.$transaction((tx) => this.refresh(tx, id, organizationId));
    return this.findOne(id, organizationId);
  }

  /** Recalculates with the latest indices, then fixes the result. */
  async finalise(id: string, organizationId: string, userId: string): Promise<EscalationBillDetailView> {
    await this.prisma.$transaction(async (tx) => {
      const bill = await this.refresh(tx, id, organizationId);
      await tx.escalationBill.update({ where: { id }, data: { status: 'FINAL', finalisedById: userId, finalisedAt: new Date() } });
      await tx.activity.create({
        data: {
          type: 'approval',
          title: `${escalationBillCode(bill.sequence)} finalised`,
          description: `Price escalation for ${periodLabel(bill.periodFrom, bill.periodTo)} on ${bill.contract.code}`,
          entityType: 'contract',
          entityId: bill.contractId,
          metadata: { contractCode: bill.contract.code },
          actorId: userId,
          projectId: bill.contract.projectId,
          organizationId,
        },
      });
    });
    return this.findOne(id, organizationId);
  }

  async remove(id: string, organizationId: string): Promise<void> {
    const bill = await this.findDraftOrThrow(this.prisma, id, organizationId);
    await this.prisma.escalationBill.delete({ where: { id: bill.id } });
  }

  private async refresh(tx: Prisma.TransactionClient, id: string, organizationId: string): Promise<DraftBill> {
    const bill = await this.findDraftOrThrow(tx, id, organizationId);
    await tx.escalationBillSource.deleteMany({ where: { billId: id } });
    await tx.escalationBillLine.deleteMany({ where: { billId: id } });
    const working = await this.calculator.calculate(tx, bill.contractId, bill.periodFrom, bill.periodTo, id);
    await tx.escalationBill.update({ where: { id }, data: workingData(working) });
    return bill;
  }

  private async findDraftOrThrow(client: Prisma.TransactionClient, id: string, organizationId: string): Promise<DraftBill> {
    const bill = await client.escalationBill.findFirst({ where: { id, organizationId }, include: DRAFT_INCLUDE });
    if (!bill) throw new NotFoundException('Escalation bill not found.');
    if (bill.status !== 'DRAFT') throw new ConflictException(`${escalationBillCode(bill.sequence)} is final and can't be changed.`);
    return bill;
  }

  private async assertContract(contractId: string, organizationId: string): Promise<void> {
    const contract = await this.prisma.contract.findFirst({ where: { id: contractId, organizationId }, select: { id: true } });
    if (!contract) throw new NotFoundException('Contract not found.');
  }
}
