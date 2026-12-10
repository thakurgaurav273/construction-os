'use client';

import React, { useMemo } from 'react';
import { DataSheet, type DataSheetCell, type DataSheetCellError, type DataSheetRowHeader } from '@/components/shared/data-sheet/DataSheet';
import { keyColumn, numberColumn, type SheetColumn } from '@/components/shared/data-sheet/columns';
import type { PriceIndexSeries } from '../../escalation-types';
import { formatMonth } from '../../utils/format';
import { cellKey } from './PriceIndexGrid';
import { PriceIndexSeriesHeader } from './PriceIndexSeriesHeader';

/** One month: each series' value by series id, null where nothing is entered. */
type MonthRow = Record<string, number | null>;

const HEADER_HEIGHT = 56;

interface PriceIndexSheetProps {
  series: PriceIndexSeries[];
  months: string[];
  saved: Map<string, number>;
  drafts: Record<string, string>;
  canManage: boolean;
  onChange: (key: string, value: string) => void;
  onEdit: (series: PriceIndexSeries) => void;
  onDelete: (series: PriceIndexSeries) => void;
}

/** The index table as a sheet: months down the side, a column per series, so a block copied from the published tables pastes in. */
export function PriceIndexSheet({ series, months, saved, drafts, canManage, onChange, onEdit, onDelete }: PriceIndexSheetProps): React.ReactElement {
  const rows = useMemo((): MonthRow[] => months.map((month) => Object.fromEntries(series.map((entry) => {
    const key = cellKey(entry.id, month);
    const draft = drafts[key];
    if (draft === undefined) return [entry.id, saved.get(key) ?? null];
    const value = Number(draft.replace(/,/g, ''));
    return [entry.id, draft.trim() === '' || !Number.isFinite(value) ? null : value];
  }))), [months, series, saved, drafts]);

  const columns = useMemo((): SheetColumn<MonthRow>[] => series.map((entry) => ({
    ...keyColumn<MonthRow, string>(entry.id, numberColumn),
    title: <PriceIndexSeriesHeader series={entry} canManage={canManage} onEdit={onEdit} onDelete={onDelete} />,
    basis: 170,
    minWidth: 150,
  })), [series, canManage, onEdit, onDelete]);

  const rowHeader = useMemo((): DataSheetRowHeader => ({ title: 'Month', label: (rowIndex) => formatMonth(months[rowIndex]) }), [months]);

  const { changedCells, errors } = useMemo(() => {
    const changed: DataSheetCell[] = [];
    const invalid: DataSheetCellError[] = [];
    months.forEach((month, rowIndex) => series.forEach((entry) => {
      const draft = drafts[cellKey(entry.id, month)];
      if (draft === undefined) return;
      changed.push({ rowIndex, columnId: entry.id });
      const value = rows[rowIndex][entry.id];
      if (value !== null && value <= 0) invalid.push({ rowIndex, columnId: entry.id, message: `${entry.name} must be a positive index, e.g. 142.3` });
    }));
    return { changedCells: changed, errors: invalid };
  }, [months, series, drafts, rows]);

  function changeRows(next: MonthRow[]): void {
    next.forEach((row, rowIndex) => series.forEach((entry) => {
      const value = row[entry.id] ?? null;
      if (value !== rows[rowIndex]?.[entry.id]) onChange(cellKey(entry.id, months[rowIndex]), value === null ? '' : String(value));
    }));
  }

  return (
    <DataSheet<MonthRow>
      label="Price indices"
      value={rows}
      columns={columns}
      onChange={changeRows}
      readOnly={!canManage}
      rowHeader={rowHeader}
      headerHeight={HEADER_HEIGHT}
      changedCells={changedCells}
      errors={errors}
      height={HEADER_HEIGHT + 36 * 12 + 2}
    />
  );
}
