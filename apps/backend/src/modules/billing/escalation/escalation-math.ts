import { roundMoney } from '../billing-math';

/** Indices are stored to 4 decimals; averages are kept at the same precision so the printed working adds up. */
export function roundIndex(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/** The first day of a date's month, in UTC: the key every monthly index is stored under. */
export function startOfMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

/** The first instant after the date's month, for "falls within this month" checks. */
export function startOfNextMonth(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
}

export function monthKey(date: Date): string {
  return date.toISOString().slice(0, 7);
}

/** Every month from the first to the last, both included. */
export function monthsBetween(from: Date, to: Date): Date[] {
  const months: Date[] = [];
  for (let month = startOfMonth(from); month <= to; month = startOfNextMonth(month)) months.push(month);
  return months;
}

export function averageIndex(values: number[]): number {
  if (values.length === 0) throw new Error('averageIndex needs at least one value');
  return roundIndex(values.reduce((sum, value) => sum + value, 0) / values.length);
}

/**
 * CPWD clause 10CC and the state clauses modelled on it: V = W × (X / 100) × (Iₜ − I₀) / I₀.
 * W is the value of work done in the period, X the component's share, I₀ the base index and Iₜ the period's
 * average index. A fall in the index gives a negative amount: a recovery from the contractor.
 */
export function escalationAmount(workDoneValue: number, sharePercent: number, baseIndex: number, currentIndex: number): number {
  if (baseIndex <= 0) throw new Error('baseIndex must be positive');
  return roundMoney((workDoneValue * (sharePercent / 100) * (currentIndex - baseIndex)) / baseIndex);
}
