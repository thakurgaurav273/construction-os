'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, ChevronRight, Scale } from 'lucide-react';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from '@sitepilot/ui';
import { EmptyState } from '@/components/shared/EmptyState';
import { useMaterialReconciliation } from '@/hooks/api/use-reconciliation';
import type { ContractDetail } from '../../types';
import { formatAmount, formatQuantity } from '../../utils/format';
import { ReconciliationStatusBadge } from './ReconciliationStatusBadge';

/** A glance at the contract's material reconciliation, with the way into the full statement. */
export function ContractReconciliationCard({ contract }: { contract: ContractDetail }): React.ReactElement {
  const { data: statement, isLoading, isError, refetch } = useMaterialReconciliation(contract.id, null);
  const href = `/dashboard/billing/contracts/${contract.id}/reconciliation`;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="min-w-0 space-y-1.5">
          <CardTitle>Material reconciliation</CardTitle>
          <CardDescription>
            {statement && statement.totals.penalRecovery > 0
              ? `Penal recovery ${formatAmount(statement.totals.penalRecovery)} on client-supplied material`
              : 'Theoretical consumption from certified work against store issues.'}
          </CardDescription>
        </div>
        {statement && statement.materials.length > 0 && (
          <Button variant="outline" size="sm" asChild className="shrink-0"><Link href={href}>Statement</Link></Button>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-20 w-full rounded-xl" />
        ) : isError || !statement ? (
          <EmptyState icon={AlertTriangle} title="Unable to load the reconciliation" description="The connection may have dropped." action={<Button variant="outline" onClick={() => refetch()}>Retry</Button>} />
        ) : statement.materials.length === 0 ? (
          <EmptyState
            icon={Scale}
            title="Nothing to reconcile yet"
            description="Put consumption norms on the BOQ items (cement per m³, steel per kg) to compare what the work should have used with what the stores issued."
            action={<Button asChild><Link href={href}>Set up reconciliation</Link></Button>}
          />
        ) : (
          <ul className="divide-y rounded-xl border">
            {statement.materials.map((material) => (
              <li key={material.materialId}>
                <Link href={href} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium">{material.name}</span>
                      <ReconciliationStatusBadge status={material.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {formatQuantity(material.actual)} used of {formatQuantity(material.allowance)} {material.unit} allowed
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
