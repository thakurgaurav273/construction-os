'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';

const HeroScene = dynamic(() => import('./HeroScene'), { ssr: false });

/** The 3D frame plus its caption, written the way a site engineer would log it. */
export function HeroVisual() {
  const [pour, setPour] = useState(0);

  return (
    <figure className="relative">
      <div className="relative h-[340px] w-full sm:h-[420px] lg:h-[560px]">
        <HeroScene onPour={setPour} />
      </div>
      <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-[var(--mk-rule)] pt-3 text-[0.875rem] text-[var(--mk-muted)]">
        <span>Tower B, level 7 slab</span>
        <span className="mk-num" aria-live="off">
          <span className="font-medium text-[var(--mk-ink)]">{pour}%</span> poured, 6 of 7 levels complete
        </span>
      </figcaption>
    </figure>
  );
}
