'use client';

import 'react-datasheet-grid/dist/style.css';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DataSheetGrid, type AddRowsComponentProps, type Column, type SimpleColumn } from 'react-datasheet-grid';
import { Plus } from 'lucide-react';
import { Button, cn } from '@sitepilot/ui';

export interface DataSheetCell {
  rowIndex: number;
  /** The column's `id` (keyColumn sets it to the field name). */
  columnId: string;
}

export interface DataSheetCellError extends DataSheetCell {
  message: string;
}

export interface DataSheetRowHeader {
  title: string;
  /** What the row is, e.g. its month; shown in place of the row number and kept in view while scrolling. */
  label: (rowIndex: number) => string;
  width?: number;
}

interface DataSheetProps<T> {
  /** Names the grid for screen readers, e.g. "Measurements for item 3.2". */
  label: string;
  value: T[];
  columns: Column<T>[];
  /** Stays in view at the right edge while the other columns scroll, e.g. a row total. Not editable. */
  pinnedColumn?: SimpleColumn<T>;
  onChange?: (rows: T[]) => void;
  /** A blank row, used by "Add row", Shift+Enter and pasting past the last row. */
  createRow?: () => T;
  /** The copy made by "Duplicate row" and Ctrl+D; drop anything that identifies the original, such as a database id. */
  duplicateRow?: (row: T) => T;
  readOnly?: boolean;
  errors?: DataSheetCellError[];
  /** Cells edited but not saved yet, tinted so they stand out. */
  changedCells?: DataSheetCell[];
  /** Replaces the row numbers with a label per row. */
  rowHeader?: DataSheetRowHeader;
  /** Taller headers fit a second line or a menu, e.g. a series name with its source. */
  headerHeight?: number;
  /** A pixel cap, or "fill" to take the height of the parent (which must give it one, e.g. flex-1 min-h-0). */
  height?: number | 'fill';
  addRowLabel?: string;
  emptyMessage?: string;
}

const ROW_HEIGHT = 36;
const HEADER_HEIGHT = 36;
const MAX_ERRORS_LISTED = 5;
/** The Add row button sits inside the grid's own box, under the rows. */
const ADD_ROW_SPACE = 44;
const NOTES_GAP = 8;

// The grid's own colours are plain CSS variables; these point them at the design tokens so it follows light and dark.
const THEME = cn(
  '[--dsg-border-color:hsl(var(--border))] [--dsg-cell-background-color:hsl(var(--background))]',
  '[--dsg-cell-disabled-background-color:hsl(var(--muted)/0.5)] [--dsg-header-text-color:hsl(var(--muted-foreground))]',
  '[--dsg-header-active-text-color:hsl(var(--foreground))] [--dsg-selection-border-color:hsl(var(--ring))]',
  '[--dsg-selection-background-color:hsl(var(--ring)/0.06)] [--dsg-selection-disabled-border-color:hsl(var(--muted-foreground))]',
  '[--dsg-selection-disabled-background-color:hsl(var(--muted)/0.6)] [--dsg-scroll-shadow-color:hsl(var(--foreground)/0.12)]',
  'text-sm [&_.dsg-input]:text-sm [&_.dsg-container]:rounded-lg [&_.dsg-container]:border [&_.dsg-container]:bg-background [&_.dsg-container]:text-foreground',
  '[&_.dsg-cell-header]:bg-muted [&_.dsg-cell-header]:text-xs [&_.dsg-cell-header]:font-medium',
  '[&_.dsg-cell-error]:bg-destructive/10 [&_.dsg-cell-error]:shadow-[inset_0_0_0_1px_hsl(var(--destructive))] [&_.dsg-cell-changed]:bg-primary/5',
  '[&_.dsg-context-menu]:rounded-md [&_.dsg-context-menu]:border [&_.dsg-context-menu]:bg-popover [&_.dsg-context-menu]:text-popover-foreground',
  '[&_.dsg-context-menu]:shadow-md [&_.dsg-context-menu-item:hover]:bg-muted',
);

/**
 * For a dialog or drawer holding a sheet (pass as `onEscapeKeyDown`): while a cell is active, Escape belongs to the
 * sheet, stepping out of editing and then out of the cell, so it never closes the panel and drops unsaved rows.
 */
export function keepEscapeInSheet(event: KeyboardEvent): void {
  if (document.querySelector('[data-sheet-active]')) event.preventDefault();
}

/**
 * A spreadsheet-style editor: arrow keys, type to edit, copy and paste blocks to and from Excel or Google Sheets,
 * drag to fill, and right-click for rows. Rows stay typed objects, so callers validate them with their own schemas
 * before anything is saved. Desktop only; phones should get a card list instead.
 */
export function DataSheet<T>({
  label, value, columns, pinnedColumn, onChange, createRow, duplicateRow, readOnly = false, errors = [], changedCells = [], rowHeader, headerHeight = HEADER_HEIGHT, height = 480, addRowLabel = 'Add row', emptyMessage,
}: DataSheetProps<T>): React.ReactElement {
  const areaRef = useRef<HTMLDivElement>(null);
  const notesRef = useRef<HTMLDivElement>(null);
  const [hasActiveCell, setHasActiveCell] = useState(false);
  // In "fill" mode the grid gets whatever height the area has left after the notes under it, so they stay beside it.
  const [fillHeight, setFillHeight] = useState<number | null>(null);
  const showsEmptyMessage = readOnly && value.length === 0 && !!emptyMessage;
  useEffect(() => {
    const area = areaRef.current;
    const notes = notesRef.current;
    if (height !== 'fill' || !area || !notes) return;
    const measure = (): void => setFillHeight(Math.max(area.clientHeight - notes.offsetHeight - NOTES_GAP, headerHeight + ROW_HEIGHT * 3));
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    observer.observe(notes);
    return () => observer.disconnect();
  }, [height, showsEmptyMessage, headerHeight]);

  const sheetColumns = useMemo(() => (readOnly ? columns.map((column) => ({ ...column, disabled: true })) : columns), [columns, readOnly]);
  const errorCells = useMemo(() => new Set(errors.map((error) => `${error.rowIndex}:${error.columnId}`)), [errors]);
  const changed = useMemo(() => new Set(changedCells.map((cell) => `${cell.rowIndex}:${cell.columnId}`)), [changedCells]);
  const cellClassName = useCallback(({ rowIndex, columnId }: { rowIndex: number; columnId?: string }) => {
    if (!columnId) return undefined;
    if (errorCells.has(`${rowIndex}:${columnId}`)) return 'dsg-cell-error';
    return changed.has(`${rowIndex}:${columnId}`) ? 'dsg-cell-changed' : undefined;
  }, [errorCells, changed]);
  const gutterColumn = useMemo((): SimpleColumn<T> | undefined => {
    if (!rowHeader) return undefined;
    const width = rowHeader.width ?? 110;
    function RowHeaderCell({ rowIndex }: { rowIndex: number }): React.ReactElement {
      return <span className="w-full truncate px-3 text-left font-medium text-foreground">{rowHeader?.label(rowIndex)}</span>;
    }
    return { title: rowHeader.title, component: RowHeaderCell, basis: width, minWidth: width, grow: 0, shrink: 0 };
  }, [rowHeader]);
  const AddRow = useCallback(({ addRows }: AddRowsComponentProps) => (
    <div className="pt-2">
      <Button type="button" variant="outline" size="sm" onClick={() => addRows(1)}><Plus className="mr-1 h-3.5 w-3.5" /> {addRowLabel}</Button>
    </div>
  ), [addRowLabel]);

  const columnTitle = (columnId: string): string | null => {
    const title = columns.find((column) => column.id === columnId)?.title;
    return typeof title === 'string' ? title : null;
  };

  if (showsEmptyMessage) {
    return <p className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>;
  }

  const grid = (
    <DataSheetGrid<T>
      className={THEME}
      value={value}
      onChange={(rows) => onChange?.(rows)}
      columns={sheetColumns}
      stickyRightColumn={pinnedColumn}
      gutterColumn={gutterColumn}
      createRow={createRow}
      duplicateRow={duplicateRow ? ({ rowData }) => duplicateRow(rowData) : undefined}
      lockRows={readOnly || !createRow}
      disableContextMenu={readOnly}
      disableExpandSelection={readOnly}
      addRowsComponent={readOnly ? false : AddRow}
      cellClassName={cellClassName}
      onActiveCellChange={({ cell }) => setHasActiveCell(cell !== null)}
      rowHeight={ROW_HEIGHT}
      headerRowHeight={headerHeight}
      height={height === 'fill' ? (fillHeight ?? headerHeight + ROW_HEIGHT * 6) - (readOnly ? 0 : ADD_ROW_SPACE) : height}
    />
  );

  return (
    <div
      ref={areaRef}
      role="group"
      aria-label={label}
      data-sheet-active={hasActiveCell || undefined}
      className={cn('flex flex-col gap-2', height === 'fill' && 'min-h-0 flex-1')}
      // Enter inside a cell must move through the grid, never submit the surrounding form.
      onKeyDown={(event) => { if (event.key === 'Enter' && event.target instanceof HTMLInputElement) event.preventDefault(); }}
    >
      {grid}
      <div ref={notesRef} className="space-y-2">
        {errors.length > 0 && (
          <ul role="alert" className="space-y-0.5 text-xs text-destructive">
            {errors.slice(0, MAX_ERRORS_LISTED).map((error) => (
              <li key={`${error.rowIndex}:${error.columnId}`}>
                {rowHeader ? rowHeader.label(error.rowIndex) : `Row ${error.rowIndex + 1}`}{columnTitle(error.columnId) ? `, ${columnTitle(error.columnId)}` : ''}: {error.message}
              </li>
            ))}
            {errors.length > MAX_ERRORS_LISTED && <li>and {errors.length - MAX_ERRORS_LISTED} more, highlighted in the sheet</li>}
          </ul>
        )}
        {!readOnly && (
          <p className="text-xs text-muted-foreground">
            {createRow
              ? 'Paste rows straight from Excel or Google Sheets. Type to edit, Enter to confirm, drag the corner to fill down, right-click to insert or delete rows.'
              : 'Paste a block straight from Excel or Google Sheets. Type to edit, Enter to confirm, Delete to clear, drag the corner to fill down.'}
          </p>
        )}
      </div>
    </div>
  );
}
