import { BadRequestException } from '@nestjs/common';

/** "2026-04" → 1 April 2026, 00:00 UTC. The DTOs have already checked the shape. */
export function parseMonth(value: string): Date {
  const [year, month] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, 1));
  if (Number.isNaN(date.getTime())) throw new BadRequestException(`${value} is not a month.`);
  return date;
}

const MONTH_NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * Reads the month column of an index sheet: a real date, an Excel serial number, or text such as "2026-04",
 * "04/2026", "Apr 2026" or "April-26". Returns null when the cell isn't recognisably a month.
 */
export function readSheetMonth(cell: unknown): Date | null {
  if (cell instanceof Date) return new Date(Date.UTC(cell.getUTCFullYear(), cell.getUTCMonth(), 1));
  if (typeof cell === 'number' && cell > 20_000 && cell < 80_000) {
    const date = new Date(Math.round((cell - 25_569) * 86_400_000));
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  }
  if (typeof cell !== 'string') return null;
  const text = cell.trim().toLowerCase();
  const iso = /^(\d{4})[-/](\d{1,2})$/.exec(text);
  if (iso) return validMonth(Number(iso[1]), Number(iso[2]));
  const numeric = /^(\d{1,2})[-/](\d{4})$/.exec(text);
  if (numeric) return validMonth(Number(numeric[2]), Number(numeric[1]));
  const named = /^([a-z]{3})[a-z]*[\s\-'/,]*(\d{2}|\d{4})$/.exec(text);
  if (named) {
    const month = MONTH_NAMES.indexOf(named[1]) + 1;
    const year = named[2].length === 2 ? 2000 + Number(named[2]) : Number(named[2]);
    return month > 0 ? validMonth(year, month) : null;
  }
  return null;
}

function validMonth(year: number, month: number): Date | null {
  if (month < 1 || month > 12 || year < 1950 || year > 2100) return null;
  return new Date(Date.UTC(year, month - 1, 1));
}
