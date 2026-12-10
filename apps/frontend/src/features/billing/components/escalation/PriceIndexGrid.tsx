'use client';

import React from 'react';
import { Input } from '@sitepilot/ui';
import type { PriceIndexSeries } from '../../escalation-types';
import { formatIndex, formatMonth } from '../../utils/format';
import { PriceIndexSeriesHeader } from './PriceIndexSeriesHeader';

export const cellKey = (seriesId: string, month: string): string => `${seriesId}:${month}`;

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

/** Months down the side, newest first; one column per series. Edits stay local until saved together. Used on phones; wider screens get PriceIndexSheet. */
export function PriceIndexGrid({ series, months, saved, drafts, canManage, onChange, onEdit, onDelete }: PriceIndexGridProps): React.ReactElement {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full min-w-max text-sm">
        <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-10 bg-muted px-3 py-2.5 font-medium">Month</th>
            {series.map((entry) => (
              <th key={entry.id} className="min-w-[150px] px-3 py-2 font-medium">
                <PriceIndexSeriesHeader series={entry} canManage={canManage} onEdit={onEdit} onDelete={onDelete} />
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
