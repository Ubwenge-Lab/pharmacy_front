import type { MetadataRoute } from 'next';
import { siteBase } from '@/lib/siteMeta';

// Public, indexable: the landing page, the guest medicine search and legal pages.
// Everything signed-in, staff-only or auth/utility stays disallowed.
export const PUBLIC_ALLOW = ['/', '/find', '/find/branch/', '/how-it-works', '/privacy', '/terms'];

export const PRIVATE_DISALLOW = [
  '/api',
  '/patient',
  '/pharmacy',
  '/pharmacy-rejected',
  '/branch',
  '/staff',
  '/cashier',
  '/super-admin',
  '/system-admin',
  '/hospital',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
  '/pending-approval',
  '/offline.html',
];

export default function robots(): MetadataRoute.Robots {
  const base = siteBase();
  return {
    rules: [{ userAgent: '*', allow: PUBLIC_ALLOW, disallow: PRIVATE_DISALLOW }],
    // No host and no sitemap line when the site URL is unknown: never advertise a wrong host.
    ...(base ? { host: base.origin, sitemap: `${base.origin}/sitemap.xml` } : {}),
  };
}
