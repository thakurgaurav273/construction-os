import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
import { HeroVisual } from '@/features/marketing/components/HeroVisual';
import { HeroProduct } from '@/features/marketing/components/HeroProduct';
import { getProductShot } from '@/features/marketing/product-shots';
import { ProcurementChain } from '@/features/marketing/components/ProcurementChain';
import { DailyReportSheet } from '@/features/marketing/components/DailyReportSheet';
import { CtaBand } from '@/features/marketing/components/CtaBand';
import { SITE } from '@/features/marketing/site';

export const metadata: Metadata = {
  title: { absolute: 'SitePilot: construction ERP for contractors and EPC firms' },
  description: SITE.description,
  alternates: { canonical: '/' },
};

const BEFORE_AFTER: [string, string, string][] = [
  [
    'Daily progress',
    'Photos on WhatsApp and a call to the PM at 7 pm',
    'A daily report filed from site, on the PM’s dashboard the same evening',
  ],
  [
    'Material on site',
    'The store register, if someone updated it',
    'Stock per warehouse, with every receipt, issue and transfer on record',
  ],
  [
    'Purchase status',
    'Calling the vendor, then the accounts team',
    'Request, approval, order, receipt and invoice on one page',
  ],
  [
    'Client billing',
    'RA bills rebuilt in Excel from measurement sheets each month',
    'RA bills from contract items, with retention and recoveries worked out',
  ],
  [
    'Budget position',
    'Known at month end, after reconciliation',
    'Allocated, committed, spent and remaining, any day',
  ],
];

const DESKS = [
  {
    id: 'site',
    heading: 'Site',
    line: 'Engineers report the day and ask for material from a phone.',
    items: ['Daily reports with labour, work done and photos', 'Material requests against BOQ items', 'Attendance for workers and staff', 'Issues and safety incidents'],
  },
  {
    id: 'procurement',
    heading: 'Stores and procurement',
    line: 'One trail from the request to the goods receipt.',
    items: ['Vendors, rates and payment terms', 'Purchase requests, approvals and orders', 'Goods receipts and short supplies', 'Stock across site and central warehouses'],
  },
  {
    id: 'billing',
    heading: 'Accounts',
    line: 'Bill the client and pay vendors from the same numbers.',
    items: ['Contracts and contract items', 'RA bills, retention and material recovery', 'Expenses, budgets and receivables', 'Margin by contract item'],
  },
  {
    id: 'office',
    heading: 'Owners and management',
    line: 'Every project’s position without waiting for a meeting.',
    items: ['Organisation and project dashboards', 'Scheduled reports in PDF and Excel', 'AI insights on budget, schedule and stock', 'A full audit trail of every change'],
  },
];

export default function HomePage() {
  return (
    <MarketingShell>
      {/* Hero */}
      <section className="mk-container grid items-end gap-10 pb-16 pt-10 md:pt-16 lg:grid-cols-12 lg:gap-8 lg:pb-24">
        <div className="lg:col-span-5 lg:pb-16">
          <h1 className="mk-display max-w-[13ch]">Run every site from one record.</h1>
          <p className="mk-lead mt-6">
            SitePilot keeps projects, daily reports, purchase orders, stores, labour and RA bills in one place, so the
            office sees what the site sees, the same day.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/contact" className="mk-btn mk-btn-primary">
              Book a demo
            </Link>
            <Link href="/register" className="mk-btn mk-btn-secondary">
              Start free
            </Link>
          </div>
          <p className="mk-small mt-6">Built for contractors, EPC firms and developers in India. GST and RA billing included.</p>
        </div>
        <div className="lg:col-span-7">{getProductShot('dashboard') ? <HeroProduct /> : <HeroVisual />}</div>
      </section>

      {/* Before and after */}
      <section className="mk-section mk-rule-top" aria-labelledby="today">
        <div className="mk-container">
          <div className="grid gap-6 md:grid-cols-12">
            <h2 id="today" className="mk-h2 md:col-span-5">
              Where the answers live today, and where they live in SitePilot
            </h2>
            <p className="mk-body md:col-span-6 md:col-start-7">
              Most firms run on a mix of registers, WhatsApp groups and Excel files that one person understands. Each
              works on its own. None of them tell you where a project stands.
            </p>
          </div>

          <div className="mt-12 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[0.9375rem]">
              <caption className="sr-only">How common questions are answered today compared with SitePilot</caption>
              <thead>
                <tr className="border-b border-[var(--mk-ink)]">
                  <th scope="col" className="w-[22%] py-3 pr-6 font-medium">Question</th>
                  <th scope="col" className="w-[36%] py-3 pr-6 font-medium text-[var(--mk-muted)]">Today</th>
                  <th scope="col" className="py-3 font-medium">With SitePilot</th>
                </tr>
              </thead>
              <tbody>
                {BEFORE_AFTER.map(([q, before, after]) => (
                  <tr key={q} className="border-b border-[var(--mk-rule)] align-top">
                    <th scope="row" className="py-4 pr-6 font-medium">{q}</th>
                    <td className="py-4 pr-6 text-[var(--mk-muted)]">{before}</td>
                    <td className="py-4 text-[var(--mk-ink-soft)]">{after}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Procurement chain */}
      <section className="mk-dark mk-section" aria-labelledby="chain">
        <div className="mk-container">
          <div className="grid gap-6 md:grid-cols-12">
            <h2 id="chain" className="mk-h2 md:col-span-6">
              From a request on site to a paid invoice, nothing is typed twice
            </h2>
            <p className="mk-body md:col-span-5 md:col-start-8">
              Follow 40 tonnes of 12 mm TMT through SitePilot. Each step picks up where the last one stopped, with a
              name and a time against it.
            </p>
          </div>
          <div className="mt-14">
            <ProcurementChain />
          </div>
        </div>
      </section>

      {/* Desks */}
      <section className="mk-section" aria-labelledby="desks">
        <div className="mk-container">
          <h2 id="desks" className="mk-h2 max-w-[22ch]">
            Every desk works in the same project
          </h2>
          <div className="mt-12 grid border-t border-[var(--mk-ink)] md:grid-cols-2">
            {DESKS.map((d, i) => (
              <div
                key={d.id}
                className={`border-b border-[var(--mk-rule)] py-8 md:py-10 ${i % 2 === 0 ? 'md:border-r md:pr-10' : 'md:pl-10'}`}
              >
                <h3 className="mk-h3">{d.heading}</h3>
                <p className="mt-2 text-[var(--mk-ink-soft)]">{d.line}</p>
                <ul className="mt-5 space-y-2 text-[0.9375rem] text-[var(--mk-muted)]">
                  {d.items.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span aria-hidden="true" className="mt-[0.7em] h-px w-3 shrink-0 bg-[var(--mk-rule)]" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="mt-8">
            <Link href="/product" className="mk-link">
              See everything in the product
            </Link>
          </p>
        </div>
      </section>

      {/* Daily report */}
      <section className="mk-section mk-rule-top" aria-labelledby="daily">
        <div className="mk-container grid items-start gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5 lg:sticky lg:top-28">
            <h2 id="daily" className="mk-h2">
              The day on site, filed before the engineer leaves
            </h2>
            <p className="mk-body mt-5">
              Weather, labour by trade, work done, material used, breakdowns and photos. It takes a few minutes on a
              phone, and the project manager sees it as soon as it is submitted.
            </p>
            <p className="mk-body mt-4">
              SitePilot writes a short summary for each report, so a manager with six sites reads six paragraphs, not
              six forms.
            </p>
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <DailyReportSheet />
          </div>
        </div>
      </section>

      {/* AI */}
      <section className="mk-section mk-rule-top" aria-labelledby="ai">
        <div className="mk-container grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 id="ai" className="mk-h2">
              Ask about a project and get an answer with the numbers in it
            </h2>
            <p className="mk-body mt-5">
              The assistant reads your purchase orders, stock, reports and budgets for the project you are in. If the
              data does not hold the answer, it says so and tells you where to look. It does not make up figures.
            </p>
            <p className="mk-small mt-5">Works with Anthropic or OpenAI. Enterprise plans can use their own API keys.</p>
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <div className="mk-sheet p-6 md:p-8">
              <p className="text-[0.875rem] text-[var(--mk-muted)]">Asked by R. Mehta, project manager</p>
              <p className="mt-2 text-[1.1875rem] font-medium leading-snug">Why is Tower B over budget on steel?</p>
              <div className="mt-6 space-y-4 border-t border-[var(--mk-rule)] pt-6 text-base leading-relaxed text-[var(--mk-ink-soft)]">
                <p>
                  Steel for Tower B is at <span className="mk-num font-medium text-[var(--mk-ink)]">₹1.62 crore</span>{' '}
                  against a budget of <span className="mk-num">₹1.48 crore</span>, 9.5% over, with level 7 still to
                  close.
                </p>
                <p>
                  Most of the gap is rate, not quantity. The last three orders with Shree Balaji Steels averaged{' '}
                  <span className="mk-num">₹58,400</span> a tonne against the <span className="mk-num">₹53,000</span>{' '}
                  assumed in the budget. Consumption per level is within 2% of the BOQ.
                </p>
                <p>
                  One receipt, GRN-1187, came in 0.4 t short and is still open on PO-2291.
                </p>
              </div>
              <p className="mt-6 border-t border-[var(--mk-rule)] pt-4 text-[0.875rem] text-[var(--mk-muted)]">
                Sources: 3 purchase orders, 7 goods receipts, Tower B budget
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Audit and import */}
      <section className="mk-section mk-rule-top">
        <div className="mk-container grid gap-16 md:grid-cols-2 md:gap-12">
          <div>
            <h2 className="mk-h2">Every change has a name on it</h2>
            <p className="mk-body mt-5">
              Budgets, rates, quantities and approvals keep their history. You can see who changed what, when, and
              what it was before.
            </p>
            <div className="mk-sheet mt-8 p-5 text-[0.9375rem]">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-medium">Project budget updated</span>
                <span className="text-[var(--mk-muted)]">14 Nov, 4:12 pm</span>
              </div>
              <p className="mk-num mt-3">
                <span className="text-[var(--mk-muted)] line-through decoration-[var(--mk-rule)]">₹12,00,000</span>
                <span className="mx-3 text-[var(--mk-muted)]" aria-hidden="true">
                  to
                </span>
                <span className="sr-only">changed to</span>
                <span className="font-medium">₹14,50,000</span>
              </p>
              <p className="mt-3 text-[var(--mk-muted)]">By Priya Nair, Finance. Reason: steel rate revision.</p>
            </div>
          </div>
          <div>
            <h2 className="mk-h2">Bring your Excel files with you</h2>
            <p className="mk-body mt-5">
              Import materials, vendors, opening stock and open purchase orders from the sheets you already keep. Match
              your columns to ours once, check the preview, and you are working in SitePilot the same week.
            </p>
            <dl className="mt-8 grid grid-cols-2 gap-x-6 border-t border-[var(--mk-rule)] text-[0.9375rem]">
              {[
                ['Item Description', 'Material name'],
                ['UOM', 'Unit'],
                ['Supplier', 'Vendor'],
                ['Bal Qty', 'Opening stock'],
              ].map(([from, to]) => (
                <div key={from} className="col-span-2 grid grid-cols-subgrid border-b border-[var(--mk-rule)] py-3">
                  <dt className="text-[var(--mk-muted)]">{from}</dt>
                  <dd>{to}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <CtaBand />
    </MarketingShell>
  );
}
