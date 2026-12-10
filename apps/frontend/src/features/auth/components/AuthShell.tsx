import Link from 'next/link';
import { ArrowLeft, ClipboardList, PackageCheck, ReceiptIndianRupee, type LucideIcon } from 'lucide-react';
import { LogoMark } from '@/features/marketing/components/Logo';
import { SITE } from '@/features/marketing/site';

interface AuthShellProps {
  title: string;
  description?: React.ReactNode;
  /** One line under the product points, e.g. the free plan on sign-up. */
  asideNote?: string;
  children: React.ReactNode;
}

const POINTS: { icon: LucideIcon; text: string }[] = [
  { icon: ClipboardList, text: 'Daily reports filed from a phone, on the PM’s dashboard the same evening' },
  { icon: PackageCheck, text: 'Indent, PO and GRN on one trail, with stock in every store' },
  { icon: ReceiptIndianRupee, text: 'RA bills with retention and recoveries worked out' },
];

function Brand({ className, onDark = false }: { className: string; onDark?: boolean }) {
  return (
    <Link href="/" aria-label={`${SITE.name} home`} className={`inline-flex items-center gap-2 font-bold tracking-tight ${className}`}>
      <LogoMark onDark={onDark} />
      <span className="text-lg">
        Site<span className={onDark ? 'text-[#8fb7d4]' : 'text-[#2f5f80] dark:text-[#8fb7d4]'}>Pilot</span>
      </span>
    </Link>
  );
}

/** What a filed daily report looks like, so the panel shows the product rather than a slogan alone. */
function SampleReport() {
  return (
    <div className="rounded-lg border border-foreground/15 bg-foreground/5 p-4 sm:p-5">
      <div className="flex items-center justify-between gap-4 text-xs text-foreground/60">
        <span>Daily report · Example</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
          Submitted 6:42 pm
        </span>
      </div>
      <p className="mt-3 font-medium text-foreground">Tower B, level 7 slab</p>
      <p className="mt-1 text-sm text-foreground/70">Pour completed. Shuttering for level 8 columns starts tomorrow.</p>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-foreground/15 pt-4 text-sm">
        {[
          ['Labour', '46'],
          ['Concrete', '38 m³'],
          ['Photos', '12'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-foreground/60">{label}</dt>
            <dd className="mt-0.5 font-medium tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Two-column layout for sign-in, sign-up and password pages: product context on the left, the form on the right. */
export function AuthShell({ title, description, asideNote, children }: AuthShellProps) {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Always dark: the `dark` class gives this panel the dark theme's tokens whatever theme the page is in. */}
      <aside className="dark hidden flex-col justify-between gap-12 bg-background p-10 text-foreground lg:flex xl:p-14">
        <Brand className="text-foreground" onDark />

        <div className="max-w-md">
          <h2 className="text-2xl sm:text-3xl font-semibold leading-tight tracking-tight">Run every site from one record.</h2>
          <ul className="mt-6 sm:mt-8 space-y-5">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex gap-3 text-[0.9375rem] leading-relaxed text-foreground/80">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-foreground/60" aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
          {asideNote && <p className="mt-6 sm:mt-8 text-sm text-foreground/60">{asideNote}</p>}
        </div>

        <div className="max-w-md">
          <SampleReport />
        </div>
      </aside>

      <main className="flex min-h-dvh flex-col px-5 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Brand className="text-foreground lg:invisible" />
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to site
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-1 flex-col justify-center py-12">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
          {description && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>}
          <div className="mt-6 sm:mt-8">{children}</div>
        </div>

        <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
          <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
          <Link href="/terms" className="hover:text-foreground">Terms</Link>
          <a href={`mailto:${SITE.contactEmail}`} className="hover:text-foreground">{SITE.contactEmail}</a>
        </footer>
      </main>
    </div>
  );
}
