import React from 'react';
import { Card, CardContent, cn } from '@sitepilot/ui';
import type { EscalationBillDetail } from '../../escalation-types';
import { formatAmount, formatMonthRange } from '../../utils/format';

/** The figures that matter, readable without swiping across the A4 document below. Phones only. */
export function EscalationBillPhoneSummary({ bill }: { bill: EscalationBillDetail }): React.ReactElement {
  return (
    <Card className="sm:hidden print:hidden">
      <CardContent className="space-y-3 pt-[var(--card-padding)]">
        <div>
          <p className="text-xs text-muted-foreground">{bill.totalAmount < 0 ? 'Recoverable' : 'Escalation payable'} · {formatMonthRange(bill.periodFrom, bill.periodTo)}</p>
          <p className={cn('text-xl font-semibold tabular-nums', bill.totalAmount < 0 && 'text-destructive')}>{formatAmount(bill.totalAmount)}</p>
          <p className="text-xs text-muted-foreground">on work done of {formatAmount(bill.workDoneValue)} ({bill.sources.map((source) => source.code).join(', ')})</p>
        </div>
        <ul className="divide-y rounded-lg border text-[13px]">
          {bill.lines.map((line) => (
            <li key={line.name} className="flex items-center justify-between gap-3 px-3 py-2">
              <div className="min-w-0">
                <p className="font-medium">{line.name} {line.sharePercent}%</p>
                <p className="truncate text-xs text-muted-foreground">{line.changePercent > 0 ? '+' : ''}{line.changePercent.toFixed(2)}% · {line.seriesName}</p>
              </div>
              <span className="shrink-0 tabular-nums">{formatAmount(line.amount)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
