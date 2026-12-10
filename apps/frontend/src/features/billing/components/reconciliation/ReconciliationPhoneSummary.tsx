import React from 'react';
import { Card, CardContent } from '@sitepilot/ui';
import type { Reconciliation } from '../../reconciliation-types';
import { formatAmount, formatQuantity } from '../../utils/format';
import { ReconciliationStatusBadge } from './ReconciliationStatusBadge';

/** Each material's balance, readable without swiping across the A4 statement below. Phones only. */
export function ReconciliationPhoneSummary({ statement }: { statement: Reconciliation }): React.ReactElement {
  return (
    <div className="space-y-3 sm:hidden print:hidden">
      {statement.totals.penalRecovery > 0 && (
        <Card>
          <CardContent className="pt-[var(--card-padding)]">
            <p className="text-xs text-muted-foreground">Penal recovery on client-supplied material</p>
            <p className="text-xl font-semibold tabular-nums text-destructive">{formatAmount(statement.totals.penalRecovery)}</p>
          </CardContent>
        </Card>
      )}
      {statement.materials.map((material) => (
        <Card key={material.materialId}>
          <CardContent className="space-y-2 pt-[var(--card-padding)] text-[13px]">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium">{material.name}</p>
              <ReconciliationStatusBadge status={material.status} />
            </div>
            <dl className="grid grid-cols-3 gap-2">
              <div><dt className="text-xs text-muted-foreground">Theoretical</dt><dd className="tabular-nums">{formatQuantity(material.theoretical)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Allowed</dt><dd className="tabular-nums">{formatQuantity(material.allowance)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Actual</dt><dd className="font-medium tabular-nums">{formatQuantity(material.actual)}</dd></div>
            </dl>
            <p className="text-xs text-muted-foreground">
              {material.unit}{material.excess > 0 ? ` · ${formatQuantity(material.excess)} over the allowance` : ''}
              {material.clientSupply ? ` · ${formatQuantity(material.clientSupply.inStores)} of the client's still in stores` : ''}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
