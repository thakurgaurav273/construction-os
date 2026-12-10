import { BadRequestException, Injectable } from '@nestjs/common';
import { CellValue, Workbook } from 'exceljs';
import { PrismaService } from '../../../database/prisma.service';
import { MAX_INDEX_VALUES_PER_SAVE } from '../billing.constants';
import { PriceIndexEntryDto } from '../dto/escalation.dto';
import { monthKey } from './escalation-math';
import { readSheetMonth } from './month';
import { PriceIndexSeriesView, PriceIndicesService } from './price-indices.service';

export interface PriceIndexImportView {
  months: number;
  values: number;
  series: PriceIndexSeriesView[];
}

/** exceljs hands back formulas, hyperlinks and rich text as objects; the sheet's visible value is what counts. */
function plainValue(cell: CellValue): unknown {
  if (cell && typeof cell === 'object' && !(cell instanceof Date)) {
    if ('result' in cell) return cell.result;
    if ('richText' in cell) return cell.richText.map((part) => part.text).join('');
    if ('text' in cell) return cell.text;
  }
  return cell;
}

const readNumber = (cell: unknown): number | null => {
  const value = typeof cell === 'string' ? Number(cell.replace(/,/g, '').trim()) : cell;
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value * 10_000) / 10_000 : null;
};

/**
 * Reads the layout contractors already keep: a "Month" column, then one column per index series, named as the
 * series are named in SitePilot. Blank cells are left alone, so a sheet can carry just the new months.
 */
@Injectable()
export class PriceIndexImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly indices: PriceIndicesService,
  ) {}

  async importSheet(organizationId: string, buffer: Buffer): Promise<PriceIndexImportView> {
    const workbook = new Workbook();
    try {
      // exceljs types its input as a plain ArrayBuffer; copying into a fresh Uint8Array gives exactly that.
      await workbook.xlsx.load(new Uint8Array(buffer).buffer);
    } catch {
      throw new BadRequestException('Upload an Excel workbook (.xlsx).');
    }
    const sheet = workbook.worksheets[0];
    if (!sheet) throw new BadRequestException('The workbook has no sheets.');

    const rows: unknown[][] = [];
    sheet.eachRow((row) => {
      const cells = Array.isArray(row.values) ? row.values.slice(1) : [];
      rows.push(cells.map((cell) => plainValue(cell as CellValue)));
    });
    const headerIndex = rows.findIndex((cells) => String(cells[0] ?? '').trim().toLowerCase() === 'month');
    if (headerIndex < 0) throw new BadRequestException('Put "Month" in the first column of the header row, then one column per index series.');

    const series = await this.prisma.priceIndexSeries.findMany({ where: { organizationId }, select: { id: true, name: true } });
    const byName = new Map(series.map((entry) => [entry.name.toLowerCase(), entry.id]));
    const headers = rows[headerIndex].slice(1).map((cell) => String(cell ?? '').trim());
    const unknown = headers.filter((name) => name && !byName.has(name.toLowerCase()));
    if (unknown.length > 0) throw new BadRequestException(`Add these series in SitePilot first, or rename the columns: ${unknown.join(', ')}.`);

    const entries: PriceIndexEntryDto[] = [];
    const months = new Set<string>();
    for (const cells of rows.slice(headerIndex + 1)) {
      if (cells.every((cell) => cell === null || cell === undefined || cell === '')) continue;
      const month = readSheetMonth(cells[0]);
      if (!month) throw new BadRequestException(`"${String(cells[0])}" in the Month column is not a month. Use dates or text like Apr 2026.`);
      headers.forEach((name, index) => {
        const value = readNumber(cells[index + 1]);
        const seriesId = name ? byName.get(name.toLowerCase()) : undefined;
        if (!seriesId || value === null) return;
        entries.push({ seriesId, month: monthKey(month), value });
        months.add(monthKey(month));
      });
    }
    if (entries.length === 0) throw new BadRequestException('No index values found under the header row.');
    if (entries.length > MAX_INDEX_VALUES_PER_SAVE) throw new BadRequestException(`Import up to ${MAX_INDEX_VALUES_PER_SAVE} values at a time.`);

    const saved = await this.indices.saveValues(organizationId, entries);
    return { months: months.size, values: entries.length, series: saved };
  }
}
