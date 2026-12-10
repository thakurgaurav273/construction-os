import Image from 'next/image';
import { getProductShot, type ProductShotName } from '../product-shots';

interface ProductShotProps {
  name: ProductShotName;
  alt: string;
  /** Rendered width hint for next/image, e.g. "(min-width: 1024px) 640px, 100vw". */
  sizes: string;
  priority?: boolean;
  className?: string;
}

/** A captured app screen in a browser or phone frame. Renders nothing until the screen has been captured. */
export function ProductShot({ name, alt, sizes, priority = false, className = '' }: ProductShotProps) {
  const shot = getProductShot(name);
  if (!shot) return null;

  const image = (
    // Already compressed WebP at 2× (3× on phones), so it is sent as is instead of resized per request.
    <Image src={shot.src} alt={alt} width={shot.width} height={shot.height} sizes={sizes} priority={priority} unoptimized className="block h-auto w-full" />
  );

  if (shot.height > shot.width) {
    return (
      <div className={`overflow-hidden rounded-[1.5rem] border-[5px] border-[var(--mk-ink)] bg-[var(--mk-ink)] shadow-[0_18px_40px_-16px_rgb(24_34_42/0.45)] ${className}`}>
        <div className="overflow-hidden rounded-[1.1rem]">{image}</div>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-md border border-[var(--mk-rule)] bg-[var(--mk-sheet)] shadow-[0_18px_40px_-20px_rgb(24_34_42/0.35)] ${className}`}>
      <div aria-hidden="true" className="flex h-7 items-center gap-1.5 border-b border-[var(--mk-rule-soft)] px-3">
        <span className="h-2 w-2 rounded-full bg-[var(--mk-rule)]" />
        <span className="h-2 w-2 rounded-full bg-[var(--mk-rule)]" />
        <span className="h-2 w-2 rounded-full bg-[var(--mk-rule)]" />
      </div>
      {image}
    </div>
  );
}
