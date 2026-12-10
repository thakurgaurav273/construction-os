import React from 'react';
import { Badge } from '@sitepilot/ui';
import type { ConsumptionStatus } from '../../reconciliation-types';

const STATUS: Record<ConsumptionStatus, { label: string; variant: 'success' | 'destructive' | 'warning' | 'secondary' }> = {
  WITHIN: { label: 'Within allowance', variant: 'success' },
  EXCESS: { label: 'Excess', variant: 'destructive' },
  SHORT: { label: 'Below theoretical', variant: 'warning' },
  NONE: { label: 'No work yet', variant: 'secondary' },
};

export const STATUS_LABELS: Record<ConsumptionStatus, string> = {
  WITHIN: STATUS.WITHIN.label, EXCESS: STATUS.EXCESS.label, SHORT: STATUS.SHORT.label, NONE: STATUS.NONE.label,
};

export function ReconciliationStatusBadge({ status }: { status: ConsumptionStatus }): React.ReactElement {
  return <Badge variant={STATUS[status].variant} className="whitespace-nowrap">{STATUS[status].label}</Badge>;
}
