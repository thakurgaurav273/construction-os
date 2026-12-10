import { Injectable } from '@nestjs/common';
import { Row, Workbook, Worksheet } from 'exceljs';
import { PrismaService } from '../../../database/prisma.service';
import { DIRECTION_PARTY } from '../billing.constants';
import { BillExportView } from '../import/ra-bill-export.service';
import { EscalationBillDetailView } from './escalation-bill.mapper';
import { EscalationBillsService } from './escalation-bills.service';

const monthLabel = (month: string): string =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const day = (date: Date): string => date.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });

const MONEY = '#,##0.00';
const INDEX = '0.0000';

const bold = (sheet: Worksheet, values: (string | number | null)[]): Row => {
  const row = sheet.addRow(values);
  row.font = { bold: true };
  return row;
};

const format = (row: Row, formats: Record<number, string>): void => {
  Object.entries(formats).forEach(([column, numFmt]) => { row.getCell(Number(column)).numFmt = numFmt; });
};

const WORK_FORMATS = { 3: MONEY, 4: MONEY, 5: MONEY };
const LINE_FORMATS = { 3: '0.00', 4: INDEX, 6: INDEX, 7: INDEX, 8: MONEY };

/** The escalation bill as one sheet: the work value W, then each component's working, as it would be checked by hand. */
@Injectable()
export class EscalationExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bills: EscalationBillsService,
  ) {}

  async export(id: string, organizationId: string): Promise<BillExportView> {
    const [bill, organization] = await Promise.all([
      this.bills.findOne(id, organizationId),
      this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { name: true } }),
    ]);
    const workbook = new Workbook();
    workbook.creator = 'SitePilot';
    this.writeBill(workbook.addWorksheet('Escalation'), bill, organization.name);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const safeCode = `${bill.contract.code}-${bill.code}`.replace(/[^A-Za-z0-9-]+/g, '-');
    return { fileName: `${safeCode}.xlsx`, contentBase64: buffer.toString('base64') };
  }

  private writeBill(sheet: Worksheet, bill: EscalationBillDetailView, organizationName: string): void {
    sheet.addRow([`${organizationName} · Price escalation bill ${bill.code} (${bill.clauseName})`]).font = { bold: true, size: 13 };
    sheet.addRow([`${DIRECTION_PARTY[bill.contract.direction]}: ${bill.partyName ?? '-'}`]);
    sheet.addRow([`${bill.contract.code}${bill.contract.reference ? ` · WO/PO ${bill.contract.reference}` : ''} · ${bill.contract.title}`]);
    sheet.addRow([`Period ${monthLabel(bill.periodFrom)} to ${monthLabel(bill.periodTo)} · Base month ${monthLabel(bill.baseMonth)} · ${bill.status === 'FINAL' ? 'Final' : 'Draft'}`]);
    sheet.addRow([]);

    bold(sheet, ['Work done in the period (W)']);
    bold(sheet, ['RA bill', 'Period', 'Gross amount', 'Less: extra items at market rates', 'Counted']);
    bill.sources.forEach((source) => format(sheet.addRow([
      source.code, `${day(source.periodFrom)} to ${day(source.periodTo)}`, source.grossAmount, source.excludedAmount,
      source.grossAmount - source.excludedAmount,
    ]), WORK_FORMATS));
    format(bold(sheet, ['Total', '', bill.grossWorkDone, bill.excludedAmount, bill.workDoneValue]), WORK_FORMATS);
    sheet.addRow([]);

    bold(sheet, ['Escalation: V = W × X% × (Iₜ − I₀) ÷ I₀']);
    bold(sheet, ['Component', 'Index', 'Share X %', `Base index I₀ (${monthLabel(bill.baseMonth)})`, 'Monthly indices', 'Average Iₜ', 'Change %', 'Amount V']);
    bill.lines.forEach((line) => format(sheet.addRow([
      line.name, line.seriesName, line.sharePercent, line.baseIndex,
      line.monthlyIndices.map((entry) => `${monthLabel(entry.month)}: ${entry.value}`).join(', '),
      line.currentIndex, line.changePercent, line.amount,
    ]), LINE_FORMATS));
    format(bold(sheet, ['Total escalation', '', '', '', '', '', '', bill.totalAmount]), { 8: MONEY });
    sheet.addRow([]);
    sheet.addRow([`Prepared by: ${bill.preparedBy ?? ''}`, '', '', '', `Finalised by: ${bill.finalisedBy ?? ''}`]);

    sheet.getColumn(1).width = 24;
    sheet.getColumn(2).width = 26;
    sheet.getColumn(5).width = 48;
    [3, 4, 8].forEach((column) => { sheet.getColumn(column).width = 18; });
  }
}
