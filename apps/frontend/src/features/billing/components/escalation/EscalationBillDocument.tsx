import React from 'react';
import type { EscalationBillDetail } from '../../escalation-types';
import { formatAmount, formatIndex, formatMonth, formatMonthRange, formatPeriod } from '../../utils/format';

const cell = 'border border-neutral-300 px-2 py-1';
const number = `${cell} text-right tabular-nums`;

interface EscalationBillDocumentProps {
  bill: EscalationBillDetail;
  organizationName: string;
  logoUrl: string | null;
}

/** The bill as it goes to the client: the work value it applies to, then each component's index working. */
export function EscalationBillDocument({ bill, organizationName, logoUrl }: EscalationBillDocumentProps): React.ReactElement {
  const isClient = bill.contract.direction === 'CLIENT';
  return (
    <article className="min-w-[760px] space-y-6 p-6 text-neutral-900 print:min-w-0 print:p-0">
      <header className="flex items-start justify-between gap-6 border-b border-neutral-300 pb-4">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- the organization's own logo URL from storage */}
          {logoUrl && <img src={logoUrl} alt="" className="h-10 w-auto" />}
          <div>
            <p className="text-base font-semibold">{organizationName}</p>
            <p className="text-xs text-neutral-500">{bill.project.name}</p>
          </div>
        </div>
        <div className="text-right">
          <h2 className="text-lg font-semibold">Price escalation bill {bill.code}</h2>
          <p className="text-xs text-neutral-600">{bill.clauseName} · {formatMonthRange(bill.periodFrom, bill.periodTo)}</p>
          {bill.status === 'DRAFT' && <p className="mt-1 text-xs font-medium uppercase tracking-wide text-amber-700">Draft</p>}
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-xs">
        <div className="flex gap-2"><dt className="text-neutral-500">Contract</dt><dd className="font-medium">{bill.contract.code} · {bill.contract.title}</dd></div>
        <div className="flex gap-2"><dt className="text-neutral-500">{isClient ? 'Client' : 'Subcontractor'}</dt><dd className="font-medium">{bill.partyName ?? '-'}</dd></div>
        {bill.contract.reference && <div className="flex gap-2"><dt className="text-neutral-500">Agreement</dt><dd>{bill.contract.reference}</dd></div>}
        <div className="flex gap-2"><dt className="text-neutral-500">Base month</dt><dd>{formatMonth(bill.baseMonth)}</dd></div>
      </dl>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">A. Value of work done in the period (W)</h3>
        <table className="w-full border-collapse text-xs">
          <thead className="bg-neutral-100">
            <tr>
              <th className={`${cell} text-left`}>RA bill</th>
              <th className={`${cell} text-left`}>Period</th>
              <th className={cell}>Gross work done</th>
              <th className={cell}>Less extra items at market rate</th>
              <th className={cell}>Counted</th>
            </tr>
          </thead>
          <tbody>
            {bill.sources.map((source) => (
              <tr key={source.raBillId}>
                <td className={cell}>{source.code}</td>
                <td className={cell}>{formatPeriod(source.periodFrom, source.periodTo)}</td>
                <td className={number}>{formatAmount(source.grossAmount)}</td>
                <td className={number}>{source.excludedAmount > 0 ? formatAmount(source.excludedAmount) : '-'}</td>
                <td className={number}>{formatAmount(source.grossAmount - source.excludedAmount)}</td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td className={cell} colSpan={2}>W</td>
              <td className={number}>{formatAmount(bill.grossWorkDone)}</td>
              <td className={number}>{bill.excludedAmount > 0 ? formatAmount(bill.excludedAmount) : '-'}</td>
              <td className={number}>{formatAmount(bill.workDoneValue)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">B. Escalation by component: V = W × X% × (Iₜ − I₀) ÷ I₀</h3>
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full border-collapse text-xs">
            <thead className="bg-neutral-100">
              <tr>
                <th className={`${cell} text-left`}>Component</th>
                <th className={`${cell} text-left`}>Index</th>
                <th className={cell}>X %</th>
                <th className={cell}>I₀ ({formatMonth(bill.baseMonth)})</th>
                <th className={cell}>Monthly indices</th>
                <th className={cell}>Iₜ (average)</th>
                <th className={cell}>Change</th>
                <th className={cell}>V</th>
              </tr>
            </thead>
            <tbody>
              {bill.lines.map((line) => (
                <tr key={line.name}>
                  <td className={cell}>{line.name}</td>
                  <td className={cell}>{line.seriesName}</td>
                  <td className={number}>{line.sharePercent}</td>
                  <td className={number}>{formatIndex(line.baseIndex)}</td>
                  <td className={`${cell} text-[10px] leading-snug`}>
                    {line.monthlyIndices.map((entry) => `${formatMonth(entry.month)}: ${formatIndex(entry.value)}`).join(' · ')}
                  </td>
                  <td className={number}>{formatIndex(line.currentIndex)}</td>
                  <td className={number}>{line.changePercent > 0 ? '+' : ''}{line.changePercent.toFixed(2)}%</td>
                  <td className={number}>{formatAmount(line.amount)}</td>
                </tr>
              ))}
              <tr className="font-semibold">
                <td className={cell} colSpan={7}>{bill.totalAmount < 0 ? 'Total recoverable from the contractor' : 'Total escalation payable'}</td>
                <td className={number}>{formatAmount(bill.totalAmount)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-[11px] text-neutral-500">
          Iₜ is the average of the indices for the months of the period. Extra items paid at market rates carry no escalation.
        </p>
      </section>

      <section className="grid grid-cols-3 gap-6 break-inside-avoid pt-10 text-xs">
        {[
          { role: 'Prepared by', name: bill.preparedBy },
          { role: isClient ? 'Checked by (client)' : 'Checked and finalised by', name: bill.finalisedBy },
          { role: isClient ? 'Accepted by' : 'Subcontractor’s acceptance', name: null },
        ].map((signature) => (
          <div key={signature.role} className="border-t border-neutral-400 pt-1">
            <p className="font-medium">{signature.role}</p>
            <p className="text-neutral-500">{signature.name ?? 'Name, signature and date'}</p>
          </div>
        ))}
      </section>
    </article>
  );
}
