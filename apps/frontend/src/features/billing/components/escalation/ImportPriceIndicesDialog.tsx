'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input } from '@sitepilot/ui';
import { useImportPriceIndices } from '@/hooks/api/use-escalation';
import { getApiErrorMessage } from '@/lib/api/errors';
import type { PriceIndexSeries } from '../../escalation-types';

interface ImportPriceIndicesDialogProps {
  open: boolean;
  series: PriceIndexSeries[];
  onOpenChange: (open: boolean) => void;
}

/** One header row ("Month", then a column per series by name) and one row per month, as indices are usually kept. */
export function ImportPriceIndicesDialog({ open, series, onOpenChange }: ImportPriceIndicesDialogProps): React.ReactElement {
  const importSheet = useImportPriceIndices();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  function close(next: boolean): void {
    if (!next) { setFile(null); setError(null); }
    onOpenChange(next);
  }

  async function submit(): Promise<void> {
    if (!file) return;
    setError(null);
    try {
      const result = await importSheet.mutateAsync(file);
      toast.success(`Imported ${result.values} values across ${result.months} ${result.months === 1 ? 'month' : 'months'}`);
      close(false);
    } catch (importError) {
      setError(getApiErrorMessage(importError, "Couldn't import the sheet. Check the layout and try again."));
    }
  }

  const exampleColumns = series.slice(0, 3).map((entry) => entry.name);

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Import indices from Excel</DialogTitle>
          <DialogDescription>Values in the sheet replace the ones here for the same month. Blank cells are left alone.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-lg border text-xs">
            <table className="w-full">
              <thead className="bg-muted/40 text-left">
                <tr>
                  <th className="px-3 py-2 font-medium">Month</th>
                  {exampleColumns.map((name) => <th key={name} className="whitespace-nowrap px-3 py-2 font-medium">{name}</th>)}
                </tr>
              </thead>
              <tbody className="text-muted-foreground">
                <tr>
                  <td className="px-3 py-1.5">Apr 2026</td>
                  {exampleColumns.map((name) => <td key={name} className="px-3 py-1.5 tabular-nums">142.3</td>)}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">Column names must match the series names here. Months can be dates or text like Apr 2026 or 2026-04.</p>
          <Input type="file" accept=".xlsx" aria-label="Excel file" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)}>Cancel</Button>
          <Button onClick={submit} disabled={!file || importSheet.isPending}>{importSheet.isPending ? 'Importing…' : 'Import'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
