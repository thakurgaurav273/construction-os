import type { Metadata } from 'next';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
import { DemoForm } from '@/features/marketing/components/DemoForm';
import { SITE } from '@/features/marketing/site';

export const metadata: Metadata = {
  title: 'Book a demo',
  description: 'See SitePilot set up with one of your own projects on a 30 minute call.',
  alternates: { canonical: '/contact' },
};

const STEPS = [
  'We reply within one working day to fix a time.',
  'Send us one project’s BOQ and vendor list if you have them. We load them before the call.',
  'On a 30 minute call we walk your team through that project: daily reports, purchase, stock and billing.',
];

export default function ContactPage() {
  return (
    <MarketingShell>
      <section className="mk-container grid gap-14 pb-24 pt-14 md:pt-20 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h1 className="mk-h1">Book a demo</h1>
          <p className="mk-lead mt-6">See SitePilot running on one of your own projects.</p>

          <h2 className="mt-12 font-medium">What happens next</h2>
          <ol className="mt-4 space-y-4 text-[0.9375rem] text-[var(--mk-ink-soft)]">
            {STEPS.map((s, i) => (
              <li key={s} className="flex gap-4">
                <span className="mk-num w-4 shrink-0 text-[var(--mk-muted)]">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>

          <p className="mk-small mt-12">
            Prefer email? Write to{' '}
            <a className="mk-link" href={`mailto:${SITE.contactEmail}`}>
              {SITE.contactEmail}
            </a>
            .
          </p>
        </div>

        <div className="lg:col-span-7 lg:col-start-6">
          <div className="mk-sheet p-6 md:p-10">
            <DemoForm />
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
