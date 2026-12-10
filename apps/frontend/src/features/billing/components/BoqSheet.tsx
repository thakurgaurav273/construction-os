'use client';

import React, { useMemo } from 'react';
import type { FieldErrors } from 'react-hook-form';
import { DataSheet, type DataSheetCellError } from '@/components/shared/data-sheet/DataSheet';
import {
  checkboxColumn, computedColumn, keyColumn, numberOrZeroColumn, stringColumn, type SheetColumn, type SheetPinnedColumn,
} from '@/components/shared/data-sheet/columns';
import { formatAmount } from '../utils/format';
import type { BoqFormValues, BoqItemFormValues } from '../validation/boq.schema';

type Row = BoqItemFormValues;

const FIELDS = ['itemNo', 'rateCode', 'description', 'unit', 'quantity', 'rate'] as const;
/** Non-schedule (NS) codes are items outside the rate schedule, which is what "extra item" means here. */
const isNonScheduleCode = (code: string): boolean => /^ns/i.test(code);

/** Columns in the order the BOQ is usually kept in Excel, so a copied block pastes straight in. */
const COLUMNS: SheetColumn<Row>[] = [
  { ...keyColumn<Row, 'itemNo'>('itemNo', stringColumn), title: 'Item no.', basis: 90, grow: 0, minWidth: 80 },
  {
    ...keyColumn<Row, 'rateCode'>('rateCode', stringColumn),
    title: 'Code',
    basis: 110,
    grow: 0,
    minWidth: 90,
    pasteValue: ({ rowData, value }) => ({ ...rowData, rateCode: value.trim(), isExtra: rowData.isExtra || isNonScheduleCode(value.trim()) }),
  },
  { ...keyColumn<Row, 'description'>('description', stringColumn), title: 'Description', basis: 360, grow: 4, minWidth: 240 },
  { ...keyColumn<Row, 'unit'>('unit', stringColumn), title: 'Unit', basis: 80, grow: 0, minWidth: 70 },
  { ...keyColumn<Row, 'quantity'>('quantity', numberOrZeroColumn), title: 'BOQ qty', basis: 120, grow: 0, minWidth: 100 },
  { ...keyColumn<Row, 'rate'>('rate', numberOrZeroColumn), title: 'Rate (₹)', basis: 120, grow: 0, minWidth: 100 },
  { ...keyColumn<Row, 'isExtra'>('isExtra', checkboxColumn), title: 'Extra', basis: 64, grow: 0, minWidth: 64 },
];

const AMOUNT = computedColumn<Row>((row) => ({ text: formatAmount((Number(row.quantity) || 0) * (Number(row.rate) || 0)) }), { id: 'amount', title: 'Amount' });
const PINNED: SheetPinnedColumn<Row> = { title: AMOUNT.title, component: AMOUNT.component, basis: 150, grow: 0, shrink: 0, minWidth: 150 };

interface BoqSheetProps {
  rows: Row[];
  errors: FieldErrors<BoqFormValues>;
  onChange: (rows: Row[]) => void;
  createRow: () => Row;
}

/** The BOQ as a sheet for wide screens. Validation stays with the form's schema; this only edits rows. */
export function BoqSheet({ rows, errors, onChange, createRow }: BoqSheetProps): React.ReactElement {
  const itemErrors = errors.items;
  const cellErrors = useMemo((): DataSheetCellError[] => rows.flatMap((_, rowIndex) => FIELDS.flatMap((field) => {
    const message = itemErrors?.[rowIndex]?.[field]?.message;
    return message ? [{ rowIndex, columnId: field, message }] : [];
  })), [rows, itemErrors]);

  return (
    <DataSheet<Row>
      label="Bill of quantities"
      value={rows}
      columns={COLUMNS}
      pinnedColumn={PINNED}
      onChange={onChange}
      createRow={createRow}
      duplicateRow={({ id: _id, ...row }) => row}
      errors={cellErrors}
      height={560}
      addRowLabel="Add line"
    />
  );
}
