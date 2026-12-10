'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ChevronRight, FilePlus2, Pencil, TrendingUp } from 'lucide-react';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton, cn } from '@sitepilot/ui';
import { EmptyState } from '@/components/shared/EmptyState';
import { useEscalationBills, useEscalationRule, usePriceIndices } from '@/hooks/api/use-escalation';
import type { EscalationBillSummary, EscalationRule } from '../../escalation-types';
import type { ContractDetail } from '../../types';
import { formatAmount, formatMonth, formatMonthRange } from '../../utils/format';
import { EscalationBillStatusBadge } from './EscalationBillStatusBadge';
import { EscalationRuleDialog } from './EscalationRuleDialog';
import { NewEscalationBillDialog } from './NewEscalationBillDialog';

interface ContractEscalationCardProps {
  contract: ContractDetail;
  canManage: boolean;
  canPrepare: boolean;
}

function nextMonth(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthNumber, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Periods follow on from the last escalation bill, or start the month after the base month. */
function suggestedStart(rule: EscalationRule, bills: EscalationBillSummary[]): string {
  const last = bills[bills.length - 1];
  return nextMonth(last ? last.periodTo : rule.baseMonth);
}

/** The contract's price variation clause and the escalation bills worked out from it. */
export function ContractEscalationCard({ contract, canManage, canPrepare }: ContractEscalationCardProps): React.ReactElement {
  const rule = useEscalationRule(contract.id);
  const bills = useEscalationBills(contract.id);
  const indices = usePriceIndices(canManage);
  const [ruleOpen, setRuleOpen] = useState(false);
  const [newBillOpen, setNewBillOpen] = useState(false);
  const isLoading = rule.isLoading || bills.isLoading;
  const isError = rule.isError || bills.isError;
  const escalationBills = bills.data ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="min-w-0 space-y-1.5">
          <CardTitle>Price escalation</CardTitle>
          <CardDescription>
            {rule.data
              ? `${rule.data.clauseName} · base ${formatMonth(rule.data.baseMonth)} · ${rule.data.escalableShare}% escalates`
              : 'Price variation on cement, steel, labour and other inputs, from monthly indices.'}
          </CardDescription>
        </div>
        {rule.data && (
          <div className="flex shrink-0 gap-2">
            {canManage && (
              <Button variant="ghost" size="sm" onClick={() => setRuleOpen(true)} aria-label="Edit escalation clause"><Pencil className="h-3.5 w-3.5 sm:mr-1" /><span className="hidden sm:inline">Edit clause</span></Button>
            )}
            {canPrepare && (
              <Button variant="outline" size="sm" onClick={() => setNewBillOpen(true)}><FilePlus2 className="mr-1 h-3.5 w-3.5" /> New bill</Button>
            )}
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : isError ? (
          <EmptyState
            icon={AlertTriangle}
            title="Unable to load price escalation"
            description="The connection may have dropped."
            action={<Button variant="outline" onClick={() => { void rule.refetch(); void bills.refetch(); }}>Retry</Button>}
          />
        ) : !rule.data ? (
          <EmptyState
            icon={TrendingUp}
            title="No escalation clause"
            description="If the contract pays price variation (CPWD clause 10CC or a state clause), set it up here. Escalation bills are then worked out from certified RA bills."
            action={canManage ? <Button onClick={() => setRuleOpen(true)}>Set up clause</Button> : undefined}
          />
        ) : (
          <>
            <ul className="flex flex-wrap gap-2">
              {rule.data.components.map((component) => (
                <li key={component.id} className="rounded-md border px-2.5 py-1 text-xs">
                  <span className="font-medium">{component.name} {component.sharePercent}%</span>
                  <span className="text-muted-foreground"> · {component.seriesName}</span>
                </li>
              ))}
              <li className="rounded-md bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground">Fixed {Math.round((100 - rule.data.escalableShare) * 100) / 100}%</li>
            </ul>
            {escalationBills.length === 0 ? (
              <p className="text-sm text-muted-foreground">No escalation bills yet. Prepare one once the period&apos;s RA bills are certified and its indices are entered.</p>
            ) : (
              <ul className="divide-y rounded-xl border">
                {escalationBills.map((bill) => (
                  <li key={bill.id}>
                    <Link href={`/dashboard/billing/escalation-bills/${bill.id}`} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{bill.code}</span>
                          <EscalationBillStatusBadge status={bill.status} />
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{formatMonthRange(bill.periodFrom, bill.periodTo)} · on {formatAmount(bill.workDoneValue)}</p>
                      </div>
                      <span className={cn('text-sm font-semibold tabular-nums', bill.totalAmount < 0 && 'text-destructive')}>{formatAmount(bill.totalAmount)}</span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </CardContent>

      <EscalationRuleDialog contractId={contract.id} rule={rule.data ?? null} series={indices.data ?? []} open={ruleOpen} onOpenChange={setRuleOpen} />
      {rule.data && (
        <NewEscalationBillDialog contractId={contract.id} suggestedFrom={suggestedStart(rule.data, escalationBills)} open={newBillOpen} onOpenChange={setNewBillOpen} />
      )}
    </Card>
  );
}
