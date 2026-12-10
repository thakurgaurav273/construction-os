import { roundMoney, roundQuantity } from '../billing-math';

/**
 * WITHIN: actual consumption is inside the permissible band around the theoretical quantity.
 * EXCESS: more than the theoretical quantity plus wastage; on client-supplied material this is recovered at the penal rate.
 * SHORT: less than the theoretical quantity by more than the same margin, which auditors read as work skimped or
 * consumption not recorded.
 * NONE: no certified work and nothing issued yet.
 */
export type ConsumptionStatus = 'WITHIN' | 'EXCESS' | 'SHORT' | 'NONE';

export interface ConsumptionUse {
  certifiedQuantity: number;
  quantityPerUnit: number;
  wastagePercent: number;
}

export interface ConsumptionBalance {
  theoretical: number;
  allowance: number;
  actual: number;
  /** Actual less theoretical; negative when less was used. */
  variance: number;
  /** Variance as a share of the theoretical quantity; null with nothing certified. */
  variancePercent: number | null;
  /** Consumption beyond the allowance. */
  excess: number;
  status: ConsumptionStatus;
}

export function theoreticalQuantity(use: ConsumptionUse): number {
  return roundQuantity(use.certifiedQuantity * use.quantityPerUnit);
}

export function allowedQuantity(use: ConsumptionUse): number {
  return roundQuantity(use.certifiedQuantity * use.quantityPerUnit * (1 + use.wastagePercent / 100));
}

/** Theoretical and permissible consumption of one material across every item that uses it, against what was used. */
export function consumptionBalance(uses: ConsumptionUse[], actual: number): ConsumptionBalance {
  const theoretical = roundQuantity(uses.reduce((sum, use) => sum + theoreticalQuantity(use), 0));
  const allowance = roundQuantity(uses.reduce((sum, use) => sum + allowedQuantity(use), 0));
  const variance = roundQuantity(actual - theoretical);
  const margin = allowance - theoretical;
  let status: ConsumptionStatus = 'WITHIN';
  if (theoretical === 0 && actual === 0) status = 'NONE';
  else if (actual > allowance) status = 'EXCESS';
  else if (actual < theoretical - margin) status = 'SHORT';
  return {
    theoretical,
    allowance,
    actual: roundQuantity(actual),
    variance,
    variancePercent: theoretical > 0 ? Math.round((variance / theoretical) * 10_000) / 100 : null,
    excess: roundQuantity(Math.max(0, actual - allowance)),
    status,
  };
}

export function penalRecovery(excess: number, penalRate: number): number {
  return roundMoney(excess * penalRate);
}
