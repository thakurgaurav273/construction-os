'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { isDemoLoginEnabled } from '@/features/auth/demo-accounts';
import { DEMO_LINK, isNavGroup, NAV_ITEMS, type NavGroup } from '../site';

function MobileNavGroup({ group }: { group: NavGroup }) {
  const [open, setOpen] = useState(false);
  const panelId = `mk-mobile-${group.label.toLowerCase().replace(/[^a-z]+/g, '-')}`;

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center justify-between py-3 text-left text-lg"
      >
        {group.label}
        <ChevronDown aria-hidden="true" className={`h-5 w-5 text-[var(--mk-muted)] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <ul id={panelId} className="mb-2 border-l border-[var(--mk-rule)] pl-4">
          {group.links.map((link) => (
            <li key={`${link.href}-${link.label}`}>
              <Link href={link.href} className="block py-2">
                <span className="block text-[var(--mk-ink)]">{link.label}</span>
                {link.description && <span className="block text-[0.875rem] leading-snug text-[var(--mk-muted)]">{link.description}</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

/** The phone menu: groups expand in place so the list stays short. */
export function MobileNav({ signedIn }: { signedIn: boolean }) {
  return (
    <nav id="mk-mobile-nav" aria-label="Main" className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t bg-[var(--mk-paper)] border-[var(--mk-rule)] md:hidden">
      <ul className="mk-container flex flex-col py-2">
        {NAV_ITEMS.map((item) =>
          isNavGroup(item) ? (
            <MobileNavGroup key={item.label} group={item} />
          ) : (
            <li key={item.href}>
              <Link href={item.href} className="block py-3 text-lg">
                {item.label}
              </Link>
            </li>
          ),
        )}
      </ul>
      <div className="mk-container flex flex-col gap-3 pb-6 pt-2">
        {signedIn ? (
          <Link href="/dashboard" className="mk-btn mk-btn-primary">
            Open dashboard
          </Link>
        ) : (
          <>
            <Link href="/contact" className="mk-btn mk-btn-primary">
              Book a demo
            </Link>
            {isDemoLoginEnabled() && (
              <Link href={DEMO_LINK.href} className="mk-btn mk-btn-secondary">
                {DEMO_LINK.label}
              </Link>
            )}
            <Link href="/register" className="mk-btn mk-btn-secondary">
              Start free
            </Link>
            <Link href="/login" className="py-2 text-center text-[var(--mk-muted)]">
              Sign in
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
