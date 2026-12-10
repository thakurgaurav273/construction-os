'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import type { NavGroup } from '../site';

/** A header menu that opens on click or Enter and closes on Escape, an outside click or navigation. */
export function NavDropdown({ group, active }: { group: NavGroup; active: boolean }) {
  const pathname = usePathname();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      onBlur={(event) => {
        if (event.relatedTarget instanceof Node && !rootRef.current?.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={`flex items-center gap-1 py-2 transition-colors ${
          active || open ? 'text-[var(--mk-ink)]' : 'text-[var(--mk-muted)] hover:text-[var(--mk-ink)]'
        } ${active ? 'underline decoration-[var(--mk-signal)] decoration-2 underline-offset-[10px]' : ''}`}
      >
        {group.label}
        <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div id={panelId} className="mk-menu absolute left-1/2 top-full z-50 mt-3 w-[22rem] -translate-x-1/2 p-2">
          <ul>
            {group.links.map((link) => (
              <li key={`${link.href}-${link.label}`}>
                <Link href={link.href} className="block rounded px-3 py-2.5 hover:bg-[var(--mk-paper)]" onClick={() => setOpen(false)}>
                  <span className="block text-[0.9375rem] font-medium text-[var(--mk-ink)]">{link.label}</span>
                  {link.description && <span className="mt-0.5 block text-[0.8125rem] leading-snug text-[var(--mk-muted)]">{link.description}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
