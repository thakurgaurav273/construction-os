/** Stepped slabs: three floors set back as they rise, the outline of a building under way. */
export function LogoMark({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <rect x="2" y="17" width="20" height="4" rx="0.75" fill="currentColor" />
      <rect x="5" y="10.5" width="14" height="4" rx="0.75" fill="currentColor" opacity="0.75" />
      <rect x="8" y="4" width="8" height="4" rx="0.75" fill="var(--mk-signal, #e2a31b)" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2 text-[var(--mk-ink)]">
      <LogoMark />
      <span className="font-[family-name:var(--mk-font-display)] text-[1.25rem] font-semibold tracking-[-0.01em]">
        SitePilot
      </span>
    </span>
  );
}
