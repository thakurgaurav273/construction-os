'use client';

import React from 'react';
import { MoreHorizontal } from 'lucide-react';
import {
  Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Input,
} from '@sitepilot/ui';
import type { PriceIndexSeries } from '../../escalation-types';
import { formatIndex, formatMonth } from '../../utils/format';

export const cellKey = (seriesId: string, month: string): string => `${seriesId}:${month}`;

const SOURCE_LABELS: Record<PriceIndexSeries['source'], string> = { WPI: 'WPI', CPI_IW: 'CPI-IW', RBI: 'RBI', STATE: 'State', OTHER: 'Other' };

interface PriceIndexGridProps {
  series: PriceIndexSeries[];
  months: string[];
  /** Saved values by cellKey. */
  saved: Map<string, number>;
  /** Unsaved edits by cellKey; '' clears the month. */
  drafts: Record<string, string>;
  canManage: boolean;
  onChange: (key: string, value: string) => void;
  onEdit: (series: PriceIndexSeries) => void;
  onDelete: (series: PriceIndexSeries) => void;
}

/** Months down the side, newest first; one column per series. Edits stay local until saved together. */
export function PriceIndexGrid({ series, months, saved, drafts, canManage, onChange, onEdit, onDelete }: PriceIndexGridProps): React.ReactElement {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-max text-sm">
        <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-10 bg-muted px-3 py-2.5 font-medium">Month</th>
            {series.map((entry) => (
              <th key={entry.id} className="min-w-[150px] px-3 py-2 font-medium">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-foreground">{entry.name}</p>
                    <Badge variant="outline" className="mt-0.5 px-1.5 py-0 text-[10px]">{SOURCE_LABELS[entry.source]}</Badge>
                  </div>
                  {canManage && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`Actions for ${entry.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => onEdit(entry)}>Edit</DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={entry.usedByContracts > 0}
                          className="text-destructive focus:text-destructive"
                          onClick={() => onDelete(entry)}
                        >
                          {entry.usedByContracts > 0 ? `Used by ${entry.usedByContracts} ${entry.usedByContracts === 1 ? 'contract' : 'contracts'}` : 'Delete'}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {months.map((month) => (
            <tr key={month}>
              <td className="sticky left-0 z-10 whitespace-nowrap bg-card px-3 py-1.5 font-medium">{formatMonth(month)}</td>
              {series.map((entry) => {
                const key = cellKey(entry.id, month);
                const savedValue = saved.get(key);
                const draft = drafts[key];
                if (!canManage) {
                  return <td key={key} className="px-3 py-2 tabular-nums">{savedValue === undefined ? <span className="text-muted-foreground">-</span> : formatIndex(savedValue)}</td>;
                }
                return (
                  <td key={key} className="px-2 py-1">
                    <Input
                      inputMode="decimal"
                      aria-label={`${entry.name}, ${formatMonth(month)}`}
                      value={draft ?? (savedValue === undefined ? '' : String(savedValue))}
                      onChange={(event) => onChange(key, event.target.value)}
                      className={draft !== undefined ? 'h-8 border-primary/60 bg-primary/5 tabular-nums' : 'h-8 tabular-nums'}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
