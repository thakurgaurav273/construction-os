import { cookies } from 'next/headers';
import { plexCondensed, plexSans } from '../fonts';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import '../marketing.css';

/** Wraps every public page: scoped tokens, fonts, header and footer. */
export function MarketingShell({ children }: { children: React.ReactNode }) {
  const jar = cookies();
  const signedIn = Boolean(jar.get('access_token')?.value ?? jar.get('sp_session')?.value);

  return (
    <div className={`mk ${plexSans.variable} ${plexCondensed.variable}`}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <SiteHeader signedIn={signedIn} />
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  );
}
