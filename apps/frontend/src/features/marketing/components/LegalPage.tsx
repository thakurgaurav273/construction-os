import { MarketingShell } from './MarketingShell';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <MarketingShell>
      <article className="mk-container pb-24 pt-14 md:pt-20">
        <h1 className="mk-h1">{title}</h1>
        <p className="mk-small mt-3">Last updated {updated}</p>
        <div className="mk-prose mt-10">{children}</div>
      </article>
    </MarketingShell>
  );
}
