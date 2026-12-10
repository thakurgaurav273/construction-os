import type { MetadataRoute } from 'next';
import { SITE } from '@/features/marketing/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/dashboard', '/onboarding', '/platform', '/accept-invitation'] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
