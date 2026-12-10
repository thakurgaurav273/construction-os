'use client';

import React, { useState } from 'react';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, PackageCheck } from 'lucide-react';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Skeleton } from '@sitepilot/ui';
import { EmptyState } from '@/components/shared/EmptyState';
import { useClientMaterials } from '@/hooks/api/use-reconciliation';
import { formatAmount, formatQuantity } from '../../utils/format';
import { ClientMaterialMovementDialog } from './ClientMaterialMovementDialog';
import { ClientSuppliesDialog } from './ClientSuppliesDialog';

const RECENT_MOVEMENTS = 8;

interface ClientSuppliedCardProps {
  contractId: string;
  projectId: string;
  canManage: boolean;
  canRecord: boolean;
}

/** Free-issue material on a client contract: the rates, and every receipt from and return to the client. */
export function ClientSuppliedCard({ contractId, projectId, canManage, canRecord }: ClientSuppliedCardProps): React.ReactElement {
  const { data, isLoading, isError, refetch } = useClientMaterials(contractId);
  const [listOpen, setListOpen] = useState(false);
  const [recordOpen, setRecordOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const supplies = data?.supplies ?? [];
  const movements = showAll ? data?.movements ?? [] : (data?.movements ?? []).slice(0, RECENT_MOVEMENTS);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="min-w-0 space-y-1.5">
          <CardTitle>Client-supplied material</CardTitle>
          <CardDescription>Cement, steel or other material the client issues free, to be accounted for before the final bill.</CardDescription>
        </div>
        {supplies.length > 0 && (
          <div className="flex shrink-0 flex-wrap justify-end gap-2">
            {canManage && <Button variant="ghost" size="sm" onClick={() => setListOpen(true)}>Edit list</Button>}
            {canRecord && <Button variant="outline" size="sm" onClick={() => setRecordOpen(true)}>Record</Button>}
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : isError ? (
          <EmptyState icon={AlertTriangle} title="Unable to load client-supplied material" description="The connection may have dropped." action={<Button variant="outline" onClick={() => refetch()}>Retry</Button>} />
        ) : supplies.length === 0 ? (
          <EmptyState
            icon={PackageCheck}
            title="Nothing supplied by the client"
            description="If the client issues cement or steel free on this contract, list it with the issue and penal rates, then record each receipt."
            action={canManage ? <Button onClick={() => setListOpen(true)}>List client-supplied material</Button> : undefined}
          />
        ) : (
          <>
            <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {supplies.map((supply) => (
                <li key={supply.materialId} className="rounded-lg border px-3 py-2.5">
                  <p className="text-sm font-medium">{supply.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatQuantity(supply.received)} {supply.unit} received{supply.returnedToClient > 0 ? ` · ${formatQuantity(supply.returnedToClient)} returned` : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">Issue {formatAmount(supply.issueRate)} · penal {formatAmount(supply.penalRate)} per {supply.unit}</p>
                </li>
              ))}
            </ul>
            {movements.length > 0 && (
              <div className="space-y-2">
                <ul className="divide-y rounded-xl border">
                  {movements.map((movement) => (
                    <li key={movement.id} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                      {movement.type === 'RECEIVED'
                        ? <ArrowDownLeft className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Received" />
                        : <ArrowUpRight className="h-4 w-4 shrink-0 text-amber-600" aria-label="Returned" />}
                      <div className="min-w-0 flex-1">
                        <p className="truncate"><span className="font-medium">{movement.code}</span> · {movement.materialName}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {new Date(`${movement.movedOn}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} · {movement.warehouseName}{movement.challanNo ? ` · ${movement.challanNo}` : ''}
                        </p>
                      </div>
                      <span className="shrink-0 tabular-nums">{movement.type === 'RETURNED' ? '−' : ''}{formatQuantity(movement.quantity)} {movement.unit}</span>
                    </li>
                  ))}
                </ul>
                {(data?.movements.length ?? 0) > RECENT_MOVEMENTS && (
                  <Button variant="ghost" size="sm" onClick={() => setShowAll((current) => !current)}>
                    {showAll ? 'Show recent only' : `Show all ${data?.movements.length}`}
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
      <ClientSuppliesDialog contractId={contractId} supplies={supplies} open={listOpen} onOpenChange={setListOpen} />
      {supplies.length > 0 && (
        <ClientMaterialMovementDialog contractId={contractId} projectId={projectId} supplies={supplies} open={recordOpen} onOpenChange={setRecordOpen} />
      )}
    </Card>
  );
}
