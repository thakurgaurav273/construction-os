import Link from 'next/link';
import { PRODUCT_LINKS, SITE } from '../site';
import { Wordmark } from './Logo';

const COLUMNS = [
  {
    heading: 'Product',
    links: [...PRODUCT_LINKS.map(({ href, label }) => ({ href, label })), { href: '/pricing', label: 'Pricing' }],
  },
  {
    heading: 'Company',
    links: [
      { href: '/contact', label: 'Book a demo' },
      { href: '/security', label: 'Security' },
      { href: `mailto:${SITE.contactEmail}`, label: SITE.contactEmail },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/terms', label: 'Terms of service' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--mk-rule)]">
      <div className="mk-container grid gap-12 py-14 md:grid-cols-12">
        <div className="md:col-span-4">
          <Wordmark />
          <p className="mk-small mt-4 max-w-xs">
            Construction ERP for contractors, EPC firms and developers. Made in {SITE.city}.
          </p>
        </div>
        {COLUMNS.map((col, i) => (
          <div key={col.heading} className={`md:col-span-2 ${i === 0 ? 'md:col-start-7' : ''}`}>
            <h2 className="text-[0.9375rem] font-medium text-[var(--mk-ink)]">{col.heading}</h2>
            <ul className="mt-4 space-y-3 text-[0.9375rem]">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-[var(--mk-muted)] hover:text-[var(--mk-ink)]">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mk-container">
        <div className="flex flex-col gap-2 border-t border-[var(--mk-rule-soft)] py-6 md:flex-row md:justify-between">
        <p className="mk-small">
          © {new Date().getFullYear()} {SITE.company}. All rights reserved.
        </p>
        <p className="mk-small">Prices shown in Indian rupees and exclusive of GST.</p>
        </div>
      </div>
    </footer>
  );
}
