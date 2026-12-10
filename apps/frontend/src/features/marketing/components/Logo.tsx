/**
 * The SitePilot mark: a pitched roof over a building going up, with lit windows. Body parts use
 * currentColor so the mark follows the text colour; `onDark` lightens the steel roof for dark panels.
 * The same drawing, on a light tile, is the browser icon in `app/icon.svg`.
 */
export function LogoMark({ className = 'h-7 w-7', onDark = false }: { className?: string; onDark?: boolean }) {
  const steel = onDark ? '#8fb7d4' : 'var(--mk-steel, #2f5f80)';
  const signal = 'var(--mk-signal, #e2a31b)';

  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <path d="M2 13.2 16 5.6v4.1L2 17.3z" fill={steel} />
      <path d="M16 5.6 30 13.2v4.1L16 9.7z" fill="currentColor" />
      <rect x="3" y="23.5" width="3" height="5" rx="0.4" fill={steel} />
      <rect x="7.2" y="20.5" width="3" height="8" rx="0.4" fill={steel} />
      <rect x="11.4" y="15" width="3.6" height="13.5" rx="0.4" fill="currentColor" />
      <path d="M16.6 12.4 28.6 18.9v9.6H16.6z" fill="currentColor" />
      <rect x="19" y="20.4" width="2.8" height="2.8" rx="0.3" fill={signal} />
      <rect x="23.4" y="20.4" width="2.8" height="2.8" rx="0.3" fill={signal} />
      <rect x="19" y="24.6" width="2.8" height="2.8" rx="0.3" fill={signal} />
      <rect x="23.4" y="24.6" width="2.8" height="2.8" rx="0.3" fill={signal} />
    </svg>
  );
}

/** Mark plus name, "Pilot" in steel, as on the logo artwork. */
export function Wordmark({ onDark = false }: { onDark?: boolean }) {
  return (
    <span className={`flex items-center gap-2 ${onDark ? 'text-[#f6f7f5]' : 'text-[var(--mk-ink)]'}`}>
      <LogoMark onDark={onDark} />
      <span className="font-[family-name:var(--mk-font-display)] text-[1.3125rem] font-bold tracking-[-0.015em]">
        Site<span className={onDark ? 'text-[#8fb7d4]' : 'text-[var(--mk-steel)]'}>Pilot</span>
      </span>
    </span>
  );
}
