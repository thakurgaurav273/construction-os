import type { Metadata } from 'next';
import Link from 'next/link';
import { MarketingShell } from '@/features/marketing/components/MarketingShell';
import { SITE } from '@/features/marketing/site';

export const metadata: Metadata = {
  title: 'Security',
  description: 'How SitePilot keeps each company’s project and financial data separate, controlled and traceable.',
  alternates: { canonical: '/security' },
};

const POINTS: { title: string; text: string }[] = [
  {
    title: 'Your data stays inside your organisation',
    text: 'Every project, vendor, material, bill and report belongs to one organisation. Each request is checked against the organisation it comes from, so one company can never read another’s records.',
  },
  {
    title: 'People see only what their role allows',
    text: 'Owner, admin, project manager, site engineer, store, procurement, finance and viewer roles come set up. Permissions decide which modules a person can open and what they can change, down to the menu they see.',
  },
  {
    title: 'Changes are recorded, not overwritten',
    text: 'Important actions write an audit entry with who made the change, when, and the old and new values. Stock movements are kept as a ledger, so quantities never change without a record of why.',
  },
  {
    title: 'Sessions are short-lived',
    text: 'Access tokens expire after 15 minutes and are refreshed in the background. Session cookies are not readable by page scripts. Passwords are stored as one-way hashes, never in plain text.',
  },
  {
    title: 'Invitations, not shared logins',
    text: 'Team members join by email invitation and verify their address. When someone leaves, removing them ends their access without changing anyone else’s password.',
  },
  {
    title: 'AI only sees the project you ask about',
    text: 'The assistant is given the data of the project in front of you and nothing else. It is instructed to answer from that data only. Enterprise customers can use their own AI provider keys.',
  },
];

export default function SecurityPage() {
  return (
    <MarketingShell>
      <section className="mk-container pb-12 pt-14 md:pb-16 md:pt-20">
        <h1 className="mk-h1 max-w-[20ch]">Your project and financial data, kept to your company</h1>
        <p className="mk-lead mt-6">
          Rates, margins and vendor terms are commercially sensitive. This is how SitePilot keeps them controlled and
          traceable.
        </p>
      </section>

      <section className="mk-container pb-20">
        <dl className="grid border-t border-[var(--mk-ink)] md:grid-cols-2">
          {POINTS.map((p, i) => (
            <div key={p.title} className={`border-b border-[var(--mk-rule)] py-8 ${i % 2 === 0 ? 'md:border-r md:pr-10' : 'md:pl-10'}`}>
              <dt className="mk-h3">{p.title}</dt>
              <dd className="mk-body mt-3">{p.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mk-section mk-rule-top">
        <div className="mk-container grid gap-6 md:grid-cols-12">
          <h2 className="mk-h2 md:col-span-5">Found a problem?</h2>
          <div className="md:col-span-6 md:col-start-7">
            <p className="mk-body">
              If you think you have found a security issue, write to{' '}
              <a className="mk-link" href={`mailto:${SITE.contactEmail}?subject=Security%20report`}>
                {SITE.contactEmail}
              </a>{' '}
              with the steps to reproduce it. We reply within two working days.
            </p>
            <p className="mk-body mt-4">
              For how we handle personal data, read the{' '}
              <Link href="/privacy" className="mk-link">
                privacy policy
              </Link>
              .
            </p>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
