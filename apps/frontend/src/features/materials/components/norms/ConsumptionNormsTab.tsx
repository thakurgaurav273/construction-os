'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, BookOpen, MoreHorizontal, Plus, Scale } from 'lucide-react';
import {
  Button, Card, CardContent, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Skeleton,
} from '@sitepilot/ui';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { useCan } from '@/hooks/api/use-access';
import { useConsumptionNorms, useDeleteConsumptionNorm } from '@/hooks/api/use-reconciliation';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { ConsumptionNorm } from '@/features/billing/reconciliation-types';
import { NormFormDialog } from './NormFormDialog';
import { StarterNormsDialog } from './StarterNormsDialog';

const quantity = (value: number): string => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 }).format(value);

/** The organization's consumption norms, which BOQ items point at for material reconciliation. */
export function ConsumptionNormsTab(): React.ReactElement {
  const can = useCan();
  const canManage = can('material.manage');
  const { data: norms, isLoading, isError, refetch } = useConsumptionNorms();
  const remove = useDeleteConsumptionNorm();
  const [editing, setEditing] = useState<ConsumptionNorm | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [starterOpen, setStarterOpen] = useState(false);
  const [deleting, setDeleting] = useState<ConsumptionNorm | null>(null);

  function openForm(norm: ConsumptionNorm | null): void {
    setEditing(norm);
    setFormOpen(true);
  }

  async function confirmDelete(): Promise<void> {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      toast.success(`${deleting.name} deleted`);
      setDeleting(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't delete the norm. Try again."));
    }
  }

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => <Skeleton key={index} className="h-28 w-full rounded-xl" />)}
      </div>
    );
  }
  if (isError || !norms) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load consumption norms"
        description="The connection may have dropped."
        action={<Button variant="outline" onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Material per unit of work, with permissible wastage. Put them on BOQ items to reconcile consumption against certified work.
        </p>
        {canManage && norms.length > 0 && (
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" size="sm" onClick={() => setStarterOpen(true)}><BookOpen className="mr-1.5 h-3.5 w-3.5" /> Starter library</Button>
            <Button variant="outline" size="sm" onClick={() => openForm(null)}><Plus className="mr-1.5 h-3.5 w-3.5" /> Add norm</Button>
          </div>
        )}
      </div>

      {norms.length === 0 ? (
        <EmptyState
          icon={Scale}
          title="No consumption norms yet"
          description="Norms say how much cement, steel and other material a unit of work takes, so certified work can be reconciled against store issues."
          action={canManage ? (
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setStarterOpen(true)}>Add from starter library</Button>
              <Button variant="outline" onClick={() => openForm(null)}>Add one</Button>
            </div>
          ) : undefined}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {norms.map((norm) => (
            <li key={norm.id}>
              <Card className="h-full">
                <CardContent className="space-y-3 pt-[var(--card-padding)]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-medium">{norm.name}</p>
                      <p className="text-xs text-muted-foreground">
                        per {norm.workUnit} · {norm.usedByItems === 0 ? 'not on any BOQ item' : `on ${norm.usedByItems} BOQ ${norm.usedByItems === 1 ? 'item' : 'items'}`}
                      </p>
                    </div>
                    {canManage && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Actions for ${norm.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => openForm(norm)}>Edit</DropdownMenuItem>
                          <DropdownMenuItem disabled={norm.usedByItems > 0} className="text-destructive focus:text-destructive" onClick={() => setDeleting(norm)}>
                            {norm.usedByItems > 0 ? 'In use, can’t delete' : 'Delete'}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                  <ul className="flex flex-wrap gap-1.5">
                    {norm.components.map((component) => (
                      <li key={component.materialId} className="rounded-md border px-2 py-0.5 text-xs">
                        <span className="font-medium">{component.materialName}</span>
                        <span className="text-muted-foreground"> {quantity(component.quantityPerUnit)} {component.materialUnit}{component.wastagePercent > 0 ? ` +${component.wastagePercent}%` : ''}</span>
                      </li>
                    ))}
                  </ul>
                  {norm.notes && <p className="text-xs text-muted-foreground">{norm.notes}</p>}
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <NormFormDialog open={formOpen} norm={editing} onOpenChange={setFormOpen} />
      <StarterNormsDialog open={starterOpen} existingNames={norms.map((norm) => norm.name)} onOpenChange={setStarterOpen} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => { if (!open) setDeleting(null); }}
        title={`Delete ${deleting?.name ?? 'norm'}?`}
        description="It isn't on any BOQ item, so no reconciliation changes."
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}
