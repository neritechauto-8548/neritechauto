import type { MetadataRoute } from 'next';
import { isPublicIndexingEnabled, siteUrl } from '@/lib/site';
export default function sitemap():MetadataRoute.Sitemap {
  if (!isPublicIndexingEnabled) return [];
  const paths=['/','/funcionalidades','/precos','/teste-gratis','/sobre','/politica-de-privacidade','/termos-de-uso','/politica-de-cookies','/dpa'];
  return paths.map(path=>({url:new URL(path,siteUrl).toString(),changeFrequency:path==='/'?'weekly':'monthly',priority:path==='/'?1:.7}));
}
