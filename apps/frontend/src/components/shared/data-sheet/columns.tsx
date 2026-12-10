'use client';

import React, { useLayoutEffect, useRef } from 'react';
import { createTextColumn, type CellProps, type Column } from 'react-datasheet-grid';
import { cn } from '@sitepilot/ui';

// Features build sheets from these, never from the grid library directly (enforced by ESLint), so it can be replaced here alone.
export { checkboxColumn, keyColumn } from 'react-datasheet-grid';
export type { Column as SheetColumn, SimpleColumn as SheetPinnedColumn } from 'react-datasheet-grid';

const NUMBER_FORMAT = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 4 });

/** Reads numbers the way they arrive from Excel and Google Sheets: "1,250.5", " 12 " and "₹ 3,400" all parse. */
export function parseSheetNumber(value: string): number | null {
  const cleaned = value.replace(/[,\s₹]/g, '');
  if (cleaned === '') return null;
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : null;
}

/** A number cell, shown with Indian digit grouping and copied out as a plain number. */
export const numberColumn = createTextColumn<number | null>({
  alignRight: true,
  formatBlurredInput: (value) => (value === null || value === undefined ? '' : NUMBER_FORMAT.format(value)),
  formatInputOnFocus: (value) => (value === null || value === undefined ? '' : String(value)),
  formatForCopy: (value) => (value === null || value === undefined ? '' : String(value)),
  parseUserInput: parseSheetNumber,
  parsePastedValue: parseSheetNumber,
});

/** A number cell that is never empty: cleared or unreadable input becomes 0, as for BOQ quantities and rates. */
export const numberOrZeroColumn = createTextColumn<number>({
  alignRight: true,
  deletedValue: 0,
  formatBlurredInput: (value) => NUMBER_FORMAT.format(value ?? 0),
  formatInputOnFocus: (value) => String(value ?? 0),
  formatForCopy: (value) => String(value ?? 0),
  parseUserInput: (value) => parseSheetNumber(value) ?? 0,
  parsePastedValue: (value) => parseSheetNumber(value) ?? 0,
});

/** A text cell that is never null, for required text such as a description. */
export const stringColumn = createTextColumn<string>({
  deletedValue: '',
  parseUserInput: (value) => value,
  parsePastedValue: (value) => value.trim(),
  formatBlurredInput: (value) => value ?? '',
  formatInputOnFocus: (value) => value ?? '',
  formatForCopy: (value) => value ?? '',
});

export interface SheetSelectOption<V extends string> {
  value: V;
  label: string;
  /** Other words that mean this option when pasted, e.g. "rebar" for steel. */
  aliases?: string[];
}

interface SelectColumnData<V extends string> {
  options: SheetSelectOption<V>[];
}

function SelectCell<V extends string>({ rowData, setRowData, focus, disabled, stopEditing, columnData }: CellProps<V, SelectColumnData<V>>): React.ReactElement {
  const ref = useRef<HTMLSelectElement>(null);
  useLayoutEffect(() => {
    if (focus) ref.current?.focus();
    else ref.current?.blur();
  }, [focus]);

  return (
    <select
      ref={ref}
      value={rowData}
      disabled={disabled}
      tabIndex={-1}
      onChange={(event) => {
        const chosen = columnData.options.find((option) => option.value === event.target.value);
        if (chosen) setRowData(chosen.value);
        stopEditing({ nextRow: false });
      }}
      className={cn('dsg-input h-full w-full cursor-default bg-transparent', !focus && 'pointer-events-none')}
    >
      {columnData.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  );
}

/** A choice from a fixed list. Pasted text matches an option's value, label or alias, ignoring case. */
export function selectColumn<V extends string>(options: SheetSelectOption<V>[]): Partial<Column<V, SelectColumnData<V>, string>> {
  const match = (text: string): V | undefined => {
    const needle = text.trim().toLowerCase();
    return options.find((option) => [option.value, option.label, ...(option.aliases ?? [])].some((candidate) => candidate.toLowerCase() === needle))?.value;
  };
  return {
    component: SelectCell,
    columnData: { options },
    disableKeys: true,
    minWidth: 140,
    deleteValue: ({ rowData }) => rowData,
    copyValue: ({ rowData }) => options.find((option) => option.value === rowData)?.label ?? rowData,
    pasteValue: ({ rowData, value }) => match(value) ?? rowData,
    isCellEmpty: () => false,
  };
}

/** A worked-out value shown beside the inputs. It can be copied but not edited. */
export function computedColumn<T>(
  read: (row: T) => { text: string; negative?: boolean },
  column: { id: string; title: string; minWidth?: number },
): Partial<Column<T, null, string>> {
  function ComputedCell({ rowData }: CellProps<T, null>): React.ReactElement {
    const { text, negative } = read(rowData);
    return <span className={cn('w-full truncate px-2.5 text-right font-medium tabular-nums', negative && 'text-destructive')}>{text}</span>;
  }
  return {
    ...column,
    component: ComputedCell,
    disabled: true,
    copyValue: ({ rowData }) => read(rowData).text,
    isCellEmpty: () => true,
  };
}
