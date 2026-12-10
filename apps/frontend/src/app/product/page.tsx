import type { Metadata } from 'next';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
import { CtaBand } from '@/features/marketing/components/CtaBand';
import { ProductShot } from '@/features/marketing/components/ProductShot';
import type { ProductShotName } from '@/features/marketing/product-shots';

export const metadata: Metadata = {
  title: 'Product',
  description:
    'Projects, daily reports, procurement, inventory, workforce, contracts, RA bills, finance, reports and an AI assistant, in one construction ERP.',
  alternates: { canonical: '/product' },
};

interface Area {
  id: string;
  title: string;
  intro: string;
  features: { name: string; text: string }[];
  shot?: { name: ProductShotName; alt: string };
}

const AREAS: Area[] = [
  {
    id: 'projects',
    title: 'Projects',
    intro: 'Each project is its own workspace. Everything else in SitePilot hangs off it.',
    shot: { name: 'project', alt: 'A project in SitePilot: progress, budget, team, open orders and recent reports' },
    features: [
      { name: 'Project record', text: 'Client, site address, budget, dates, manager and engineers, status and priority.' },
      { name: 'Project dashboard', text: 'Progress, budget, workforce, material, open orders and recent reports on one screen.' },
      { name: 'Timeline', text: 'Every action on the project in order: assignments, budget changes, issues, reports.' },
      { name: 'Documents and photos', text: 'Drawings, contracts, permits and site photos stored against the project and searchable.' },
    ],
  },
  {
    id: 'site',
    title: 'Site and daily reports',
    intro: 'Made for engineers on a phone at the end of a long day. Usable on small screens throughout.',
    shot: { name: 'daily-report-phone', alt: 'A daily report on a phone: weather, labour by trade, work done and photos' },
    features: [
      { name: 'Daily reports', text: 'Weather, labour by trade, work done, equipment, material consumed, issues, safety incidents and photos.' },
      { name: 'Report summaries', text: 'A short written summary of each report for managers who follow several sites.' },
      { name: 'Material requests', text: 'Raised from site, checked against stock, issued from the store or passed on to purchase.' },
      { name: 'Attendance', text: 'Present, absent, half day, leave and late, for staff and site workers.' },
    ],
  },
  {
    id: 'procurement',
    title: 'Procurement and stores',
    intro: 'A single trail from what the site asked for to what was received and paid for.',
    shot: { name: 'purchase-orders', alt: 'Purchase orders with their status, vendor, value and deliveries' },
    features: [
      { name: 'Vendors', text: 'Contacts, GST details, categories, payment terms and the history of every order and payment.' },
      { name: 'Purchase orders', text: 'Requests, approvals, orders, partial deliveries and closure, with taxes worked out.' },
      { name: 'Goods receipts', text: 'Accepted, short and rejected quantities recorded at the gate and kept against the order.' },
      { name: 'Inventory', text: 'Stock by warehouse, transfers between sites, returns and adjustments, each with a full ledger.' },
      { name: 'Material master', text: 'Items, units, categories, minimum stock levels and low-stock alerts.' },
    ],
  },
  {
    id: 'billing',
    title: 'Billing and finance',
    intro: 'Bill the client and track cost from the same project numbers, without a parallel Excel file.',
    shot: { name: 'ra-bill', alt: 'An RA bill with cumulative quantities, retention and recoveries' },
    features: [
      { name: 'Contracts', text: 'Client contracts with their items, rates and quantities, ready to bill against.' },
      { name: 'RA bills', text: 'Running account bills with cumulative quantities, retention, material recovery and receipts.' },
      { name: 'Receivables', text: 'What each client owes, what has been received and what is overdue.' },
      { name: 'Budgets and expenses', text: 'Allocated, committed, spent and remaining per project, with variance as it happens.' },
      { name: 'Margin', text: 'Billed value against cost for each contract item, so you see which work makes money.' },
    ],
  },
  {
    id: 'people',
    title: 'Workforce',
    intro: 'Who works where, and who was on site on which day.',
    shot: { name: 'workforce', alt: 'Workforce list with each person’s site, role and attendance' },
    features: [
      { name: 'Employee records', text: 'Designation, department, manager, documents and emergency contacts.' },
      { name: 'Assignments', text: 'Assign, transfer and remove people across projects, with the history kept.' },
      { name: 'Roles and permissions', text: 'Owner, admin, project manager, site engineer, store, procurement, finance and viewer roles.' },
    ],
  },
  {
    id: 'ai',
    title: 'AI assistant and insights',
    intro: 'AI that works inside each module, from your own data, and says when it does not know.',
    features: [
      { name: 'Project assistant', text: 'Ask about cost, stock, orders or progress on a project and get an answer that cites the figures.' },
      { name: 'Insights', text: 'Budget, schedule, procurement, stock and approval risks flagged by how urgent they are.' },
      { name: 'Report summaries', text: 'A written summary on top of each generated report, leading with what needs action.' },
      { name: 'Provider choice', text: 'Runs on Anthropic or OpenAI. Organisations can bring their own API keys.' },
    ],
  },
  {
    id: 'reports',
    title: 'Reports and control',
    intro: 'What management needs without asking someone to prepare it.',
    shot: { name: 'reports', alt: 'The report centre with scheduled PDF and Excel reports' },
    features: [
      { name: 'Report centre', text: 'Progress, material consumption, purchases, attendance, vendor performance and budget use.' },
      { name: 'Scheduled reports', text: 'Sent on a schedule you set, as PDF or Excel.' },
      { name: 'Audit trail', text: 'Who changed what and when, with the old and new value, for every important record.' },
      { name: 'Notifications', text: 'Assignments, approvals, rejections, new reports and budget overruns, in the app and by email.' },
      { name: 'Excel import', text: 'Bring in materials, vendors, opening stock and open orders from your existing sheets.' },
      { name: 'Your brand', text: 'Your company name, logo and colour across the workspace your team uses.' },
    ],
  },
];

export default function ProductPage() {
  return (
    <MarketingShell>
      <section className="mk-container pb-14 pt-14 md:pb-20 md:pt-20">
        <h1 className="mk-h1 max-w-[18ch]">Everything a construction company runs on, in one place</h1>
        <p className="mk-lead mt-6">
          SitePilot covers the work between the site, the store, the purchase desk and accounts. Each part works on its
          own, and they all share the same projects, materials and vendors.
        </p>
      </section>

      <div className="mk-container grid gap-10 pb-24 lg:grid-cols-12">
        <nav aria-label="On this page" className="hidden lg:col-span-3 lg:block">
          <ul className="sticky top-28 space-y-1 border-l border-[var(--mk-rule)] text-[0.9375rem]">
            {AREAS.map((a) => (
              <li key={a.id}>
                <a href={`#${a.id}`} className="-ml-px block border-l border-transparent py-1.5 pl-4 text-[var(--mk-muted)] hover:border-[var(--mk-ink)] hover:text-[var(--mk-ink)]">
                  {a.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="lg:col-span-9">
          {AREAS.map((a) => (
            <section key={a.id} id={a.id} aria-labelledby={`${a.id}-h`} className="scroll-mt-24 border-t border-[var(--mk-ink)] pb-16 pt-8">
              <div className="grid gap-4 md:grid-cols-9">
                <h2 id={`${a.id}-h`} className="mk-h2 md:col-span-4">
                  {a.title}
                </h2>
                <p className="mk-body md:col-span-5">{a.intro}</p>
              </div>
              {a.shot && (
                <ProductShot
                  name={a.shot.name}
                  alt={a.shot.alt}
                  sizes="(min-width: 1024px) 860px, 100vw"
                  className={`mt-8 ${a.shot.name.endsWith('-phone') ? 'mx-auto max-w-[260px]' : ''}`}
                />
              )}
              <dl className="mt-8 grid gap-x-10 sm:grid-cols-2">
                {a.features.map((f) => (
                  <div key={f.name} className="border-t border-[var(--mk-rule)] py-5">
                    <dt className="font-medium">{f.name}</dt>
                    <dd className="mt-1.5 text-[0.9375rem] text-[var(--mk-muted)]">{f.text}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>

      <CtaBand />
    </MarketingShell>
  );
}
