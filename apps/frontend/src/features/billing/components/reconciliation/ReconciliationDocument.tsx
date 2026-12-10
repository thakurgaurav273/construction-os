import React from 'react';
import type { Reconciliation } from '../../reconciliation-types';
import { formatAmount, formatQuantity } from '../../utils/format';
import { STATUS_LABELS } from './ReconciliationStatusBadge';

const cell = 'border border-neutral-300 px-2 py-1';
const number = `${cell} text-right tabular-nums`;

const asOfLabel = (asOf: string | null): string => (asOf
  ? `As at ${new Date(`${asOf}T00:00:00Z`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })}`
  : 'To date');

const signed = (value: number): string => `${value > 0 ? '+' : ''}${formatQuantity(value)}`;

interface ReconciliationDocumentProps {
  statement: Reconciliation;
  organizationName: string;
  logoUrl: string | null;
}

/** The statement as it goes to the client or auditor: summary by material, item-wise working, client-supplied account. */
export function ReconciliationDocument({ statement, organizationName, logoUrl }: ReconciliationDocumentProps): React.ReactElement {
  const supplied = statement.materials.filter((material) => material.clientSupply);
  const isClient = statement.contract.direction === 'CLIENT';
  return (
    <article className="min-w-[760px] space-y-6 p-6 text-neutral-900 print:min-w-0 print:p-0">
      <header className="flex items-start justify-between gap-6 border-b border-neutral-300 pb-4">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- the organization's own logo URL from storage */}
          {logoUrl && <img src={logoUrl} alt="" className="h-10 w-auto" />}
          <div>
            <p className="text-base font-semibold">{organizationName}</p>
            <p className="text-xs text-neutral-500">{statement.project.name}</p>
          </div>
        </div>
        <div className="text-right">
          <h2 className="text-lg font-semibold">Material reconciliation</h2>
          <p className="text-xs text-neutral-600">{statement.contract.code} · {asOfLabel(statement.asOf)}</p>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
        <div className="flex gap-2"><dt className="text-neutral-500">Contract</dt><dd className="font-medium">{statement.contract.title}</dd></div>
        <div className="flex gap-2"><dt className="text-neutral-500">{isClient ? 'Client' : 'Subcontractor'}</dt><dd className="font-medium">{statement.partyName ?? '-'}</dd></div>
        {statement.contract.reference && <div className="flex gap-2"><dt className="text-neutral-500">Agreement</dt><dd>{statement.contract.reference}</dd></div>}
        <div className="flex gap-2">
          <dt className="text-neutral-500">Actual</dt>
          <dd>{statement.issueScope === 'PROJECT' ? 'All store issues to the project, less returns' : 'Store issues to this subcontractor, less returns'}</dd>
        </div>
      </dl>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">A. Theoretical against actual consumption</h3>
        <table className="w-full border-collapse text-xs">
          <thead className="bg-neutral-100">
            <tr>
              <th className={`${cell} text-left`}>Material</th>
              <th className={cell}>Unit</th>
              <th className={cell}>Theoretical</th>
              <th className={cell}>Allowed with wastage</th>
              <th className={cell}>Issued</th>
              <th className={cell}>Returned</th>
              <th className={cell}>Actual</th>
              <th className={cell}>Variance</th>
              <th className={cell}>Excess</th>
              <th className={`${cell} text-left`}>Status</th>
            </tr>
          </thead>
          <tbody>
            {statement.materials.map((material) => (
              <tr key={material.materialId}>
                <td className={cell}>{material.name}</td>
                <td className={`${cell} text-center`}>{material.unit}</td>
                <td className={number}>{formatQuantity(material.theoretical)}</td>
                <td className={number}>{formatQuantity(material.allowance)}</td>
                <td className={number}>{formatQuantity(material.issued)}</td>
                <td className={number}>{formatQuantity(material.returned)}</td>
                <td className={number}>{formatQuantity(material.actual)}</td>
                <td className={number}>
                  {signed(material.variance)}{material.variancePercent !== null && <span className="text-neutral-500"> ({signed(material.variancePercent)}%)</span>}
                </td>
                <td className={number}>{material.excess > 0 ? formatQuantity(material.excess) : '-'}</td>
                <td className={cell}>{STATUS_LABELS[material.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[11px] text-neutral-500">
          Theoretical consumption comes from RA bills certified for periods ending {statement.asOf ? 'by this date' : 'to date'}. Material issued for work not yet certified shows as excess until its bill is certified.
        </p>
        {statement.totals.certifiedItemsWithoutNorms > 0 && (
          <p className="text-[11px] text-neutral-500">
            {statement.totals.certifiedItemsWithoutNorms} certified BOQ {statement.totals.certifiedItemsWithoutNorms === 1 ? 'item has' : 'items have'} no norm and {statement.totals.certifiedItemsWithoutNorms === 1 ? 'is' : 'are'} not counted.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-sm font-semibold">B. Theoretical consumption by BOQ item</h3>
        {statement.materials.filter((material) => material.breakdown.length > 0).map((material) => (
          <table key={material.materialId} className="w-full break-inside-avoid border-collapse text-xs">
            <thead className="bg-neutral-100">
              <tr><th colSpan={6} className={`${cell} text-left`}>{material.name} ({material.unit})</th></tr>
              <tr>
                <th className={`${cell} text-left`}>Item</th>
                <th className={`${cell} w-[40%] text-left`}>Description</th>
                <th className={cell}>Certified</th>
                <th className={cell}>Norm per unit</th>
                <th className={cell}>Theoretical</th>
                <th className={cell}>Allowed</th>
              </tr>
            </thead>
            <tbody>
              {material.breakdown.map((row) => (
                <tr key={row.itemNo}>
                  <td className={cell}>{row.itemNo}</td>
                  <td className={cell}>{row.description}</td>
                  <td className={number}>{formatQuantity(row.certifiedQuantity)} {row.itemUnit}</td>
                  <td className={number}>{formatQuantity(row.quantityPerUnit)}{row.wastagePercent > 0 ? ` +${row.wastagePercent}%` : ''}</td>
                  <td className={number}>{formatQuantity(row.theoretical)}</td>
                  <td className={number}>{formatQuantity(row.allowance)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className={cell} colSpan={4}>Total</td>
                <td className={number}>{formatQuantity(material.theoretical)}</td>
                <td className={number}>{formatQuantity(material.allowance)}</td>
              </tr>
            </tbody>
          </table>
        ))}
      </section>

      {supplied.length > 0 && (
        <section className="space-y-2 break-inside-avoid">
          <h3 className="text-sm font-semibold">C. Client-supplied material account</h3>
          <table className="w-full border-collapse text-xs">
            <thead className="bg-neutral-100">
              <tr>
                <th className={`${cell} text-left`}>Material</th>
                <th className={cell}>Received</th>
                <th className={cell}>Returned to client</th>
                <th className={cell}>Consumed</th>
                <th className={cell}>In our stores</th>
                <th className={cell}>Excess over allowed</th>
                <th className={cell}>Penal rate</th>
                <th className={cell}>Penal recovery</th>
              </tr>
            </thead>
            <tbody>
              {supplied.map((material) => material.clientSupply && (
                <tr key={material.materialId}>
                  <td className={cell}>{material.name} ({material.unit})</td>
                  <td className={number}>{formatQuantity(material.clientSupply.received)}</td>
                  <td className={number}>{formatQuantity(material.clientSupply.returnedToClient)}</td>
                  <td className={number}>{formatQuantity(material.actual)}</td>
                  <td className={number}>{formatQuantity(material.clientSupply.inStores)}</td>
                  <td className={number}>{material.excess > 0 ? formatQuantity(material.excess) : '-'}</td>
                  <td className={number}>{formatAmount(material.clientSupply.penalRate)}</td>
                  <td className={number}>{formatAmount(material.clientSupply.penalRecovery)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className={cell} colSpan={7}>Total penal recovery</td>
                <td className={number}>{formatAmount(statement.totals.penalRecovery)}</td>
              </tr>
            </tbody>
          </table>
          <p className="text-[11px] text-neutral-500">Material in our stores is to be used on the work or returned to the client before the final bill.</p>
        </section>
      )}

      <section className="grid grid-cols-3 gap-6 break-inside-avoid pt-10 text-xs">
        {['Prepared by', isClient ? 'Checked by (client)' : 'Checked by', isClient ? 'Accepted by' : 'Subcontractor’s acceptance'].map((role) => (
          <div key={role} className="border-t border-neutral-400 pt-1">
            <p className="font-medium">{role}</p>
            <p className="text-neutral-500">Name, signature and date</p>
          </div>
        ))}
      </section>
    </article>
  );
}
