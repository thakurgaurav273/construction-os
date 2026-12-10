import type { Metadata } from 'next';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
import { CtaBand } from '@/features/marketing/components/CtaBand';
import { PLANS } from '@/features/marketing/site';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Start free with one project. Move to Growth when you run several sites, or talk to us about Enterprise.',
  alternates: { canonical: '/pricing' },
};

const FAQ: [string, string][] = [
  [
    'What counts as an active project?',
    'A project with status Planning, Active or On hold. Completed and archived projects stay searchable and do not count towards your limit.',
  ],
  [
    'Do site workers need their own logins?',
    'No. Workers are recorded under workforce and attendance. Logins are for the people who use SitePilot: engineers, store, purchase, accounts and management.',
  ],
  [
    'Can we move our existing data in?',
    'Yes. Materials, vendors, opening stock and open purchase orders can be imported from Excel on every plan. On Enterprise we do the migration for you.',
  ],
  [
    'Is there a contract or lock-in?',
    'Starter is free with no card. Growth is billed yearly. You can export your reports and records in PDF and Excel at any time.',
  ],
  [
    'Is GST included in the price?',
    'No. Prices are in Indian rupees and GST is added on the invoice.',
  ],
];

export default function PricingPage() {
  return (
    <MarketingShell>
      <section className="mk-container pb-12 pt-14 md:pt-20">
        <h1 className="mk-h1 max-w-[16ch]">Priced by the projects you run</h1>
        <p className="mk-lead mt-6">Start with one project for free. Every plan includes daily reports, stores and purchase orders.</p>
      </section>

      <section className="mk-container pb-24" aria-label="Plans">
        <div className="grid gap-6 lg:grid-cols-3">
          {PLANS.map((plan) => (
            <article
              key={plan.name}
              className={`flex flex-col rounded-md border p-7 ${
                plan.recommended ? 'border-[var(--mk-ink)] bg-[var(--mk-sheet)]' : 'border-[var(--mk-rule)]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="mk-h3">{plan.name}</h2>
                {plan.recommended && <p className="text-[0.875rem] text-[var(--mk-steel)]">Most firms choose this</p>}
              </div>
              <p className="mt-5">
                <span className="mk-num font-[family-name:var(--mk-font-display)] text-[2.5rem] font-semibold leading-none">{plan.price}</span>
              </p>
              <p className="mt-2 text-[0.9375rem] text-[var(--mk-muted)]">{plan.cadence}</p>
              <p className="mt-5 text-[0.9375rem] text-[var(--mk-ink-soft)]">{plan.summary}</p>

              <ul className="mt-6 space-y-1 border-y border-[var(--mk-rule)] py-4 text-[0.9375rem] font-medium">
                {plan.limits.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>

              <ul className="mt-5 flex-1 space-y-2.5 text-[0.9375rem] text-[var(--mk-ink-soft)]">
                {plan.includes.map((item) => (
                  <li key={item} className="flex gap-3">
                    <Check className="mt-[0.2em] h-4 w-4 shrink-0 text-[var(--mk-steel)]" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>

              <Link href={plan.cta.href} className={`mk-btn mt-8 w-full ${plan.recommended ? 'mk-btn-primary' : 'mk-btn-secondary'}`}>
                {plan.cta.label}
              </Link>
            </article>
          ))}
        </div>
        <p className="mk-small mt-6">Prices in Indian rupees, exclusive of GST.</p>
      </section>

      <section className="mk-section mk-rule-top" aria-labelledby="faq">
        <div className="mk-container grid gap-10 md:grid-cols-12">
          <h2 id="faq" className="mk-h2 md:col-span-4">
            Common questions
          </h2>
          <div className="md:col-span-7 md:col-start-6">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b border-[var(--mk-rule)] first:border-t">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 font-medium [&::-webkit-details-marker]:hidden">
                  {q}
                  <span aria-hidden="true" className="relative h-3 w-3 shrink-0">
                    <span className="absolute left-0 top-1/2 h-px w-3 bg-[var(--mk-ink)]" />
                    <span className="absolute left-1/2 top-0 h-3 w-px bg-[var(--mk-ink)] transition-transform group-open:scale-y-0" />
                  </span>
                </summary>
                <p className="mk-body pb-6">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <CtaBand heading="Not sure which plan fits?" text="Tell us how many sites you run and who needs access. We will suggest a plan and set up your first project with you." />
    </MarketingShell>
  );
}
