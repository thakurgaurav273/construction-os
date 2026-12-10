'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import {
  Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@sitepilot/ui';
import { useConsumptionNorms, useSaveItemNorms } from '@/hooks/api/use-reconciliation';
import { getApiErrorMessage } from '@/lib/api/errors';
import { sameUnit } from '@/features/materials/norms/units';
import type { ReconciliationItem } from '../../reconciliation-types';
import { formatQuantity } from '../../utils/format';

const NONE = 'none';

interface ItemNormsCardProps {
  contractId: string;
  items: ReconciliationItem[];
  canManage: boolean;
}

/** Which norm each BOQ item consumes material by. Only norms in the item's unit are offered. */
export function ItemNormsCard({ contractId, items, canManage }: ItemNormsCardProps): React.ReactElement {
  const { data: norms } = useConsumptionNorms(canManage);
  const save = useSaveItemNorms();
  const [changes, setChanges] = useState<Record<string, string>>({});
  const changed = Object.keys(changes).length;

  function choose(item: ReconciliationItem, value: string): void {
    setChanges((current) => {
      const next = { ...current };
      if ((item.norm?.id ?? NONE) === value) delete next[item.itemId];
      else next[item.itemId] = value;
      return next;
    });
  }

  async function saveChanges(): Promise<void> {
    try {
      await save.mutateAsync({
        contractId,
        items: Object.entries(changes).map(([contractItemId, normId]) => ({ contractItemId, normId: normId === NONE ? null : normId })),
      });
      toast.success(`Norms saved on ${changed} ${changed === 1 ? 'item' : 'items'}`);
      setChanges({});
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't save the norms. Try again."));
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="min-w-0 space-y-1.5">
          <CardTitle>Norms on BOQ items</CardTitle>
          <CardDescription>
            Items without a norm don&apos;t count towards theoretical consumption.
            {canManage && norms?.length === 0 && <> <Link href="/dashboard/materials" className="underline underline-offset-2">Add norms</Link> on the Materials page, under Norms.</>}
          </CardDescription>
        </div>
        {canManage && changed > 0 && (
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" size="sm" onClick={() => setChanges({})}>Discard</Button>
            <Button size="sm" onClick={() => { void saveChanges(); }} loading={save.isPending}>Save {changed}</Button>
          </div>
        )}
      </CardHeader>
      <CardContent>
        <ul className="divide-y rounded-xl border">
          {items.map((item) => {
            const options = (norms ?? []).filter((norm) => sameUnit(norm.workUnit, item.unit));
            const value = changes[item.itemId] ?? item.norm?.id ?? NONE;
            return (
              <li key={item.itemId} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <p className="text-sm"><span className="font-medium">{item.itemNo}</span> <span className="text-muted-foreground">·</span> {item.description}</p>
                  <p className="text-xs text-muted-foreground">{formatQuantity(item.certifiedQuantity)} {item.unit} certified</p>
                </div>
                {canManage ? (
                  <Select value={value} onValueChange={(next) => choose(item, next)}>
                    <SelectTrigger aria-label={`Norm for item ${item.itemNo}`} className={changes[item.itemId] ? 'border-primary/60 bg-primary/5 sm:w-64' : 'sm:w-64'}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={NONE}>No norm</SelectItem>
                      {item.norm && !options.some((norm) => norm.id === item.norm?.id) && <SelectItem value={item.norm.id}>{item.norm.name}</SelectItem>}
                      {options.map((norm) => <SelectItem key={norm.id} value={norm.id}>{norm.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="text-sm text-muted-foreground sm:w-64 sm:text-right">{item.norm?.name ?? 'No norm'}</span>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
