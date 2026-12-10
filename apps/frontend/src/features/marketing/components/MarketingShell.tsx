import { cookies } from 'next/headers';
import { SiteHeader } from './SiteHeader';
import { SiteFooter } from './SiteFooter';
import '../marketing.css';

/** Wraps every public page: scoped tokens, fonts, header and footer. */
export function MarketingShell({ children }: { children: React.ReactNode }) {
  const jar = cookies();
  const signedIn = Boolean(jar.get('access_token')?.value ?? jar.get('sp_session')?.value);

  return (
    <div className="mk">
      {/* React moves these into <head>; only the latin files, which every page needs. */}
      <link rel="preload" href="/fonts/ibm-plex-sans-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <link rel="preload" href="/fonts/ibm-plex-sans-condensed-500-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      <link rel="preload" href="/fonts/ibm-plex-sans-condensed-600-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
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
