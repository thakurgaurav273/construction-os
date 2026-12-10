import manifest from './product-shots.json';

/**
 * Screens of the real app shown on the public site. `scripts/capture-screens.mjs` signs into a demo
 * organization, saves each screen under `public/product/` and rewrites `product-shots.json`.
 * A screen that has not been captured yet is simply not shown, so the site never links a missing image.
 */
export type ProductShotName =
  | 'dashboard'
  | 'project'
  | 'daily-report-phone'
  | 'materials-phone'
  | 'purchase-orders'
  | 'deliveries'
  | 'inventory'
  | 'workforce'
  | 'finance'
  | 'ra-bill'
  | 'reports';

export interface ProductShotImage {
  src: string;
  /** CSS pixels of the captured viewport; taller than wide means a phone screen. */
  width: number;
  height: number;
}

const shots: Partial<Record<ProductShotName, ProductShotImage>> = manifest;

export function getProductShot(name: ProductShotName): ProductShotImage | null {
  return shots[name] ?? null;
}
