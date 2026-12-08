import type { MetadataRoute } from 'next';
import { isPublicIndexingEnabled, siteUrl } from '@/lib/site';
export default function robots():MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    ...(isPublicIndexingEnabled ? { sitemap: new URL('/sitemap.xml', siteUrl).toString() } : {}),
  };
}
