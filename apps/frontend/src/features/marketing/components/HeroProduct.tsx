import { getProductShot } from '../product-shots';
import { ProductShot } from './ProductShot';

/** The hero picture: the organisation dashboard, with a daily report on a phone in front when it has been captured. */
export function HeroProduct() {
  const hasPhone = getProductShot('daily-report-phone') !== null;

  return (
    <figure>
      <div className={`relative ${hasPhone ? 'pb-10 sm:pb-12' : ''}`}>
        <ProductShot
          name="dashboard"
          alt="SitePilot dashboard showing every project's progress, budget, approvals waiting and attendance"
          sizes="(min-width: 1216px) 680px, (min-width: 1024px) 56vw, 100vw"
          priority
        />
        {hasPhone && (
          <div className="absolute bottom-0 right-3 w-[27%] max-w-[180px] sm:right-8">
            <ProductShot
              name="daily-report-phone"
              alt="A daily report on a site engineer's phone, with labour, work done and photos"
              sizes="180px"
              priority
            />
          </div>
        )}
      </div>
      <figcaption className="mk-small mt-4">
        The dashboard in the office and a daily report from site. Screens from a demo company.
      </figcaption>
    </figure>
  );
}
