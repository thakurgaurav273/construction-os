'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { toast } from 'sonner';
import { AlertTriangle, FileSpreadsheet, LineChart, Plus } from 'lucide-react';
import { Button, Skeleton } from '@sitepilot/ui';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  useDeletePriceIndexSeries, usePriceIndices, useSavePriceIndexSeries, useSavePriceIndexValues,
} from '@/hooks/api/use-escalation';
import { useMediaQuery } from '@/hooks/use-media-query';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { PriceIndexEntry, PriceIndexSeries, PriceIndexSource } from '../../escalation-types';
import { ImportPriceIndicesDialog } from './ImportPriceIndicesDialog';
import { PriceIndexGrid, cellKey } from './PriceIndexGrid';
import { PriceIndexSeriesDialog } from './PriceIndexSeriesDialog';

// The spreadsheet editor is only for wide screens, so phones never download it.
const PriceIndexSheet = dynamic(() => import('./PriceIndexSheet').then((module) => module.PriceIndexSheet), {
  ssr: false,
  loading: () => <Skeleton className="h-80 w-full rounded-xl" />,
});

const MONTHS_PER_PAGE = 12;

/** The indices most CPWD and state clauses use; names follow the published series so sheets match. */
const STANDARD_SERIES: { name: string; source: PriceIndexSource; notes: string }[] = [
  { name: 'WPI - Cement', source: 'WPI', notes: 'Grey cement' },
  { name: 'WPI - Steel bars & rods', source: 'WPI', notes: 'Bars and rods' },
  { name: 'CPI-IW (Labour)', source: 'CPI_IW', notes: 'Labour Bureau' },
  { name: 'WPI - All commodities', source: 'WPI', notes: 'For other materials' },
  { name: 'WPI - HSD', source: 'WPI', notes: 'High speed diesel, for POL' },
];

function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** The last `count` months up to this one, newest first. */
function monthsToShow(count: number): string[] {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => monthKeyOf(new Date(now.getFullYear(), now.getMonth() - index, 1)));
}

interface PriceIndicesTabProps {
  canManage: boolean;
}

/** The organization's monthly index table. Every contract's escalation clause reads from it. */
export function PriceIndicesTab({ canManage }: PriceIndicesTabProps): React.ReactElement {
  const { data: series, isLoading, isError, refetch } = usePriceIndices();
  const saveValues = useSavePriceIndexValues();
  const saveSeries = useSavePriceIndexSeries();
  const deleteSeries = useDeletePriceIndexSeries();
  const [monthCount, setMonthCount] = useState(MONTHS_PER_PAGE);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<PriceIndexSeries | null>(null);
  const [seriesDialogOpen, setSeriesDialogOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [deleting, setDeleting] = useState<PriceIndexSeries | null>(null);
  const [addingStandard, setAddingStandard] = useState(false);
  const asSheet = useMediaQuery('(min-width: 768px)');

  const saved = useMemo(() => {
    const values = new Map<string, number>();
    series?.forEach((entry) => entry.values.forEach((value) => values.set(cellKey(entry.id, value.month), value.value)));
    return values;
  }, [series]);
  const earliest = useMemo(() => series?.flatMap((entry) => entry.values.map((value) => value.month)).sort()[0], [series]);
  const months = monthsToShow(monthCount);
  const hasEarlier = !!earliest && earliest < months[months.length - 1];
  const changes = Object.keys(drafts).length;

  function changeDraft(key: string, value: string): void {
    setDrafts((current) => {
      const savedValue = saved.get(key);
      const next = { ...current };
      if ((savedValue === undefined && value === '') || String(savedValue) === value) delete next[key];
      else next[key] = value;
      return next;
    });
  }

  function openSeries(entry: PriceIndexSeries | null): void {
    setEditing(entry);
    setSeriesDialogOpen(true);
  }

  async function addStandardSeries(): Promise<void> {
    setAddingStandard(true);
    try {
      for (const input of STANDARD_SERIES) await saveSeries.mutateAsync({ input });
      toast.success('Added the standard series. Enter their monthly values next.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't add the series. Try again."));
    } finally {
      setAddingStandard(false);
    }
  }

  async function saveChanges(): Promise<void> {
    const entries: PriceIndexEntry[] = [];
    for (const [key, raw] of Object.entries(drafts)) {
      const [seriesId, month] = key.split(':');
      const text = raw.trim().replace(/,/g, '');
      if (text === '') {
        if (saved.has(key)) entries.push({ seriesId, month, value: null });
        continue;
      }
      const value = Number(text);
      if (!Number.isFinite(value) || value <= 0) {
        toast.error(`"${raw}" is not an index value. Use a positive number, e.g. 142.3.`);
        return;
      }
      entries.push({ seriesId, month, value: Math.round(value * 10_000) / 10_000 });
    }
    try {
      if (entries.length > 0) await saveValues.mutateAsync(entries);
      setDrafts({});
      toast.success(`Saved ${entries.length} ${entries.length === 1 ? 'value' : 'values'}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't save the indices. Try again."));
    }
  }

  async function confirmDelete(): Promise<void> {
    if (!deleting) return;
    try {
      await deleteSeries.mutateAsync(deleting.id);
      toast.success(`${deleting.name} deleted`);
      setDeleting(null);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Couldn't delete the series. Try again."));
    }
  }

  if (isLoading) return <Skeleton className="h-80 w-full rounded-xl" />;
  if (isError || !series) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Unable to load price indices"
        description="The connection may have dropped."
        action={<Button variant="outline" onClick={() => refetch()}>Retry</Button>}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Monthly indices for price escalation (CPWD clause 10CC and similar). Enter each month as it is published, or import a sheet.
        </p>
        {canManage && series.length > 0 && (
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" size="sm" onClick={() => setImportOpen(true)}><FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" /> Import</Button>
            <Button variant="outline" size="sm" onClick={() => openSeries(null)}><Plus className="mr-1.5 h-3.5 w-3.5" /> Add series</Button>
          </div>
        )}
      </div>

      {series.length === 0 ? (
        <EmptyState
          icon={LineChart}
          title="No price indices yet"
          description="Add the indices your contracts escalate on: WPI for cement, steel and other materials, CPI-IW for labour."
          action={canManage ? (
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={addStandardSeries} disabled={addingStandard}>{addingStandard ? 'Adding…' : 'Add standard series'}</Button>
              <Button variant="outline" onClick={() => openSeries(null)}>Add one</Button>
            </div>
          ) : undefined}
        />
      ) : (
        <>
          {asSheet ? (
            <PriceIndexSheet series={series} months={months} saved={saved} drafts={drafts} canManage={canManage} onChange={changeDraft} onEdit={openSeries} onDelete={setDeleting} />
          ) : (
            <PriceIndexGrid series={series} months={months} saved={saved} drafts={drafts} canManage={canManage} onChange={changeDraft} onEdit={openSeries} onDelete={setDeleting} />
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {hasEarlier ? (
              <Button variant="ghost" size="sm" onClick={() => setMonthCount((count) => count + MONTHS_PER_PAGE)}>Show earlier months</Button>
            ) : <span />}
            {canManage && (
              <div className="flex gap-2">
                {changes > 0 && <Button variant="ghost" size="sm" onClick={() => setDrafts({})}>Discard</Button>}
                <Button size="sm" onClick={saveChanges} disabled={changes === 0 || saveValues.isPending}>
                  {saveValues.isPending ? 'Saving…' : changes > 0 ? `Save ${changes} ${changes === 1 ? 'change' : 'changes'}` : 'Saved'}
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      <PriceIndexSeriesDialog open={seriesDialogOpen} series={editing} onOpenChange={setSeriesDialogOpen} />
      <ImportPriceIndicesDialog open={importOpen} series={series} onOpenChange={setImportOpen} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(open) => { if (!open) setDeleting(null); }}
        title={`Delete ${deleting?.name ?? 'series'}?`}
        description="Its monthly values are deleted too. Final escalation bills keep the values they were worked out with."
        confirmLabel="Delete"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}
