import React from 'react';
import { Badge } from '@sitepilot/ui';
import type { EscalationBillStatus } from '../../escalation-types';

export function EscalationBillStatusBadge({ status }: { status: EscalationBillStatus }): React.ReactElement {
  return <Badge variant={status === 'FINAL' ? 'success' : 'secondary'}>{status === 'FINAL' ? 'Final' : 'Draft'}</Badge>;
}
