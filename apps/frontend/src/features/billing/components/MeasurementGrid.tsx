'use client';

import React, { useMemo } from 'react';
import type { FieldErrors } from 'react-hook-form';
import { DataSheet, type DataSheetCellError } from '@/components/shared/data-sheet/DataSheet';
import {
  checkboxColumn, computedColumn, keyColumn, numberColumn, selectColumn, stringColumn,
  type SheetColumn, type SheetPinnedColumn, type SheetSelectOption,
} from '@/components/shared/data-sheet/columns';
import { MEASUREMENT_TYPES } from '../constants';
import type { MeasurementType } from '../types';
import { formatQuantity } from '../utils/format';
import { previewMeasurement } from '../utils/measurement';
import type { MeasurementRowValues, MeasurementsFormValues } from '../validation/ra-bill.schema';

type Row = MeasurementRowValues;

const ALIASES: Record<MeasurementType, string[]> = {
  DIMENSIONS: ['dimensions', 'lbh', 'l x b x h', 'nos x l x b x h', 'measured'],
  STEEL: ['steel', 'bar', 'bars', 'rebar', 'reinforcement', 'kg', 'bbs'],
  DIRECT: ['direct', 'qty', 'lump sum', 'ls', 'count'],
};
const TYPE_OPTIONS: SheetSelectOption<MeasurementType>[] = MEASUREMENT_TYPES.map((type) => ({ value: type.value, label: type.label, aliases: ALIASES[type.value] }));
const FIELDS = ['description', 'nos', 'length', 'breadth', 'height', 'unitWeight', 'quantity'] as const;

interface MeasurementGridProps {
  label: string;
  rows: Row[];
  unit: string;
  /** The item's usual type: its columns are always shown, and new and pasted rows start as it. */
  defaultType: MeasurementType;
  readOnly: boolean;
  errors: FieldErrors<MeasurementsFormValues>;
  onChange: (rows: Row[]) => void;
  createRow: () => Row;
}

/**
 * The measurement book as a sheet. Only the columns the rows need are shown (L × B × H, or a bar schedule for steel),
 * so a block copied from an Excel measurement book pastes into the right columns. Rows pasted past the end start as
 * `defaultType`; a cell that doesn't apply to its row's type is locked.
 */
export function MeasurementGrid({ label, rows, unit, defaultType, readOnly, errors, onChange, createRow }: MeasurementGridProps): React.ReactElement {
  const typesKey = [...new Set([defaultType, ...rows.map((row) => row.type)])].sort().join(',');

  const columns = useMemo((): SheetColumn<Row>[] => {
    const types = new Set(typesKey.split(','));
    // Rows a paste is about to create aren't in the grid yet, so they are judged as the default type.
    const typeOf = (row: Row | undefined): MeasurementType => row?.type ?? defaultType;
    const number = (key: 'nos' | 'length' | 'breadth' | 'height' | 'unitWeight' | 'quantity', title: string, appliesTo: MeasurementType[], basis = 80): SheetColumn<Row> => ({
      ...keyColumn<Row, typeof key>(key, numberColumn),
      title,
      basis,
      minWidth: basis,
      disabled: ({ rowData }) => !appliesTo.includes(typeOf(rowData)),
    });

    const sheet: SheetColumn<Row>[] = [
      { ...keyColumn<Row, 'description'>('description', stringColumn), title: 'Description', basis: 220, grow: 3, minWidth: 180 },
    ];
    if (types.has('DIMENSIONS') || types.has('STEEL')) {
      sheet.push(number('nos', 'Nos', ['DIMENSIONS', 'STEEL'], 64));
      sheet.push(number('length', types.has('DIMENSIONS') ? 'L (m)' : 'Cut length (m)', ['DIMENSIONS', 'STEEL'], types.has('DIMENSIONS') ? 80 : 120));
    }
    if (types.has('DIMENSIONS')) {
      sheet.push(number('breadth', 'B (m)', ['DIMENSIONS']));
      sheet.push(number('height', 'H (m)', ['DIMENSIONS']));
    }
    if (types.has('STEEL')) sheet.push(number('unitWeight', 'kg/m', ['STEEL']));
    if (types.has('DIRECT')) sheet.push(number('quantity', 'Quantity', ['DIRECT'], 90));
    sheet.push(
      { ...keyColumn<Row, 'type'>('type', selectColumn(TYPE_OPTIONS)), title: 'Measured as', basis: 150 },
      { ...keyColumn<Row, 'isDeduction'>('isDeduction', checkboxColumn), title: 'Deduct', basis: 64, minWidth: 64, grow: 0 },
    );
    return sheet;
  }, [typesKey, defaultType]);

  const result = useMemo((): SheetPinnedColumn<Row> => {
    const column = computedColumn<Row>((row) => {
      const quantity = previewMeasurement(row);
      return { text: formatQuantity(quantity), negative: quantity < 0 };
    }, { id: 'result', title: unit });
    return { title: column.title, component: column.component, basis: 110, grow: 0, shrink: 0, minWidth: 110 };
  }, [unit]);

  const rowErrors = errors.rows;
  const cellErrors = useMemo((): DataSheetCellError[] => rows.flatMap((_, rowIndex) => FIELDS.flatMap((field) => {
    const message = rowErrors?.[rowIndex]?.[field]?.message;
    return message ? [{ rowIndex, columnId: field, message }] : [];
  })), [rows, rowErrors]);

  return (
    <DataSheet<Row>
      label={label}
      value={rows}
      columns={columns}
      pinnedColumn={result}
      onChange={onChange}
      createRow={createRow}
      readOnly={readOnly}
      errors={cellErrors}
      height="fill"
      emptyMessage="No measurements on this bill for this item."
    />
  );
}
