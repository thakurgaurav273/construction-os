import { Injectable } from '@nestjs/common';
import { Row, Workbook, Worksheet } from 'exceljs';
import { PrismaService } from '../../../database/prisma.service';
import { DIRECTION_PARTY } from '../billing.constants';
import { BillExportView } from '../import/ra-bill-export.service';
import { MaterialReconciliationService } from './material-reconciliation.service';
import type { ReconciliationView } from './reconciliation-view';

const QUANTITY = '#,##0.000';
const MONEY = '#,##0.00';
const STATUS_LABELS = { WITHIN: 'Within allowance', EXCESS: 'Excess', SHORT: 'Below theoretical', NONE: '-' } as const;

const bold = (sheet: Worksheet, values: (string | number | null)[]): Row => {
  const row = sheet.addRow(values);
  row.font = { bold: true };
  return row;
};

const format = (row: Row, formats: Record<number, string>): void => {
  Object.entries(formats).forEach(([column, numFmt]) => { row.getCell(Number(column)).numFmt = numFmt; });
};

const asOfLabel = (asOf: string | null): string => (asOf
  ? `As at ${new Date(`${asOf}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })}`
  : 'To date');

/** The reconciliation statement as auditors check it: summary by material, the item-wise working, client-supplied account. */
@Injectable()
export class ReconciliationExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reconciliation: MaterialReconciliationService,
  ) {}

  async export(contractId: string, organizationId: string, asOf?: string): Promise<BillExportView> {
    const [statement, organization] = await Promise.all([
      this.reconciliation.statement(contractId, organizationId, asOf),
      this.prisma.organization.findUniqueOrThrow({ where: { id: organizationId }, select: { name: true } }),
    ]);
    const workbook = new Workbook();
    workbook.creator = 'SitePilot';
    this.writeSummary(workbook.addWorksheet('Reconciliation'), statement, organization.name);
    this.writeWorking(workbook.addWorksheet('Theoretical by item'), statement);
    if (statement.materials.some((material) => material.clientSupply)) this.writeClientSupply(workbook.addWorksheet('Client supplied'), statement);
    const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
    const safeCode = `${statement.contract.code}-material-reconciliation${statement.asOf ? `-${statement.asOf}` : ''}`.replace(/[^A-Za-z0-9-]+/g, '-');
    return { fileName: `${safeCode}.xlsx`, contentBase64: buffer.toString('base64') };
  }

  private header(sheet: Worksheet, statement: ReconciliationView, title: string): void {
    sheet.addRow([title]).font = { bold: true, size: 13 };
    sheet.addRow([`${DIRECTION_PARTY[statement.contract.direction]}: ${statement.partyName ?? '-'}`]);
    sheet.addRow([`${statement.contract.code}${statement.contract.reference ? ` · WO/PO ${statement.contract.reference}` : ''} · ${statement.contract.title} · ${statement.project.name}`]);
    sheet.addRow([`${asOfLabel(statement.asOf)} · Actual consumption: ${statement.issueScope === 'PROJECT' ? 'all issues to the project, less returns' : 'issues to this subcontractor, less returns'}`]);
    sheet.addRow([]);
  }

  private writeSummary(sheet: Worksheet, statement: ReconciliationView, organizationName: string): void {
    this.header(sheet, statement, `${organizationName} · Material reconciliation`);
    bold(sheet, ['Material', 'Unit', 'Theoretical', 'Allowed (with wastage)', 'Issued', 'Returned', 'Actual', 'Variance', 'Variance %', 'Excess over allowed', 'Status']);
    statement.materials.forEach((material) => format(sheet.addRow([
      material.name, material.unit, material.theoretical, material.allowance, material.issued, material.returned, material.actual,
      material.variance, material.variancePercent, material.excess, STATUS_LABELS[material.status],
    ]), { 3: QUANTITY, 4: QUANTITY, 5: QUANTITY, 6: QUANTITY, 7: QUANTITY, 8: QUANTITY, 9: '0.00', 10: QUANTITY }));
    if (statement.totals.certifiedItemsWithoutNorms > 0) {
      sheet.addRow([]);
      sheet.addRow([`${statement.totals.certifiedItemsWithoutNorms} certified BOQ items have no norm and are not counted.`]).font = { italic: true };
    }
    sheet.addRow([]);
    sheet.addRow([]);
    ['Prepared by', 'Checked by', 'Accepted by'].forEach((role, index) => { sheet.getCell(sheet.rowCount, 1 + index * 4).value = role; });
    sheet.columns.forEach((column, index) => { column.width = index === 0 ? 30 : 15; });
  }

  private writeWorking(sheet: Worksheet, statement: ReconciliationView): void {
    this.header(sheet, statement, 'Theoretical consumption by BOQ item');
    for (const material of statement.materials) {
      if (material.breakdown.length === 0) continue;
      bold(sheet, [`${material.name} (${material.unit})`]);
      bold(sheet, ['Item', 'Description', 'Certified qty', 'Unit', `${material.unit} per unit`, 'Wastage %', 'Theoretical', 'Allowed']);
      material.breakdown.forEach((row) => format(sheet.addRow([
        row.itemNo, row.description, row.certifiedQuantity, row.itemUnit, row.quantityPerUnit, row.wastagePercent, row.theoretical, row.allowance,
      ]), { 3: QUANTITY, 5: '0.0000', 6: '0.00', 7: QUANTITY, 8: QUANTITY }));
      format(bold(sheet, ['Total', '', null, '', null, null, material.theoretical, material.allowance]), { 7: QUANTITY, 8: QUANTITY });
      sheet.addRow([]);
    }
    sheet.columns.forEach((column, index) => { column.width = index === 1 ? 50 : 14; });
  }

  private writeClientSupply(sheet: Worksheet, statement: ReconciliationView): void {
    this.header(sheet, statement, 'Client-supplied material account');
    bold(sheet, ['Material', 'Unit', 'Received', 'Returned to client', 'Consumed (actual)', 'In our stores', 'Allowed consumption', 'Excess', 'Issue rate', 'Penal rate', 'Penal recovery']);
    for (const material of statement.materials) {
      const supply = material.clientSupply;
      if (!supply) continue;
      format(sheet.addRow([
        material.name, material.unit, supply.received, supply.returnedToClient, material.actual, supply.inStores, material.allowance,
        material.excess, supply.issueRate, supply.penalRate, supply.penalRecovery,
      ]), { 3: QUANTITY, 4: QUANTITY, 5: QUANTITY, 6: QUANTITY, 7: QUANTITY, 8: QUANTITY, 9: MONEY, 10: MONEY, 11: MONEY });
    }
    format(bold(sheet, ['Total penal recovery', '', null, null, null, null, null, null, null, null, statement.totals.penalRecovery]), { 11: MONEY });
    sheet.columns.forEach((column, index) => { column.width = index === 0 ? 30 : 15; });
  }
}
