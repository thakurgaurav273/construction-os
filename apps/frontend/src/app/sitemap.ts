import type { MetadataRoute } from 'next';
import { SITE } from '@/features/marketing/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['', '/product', '/pricing', '/security', '/contact', '/privacy', '/terms'];
  return pages.map((path) => ({
    url: `${SITE.url}${path}`,
    changeFrequency: path === '' ? 'weekly' : 'monthly',
    priority: path === '' ? 1 : path === '/privacy' || path === '/terms' ? 0.3 : 0.7,
  }));
}
