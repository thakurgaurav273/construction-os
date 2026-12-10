const LABOUR: [string, number][] = [
  ['Masons', 18],
  ['Bar benders', 16],
  ['Carpenters', 12],
  ['Helpers', 30],
];

const WORK = [
  'Level 7 column reinforcement, grid C to F, complete',
  'Level 7 slab shuttering, 70% fixed',
  'Level 4 blockwork, east wing, 120 m²',
];

const MATERIAL: [string, string][] = [
  ['TMT 12 mm', '4.8 t'],
  ['Cement OPC 53', '96 bags'],
  ['AAC blocks', '1,450 nos'],
];

/** A filled-in daily report as SitePilot shows it, used as the product picture on the home page. */
export function DailyReportSheet() {
  const total = LABOUR.reduce((n, [, c]) => n + c, 0);

  return (
    <article className="mk-sheet text-[0.9375rem]" aria-label="Example daily report">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--mk-rule)] px-6 py-5">
        <div>
          <h3 className="font-medium">Daily report, Tower B</h3>
          <p className="mt-0.5 text-[0.875rem] text-[var(--mk-muted)]">Thursday 10 December, clear, 29°C</p>
        </div>
        <p className="text-[0.875rem] text-[var(--mk-muted)]">Submitted 6:42 pm by A. Khan</p>
      </header>

      <div className="grid gap-px bg-[var(--mk-rule-soft)] sm:grid-cols-2">
        <section className="bg-[var(--mk-sheet)] px-6 py-5">
          <h4 className="text-[0.875rem] text-[var(--mk-muted)]">Labour on site</h4>
          <dl className="mt-3 space-y-1.5">
            {LABOUR.map(([trade, count]) => (
              <div key={trade} className="flex justify-between">
                <dt>{trade}</dt>
                <dd className="mk-num">{count}</dd>
              </div>
            ))}
            <div className="flex justify-between border-t border-[var(--mk-rule)] pt-1.5 font-medium">
              <dt>Total</dt>
              <dd className="mk-num">{total}</dd>
            </div>
          </dl>
        </section>
        <section className="bg-[var(--mk-sheet)] px-6 py-5">
          <h4 className="text-[0.875rem] text-[var(--mk-muted)]">Material used</h4>
          <dl className="mt-3 space-y-1.5">
            {MATERIAL.map(([item, qty]) => (
              <div key={item} className="flex justify-between gap-4">
                <dt>{item}</dt>
                <dd className="mk-num">{qty}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section className="border-t border-[var(--mk-rule)] px-6 py-5">
        <h4 className="text-[0.875rem] text-[var(--mk-muted)]">Work done</h4>
        <ul className="mt-3 space-y-1.5">
          {WORK.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      </section>

      <section className="border-t border-[var(--mk-rule)] px-6 py-5">
        <h4 className="text-[0.875rem] text-[var(--mk-muted)]">Issues</h4>
        <p className="mt-3">Concrete pump down 11:40 am to 1:10 pm. Slab pour moved to Friday morning.</p>
        <p className="mt-2 text-[0.875rem] text-[var(--mk-muted)]">12 photos attached</p>
      </section>

      <section className="border-t border-[var(--mk-rule)] bg-[#eef2f4] px-6 py-5">
        <h4 className="text-[0.875rem] text-[var(--mk-steel)]">Summary by SitePilot</h4>
        <p className="mt-2 leading-relaxed text-[var(--mk-ink-soft)]">
          76 workers on site. Level 7 columns are done and shuttering is 70% fixed, but the pump breakdown cost 90
          minutes and the slab pour has slipped one day to Friday.
        </p>
      </section>
    </article>
  );
}
