'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { isDemoLoginEnabled } from '@/features/auth/demo-accounts';
import { DEMO_LINK, isNavGroup, NAV_ITEMS, type NavGroup } from '../site';
import { Wordmark } from './Logo';
import { NavDropdown } from './NavDropdown';
import { MobileNav } from './MobileNav';

function isGroupActive(group: NavGroup, pathname: string): boolean {
  return group.links.some((link) => link.href.split('#')[0] === pathname);
}

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Only the first group that matches is marked, so Product and "Who it's for" (both on /product) don't both light up.
  const activeGroup = NAV_ITEMS.find((item): item is NavGroup => isNavGroup(item) && isGroupActive(item, pathname));

  return (
    <header className="mk-header sticky top-0 z-40" data-scrolled={scrolled || open}>
      <div className="mk-container flex h-16 items-center justify-between gap-6">
        <Link href="/" aria-label="SitePilot home" className="shrink-0">
          <Wordmark />
        </Link>

        <nav aria-label="Main" className="hidden md:block">
          <ul className="flex items-center gap-6 text-[0.9375rem] lg:gap-8">
            {NAV_ITEMS.map((item) => {
              if (isNavGroup(item)) {
                return (
                  <li key={item.label}>
                    <NavDropdown group={item} active={item === activeGroup} />
                  </li>
                );
              }
              const active = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={`py-2 transition-colors ${
                      active
                        ? 'text-[var(--mk-ink)] underline decoration-[var(--mk-signal)] decoration-2 underline-offset-[10px]'
                        : 'text-[var(--mk-muted)] hover:text-[var(--mk-ink)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {signedIn ? (
            <Link href="/dashboard" className="mk-btn mk-btn-primary">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/login" className="px-2 py-2 text-[0.9375rem] text-[var(--mk-muted)] hover:text-[var(--mk-ink)]">
                Sign in
              </Link>
              {/* From xl up: below 1280 px the nav and three actions wrap onto two lines. */}
              {isDemoLoginEnabled() && (
                // The breakpoint sits on a wrapper because .mk-btn sets its own display, which beats `hidden`.
                <span className="hidden xl:inline-flex">
                  <Link href={DEMO_LINK.href} className="mk-btn mk-btn-secondary">
                    {DEMO_LINK.label}
                  </Link>
                </span>
              )}
              <Link href="/contact" className="mk-btn mk-btn-primary">
                Book a demo
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="-mr-2 inline-flex h-11 w-11 items-center justify-center rounded md:hidden"
          aria-expanded={open}
          aria-controls="mk-mobile-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && <MobileNav signedIn={signedIn} />}
    </header>
  );
}
