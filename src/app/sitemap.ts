import type { MetadataRoute } from 'next';
import { siteBase } from '@/lib/siteMeta';

// Static public pages only. /find/branch/* is client-rendered (noindex), so it is not listed.
export const PUBLIC_PATHS = ['/', '/find', '/how-it-works', '/privacy', '/terms'];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteBase();
  if (!base) return []; // no known host => no URLs rather than wrong ones
  return PUBLIC_PATHS.map((p) => ({ url: `${base.origin}${p}` }));
}
