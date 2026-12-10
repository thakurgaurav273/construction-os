'use client';

import { useRef, useState } from 'react';
import { getProductShot, type ProductShotName } from '../product-shots';
import { ProductShot } from './ProductShot';

interface Step {
  title: string;
  who: string;
  text: string;
  record: [string, string][];
  /** The app screen for this step, shown once captured. */
  shot?: ProductShotName;
}

const STEPS: Step[] = [
  {
    title: 'Material request',
    shot: 'materials-phone',
    who: 'Site engineer',
    text: 'Raised from the site on a phone, against the project and the BOQ item it is for.',
    record: [
      ['Request', 'MR-0418'],
      ['Item', 'TMT bar Fe500D, 12 mm'],
      ['Quantity', '40 t'],
      ['For', 'Tower B, level 7 columns'],
    ],
  },
  {
    title: 'Approval',
    who: 'Project manager',
    text: 'Stock is checked first. What the site store already holds is issued; only the shortfall goes to purchase.',
    record: [
      ['In site store', '6 t, issued'],
      ['Shortfall', '34 t'],
      ['Approved by', 'R. Mehta'],
      ['Purchase request', 'PR-0233'],
    ],
  },
  {
    title: 'Purchase order',
    shot: 'purchase-orders',
    who: 'Procurement',
    text: 'The order goes to the vendor at the agreed rate, with GST worked out and the budget line it will draw from.',
    record: [
      ['Order', 'PO-2291'],
      ['Vendor', 'Shree Balaji Steels'],
      ['Rate', '₹58,400 / t + 18% GST'],
      ['Committed', '₹23,43,008'],
    ],
  },
  {
    title: 'Goods receipt',
    shot: 'deliveries',
    who: 'Store manager',
    text: 'What actually arrived is recorded at the gate. Short or rejected quantity stays on the order until it is settled.',
    record: [
      ['Receipt', 'GRN-1187'],
      ['Accepted', '33.6 t'],
      ['Short', '0.4 t, noted on PO'],
      ['Into', 'Tower B site store'],
    ],
  },
  {
    title: 'Stock and issue',
    shot: 'inventory',
    who: 'Store manager',
    text: 'Stock moves are never edited in place. Every receipt, issue, transfer and return is a line in the ledger.',
    record: [
      ['Opening', '0 t'],
      ['Received', '+33.6 t'],
      ['Issued to level 7', '−31.2 t'],
      ['Closing', '2.4 t'],
    ],
  },
  {
    title: 'Invoice and payment',
    shot: 'finance',
    who: 'Accounts',
    text: 'The vendor invoice is matched to the order and the receipt, so you pay for 33.6 t, not 34. The cost lands on Tower B.',
    record: [
      ['Invoice', 'SBS/24-25/781'],
      ['Matched to', 'PO-2291, GRN-1187'],
      ['Payable', '₹23,15,443'],
      ['Budget, steel', '81% used'],
    ],
  },
];

function isPhoneShot(name: ProductShotName): boolean {
  const image = getProductShot(name);
  return image !== null && image.height > image.width;
}

function StepRecord({ record, className }: { record: [string, string][]; className: string }) {
  return (
    <dl className={`grid grid-cols-[minmax(0,10rem)_1fr] gap-x-6 text-[0.9375rem] ${className}`}>
      {record.map(([label, value]) => (
        <div key={label} className="col-span-2 grid grid-cols-subgrid border-b border-[#2a3640] py-3 first:pt-0">
          <dt className="text-[#9aa6ae]">{label}</dt>
          <dd className="text-[#f6f7f5] mk-num">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ProcurementChain() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const move = (next: number) => {
    const i = (next + STEPS.length) % STEPS.length;
    setActive(i);
    tabs.current[i]?.focus();
  };

  const step = STEPS[active];
  const shot = step.shot && getProductShot(step.shot) ? step.shot : undefined;

  return (
    <div>
      <div
        role="tablist"
        aria-label="Steps from request to payment"
        className="relative grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 lg:grid-cols-6 lg:gap-0"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            move(active + 1);
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            move(active - 1);
          } else if (e.key === 'Home') {
            e.preventDefault();
            move(0);
          } else if (e.key === 'End') {
            e.preventDefault();
            move(STEPS.length - 1);
          }
        }}
      >
        <div aria-hidden="true" className="absolute left-0 right-0 top-[15px] hidden h-px bg-[#3d4a54] lg:block" />
        <div
          aria-hidden="true"
          className="absolute left-0 top-[15px] hidden h-px bg-[#f6f7f5] transition-[width] duration-500 ease-out lg:block"
          style={{ width: `${(active / (STEPS.length - 1)) * (100 - 100 / STEPS.length)}%` }}
        />
        {STEPS.map((s, i) => {
          const selected = i === active;
          const done = i < active;
          return (
            <button
              key={s.title}
              ref={(el) => {
                tabs.current[i] = el;
              }}
              role="tab"
              id={`chain-tab-${i}`}
              aria-selected={selected}
              aria-controls="chain-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(i)}
              className="group relative flex items-center gap-3 rounded py-2 text-left lg:flex-col lg:items-start lg:gap-4 lg:pr-4"
            >
              <span
                className={`relative z-10 flex h-[31px] w-[31px] shrink-0 items-center justify-center rounded-full border text-[0.8125rem] font-medium transition-colors mk-num ${
                  selected
                    ? 'border-[#f6f7f5] bg-[#f6f7f5] text-[var(--mk-ink)]'
                    : done
                      ? 'border-[#f6f7f5] bg-[var(--mk-ink)] text-[#f6f7f5]'
                      : 'border-[#4c5963] bg-[var(--mk-ink)] text-[#9aa6ae] group-hover:border-[#8e9aa2]'
                }`}
              >
                {i + 1}
              </span>
              <span className={`text-[0.9375rem] leading-snug ${selected ? 'text-[#f6f7f5]' : 'text-[#9aa6ae] group-hover:text-[#dfe5e8]'}`}>
                {s.title}
              </span>
            </button>
          );
        })}
      </div>

      <div
        id="chain-panel"
        role="tabpanel"
        aria-labelledby={`chain-tab-${active}`}
        className="mt-10 grid gap-8 border-t border-[#33404a] pt-8 md:grid-cols-12"
      >
        <div className="md:col-span-5">
          <p className="text-[0.9375rem] text-[#9aa6ae]">{step.who}</p>
          <h3 className="mk-h3 mt-1">{step.title}</h3>
          <p className="mk-body mt-3">{step.text}</p>
          {shot && <StepRecord key={active} record={step.record} className="mt-8" />}
        </div>
        {shot ? (
          <div className="md:col-span-7">
            <ProductShot
              key={active}
              name={shot}
              alt={`${step.title} screen in SitePilot`}
              sizes="(min-width: 1216px) 620px, (min-width: 768px) 55vw, 100vw"
              className={isPhoneShot(shot) ? 'mx-auto max-w-[240px]' : ''}
            />
          </div>
        ) : (
          <StepRecord key={active} record={step.record} className="md:col-span-6 md:col-start-7" />
        )}
      </div>
    </div>
  );
}
