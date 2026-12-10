import Link from 'next/link';

export function CtaBand({
  heading = 'See your own project in SitePilot',
  text = 'Send us one project’s BOQ and vendor list. We will set it up and walk your team through it on a 30 minute call.',
}: {
  heading?: string;
  text?: string;
}) {
  return (
    <section className="mk-dark" aria-labelledby="cta">
      <div className="mk-container grid items-end gap-8 py-16 md:grid-cols-12 md:py-20">
        <div className="md:col-span-7">
          <h2 id="cta" className="mk-h2">
            {heading}
          </h2>
          <p className="mk-body mt-4">{text}</p>
        </div>
        <div className="flex flex-wrap gap-3 md:col-span-4 md:col-start-9 md:justify-end">
          <Link href="/contact" className="mk-btn mk-btn-on-dark">
            Book a demo
          </Link>
          <Link
            href="/register"
            className="mk-btn border border-[#4c5963] text-[#f6f7f5] hover:border-[#f6f7f5]"
          >
            Start free
          </Link>
        </div>
      </div>
    </section>
  );
}
