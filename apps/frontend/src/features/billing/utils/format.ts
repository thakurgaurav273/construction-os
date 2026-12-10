import type { AdjustmentRule } from '../types';

export function describeAdjustment(rule: AdjustmentRule): string {
  return rule.calculation === 'PERCENT' ? `${rule.value}% of gross` : 'Fixed amount';
}

export function formatQuantity(value: number): string {
  return value.toLocaleString('en-IN', { maximumFractionDigits: 3 });
}

/** Bills are settled to the paisa, so amounts keep two decimals (unlike the rounded dashboard figures). */
export function formatAmount(amount: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);
}

/** "01 Aug 2024 – 28 Feb 2026", read in UTC to match how calendar days are stored. */
export function formatPeriod(from: string, to: string): string {
  const day = (value: string): string => new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  return `${day(from)} – ${day(to)}`;
}

/** "2026-04" → "Apr 2026". Index months are stored as the first of the month in UTC. */
export function formatMonth(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** "Apr – Jun 2026", or one month on its own. */
export function formatMonthRange(from: string, to: string): string {
  if (from === to) return formatMonth(from);
  return `${formatMonth(from)} – ${formatMonth(to)}`;
}

/** Indices carry up to four decimals; trailing zeros are dropped. */
export function formatIndex(value: number): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 }).format(value);
}
