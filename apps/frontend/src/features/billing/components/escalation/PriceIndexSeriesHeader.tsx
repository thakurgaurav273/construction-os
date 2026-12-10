'use client';

import React from 'react';
import { MoreHorizontal } from 'lucide-react';
import { Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@sitepilot/ui';
import type { PriceIndexSeries } from '../../escalation-types';

const SOURCE_LABELS: Record<PriceIndexSeries['source'], string> = { WPI: 'WPI', CPI_IW: 'CPI-IW', RBI: 'RBI', STATE: 'State', OTHER: 'Other' };

interface PriceIndexSeriesHeaderProps {
  series: PriceIndexSeries;
  canManage: boolean;
  onEdit: (series: PriceIndexSeries) => void;
  onDelete: (series: PriceIndexSeries) => void;
}

/** A series' column heading: its name and source, with edit and delete for those who manage indices. */
export function PriceIndexSeriesHeader({ series, canManage, onEdit, onDelete }: PriceIndexSeriesHeaderProps): React.ReactElement {
  return (
    <div className="flex w-full items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate text-foreground">{series.name}</p>
        <Badge variant="outline" className="mt-0.5 px-1.5 py-0 text-[10px]">{SOURCE_LABELS[series.source]}</Badge>
      </div>
      {canManage && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" aria-label={`Actions for ${series.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => onEdit(series)}>Edit</DropdownMenuItem>
            <DropdownMenuItem
              disabled={series.usedByContracts > 0}
              className="text-destructive focus:text-destructive"
              onClick={() => onDelete(series)}
            >
              {series.usedByContracts > 0 ? `Used by ${series.usedByContracts} ${series.usedByContracts === 1 ? 'contract' : 'contracts'}` : 'Delete'}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
