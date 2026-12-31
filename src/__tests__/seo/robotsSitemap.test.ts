import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { metadata as findMeta } from '@/app/find/page';
import { generateMetadata } from '@/app/find/branch/[id]/page';
import fs from 'fs';
import path from 'path';

const ENV = { ...process.env };
afterEach(() => { process.env = { ...ENV }; });
const clear = () => { delete process.env.NEXT_PUBLIC_SITE_URL; delete process.env.VERCEL_PROJECT_PRODUCTION_URL; };

test('no host/sitemap when no site URL is configured', () => {
  clear();
  const r = robots();
  expect(r).not.toHaveProperty('host');
  expect(r).not.toHaveProperty('sitemap');
  expect(sitemap()).toEqual([]);
});

test('host from NEXT_PUBLIC_SITE_URL, fallback to Vercel production URL', () => {
  clear();
  process.env.NEXT_PUBLIC_SITE_URL = 'https://evuze.example';
  expect(robots().sitemap).toBe('https://evuze.example/sitemap.xml');
  expect(sitemap().map((s) => s.url)).toEqual([
    'https://evuze.example/', 'https://evuze.example/find', 'https://evuze.example/how-it-works', 'https://evuze.example/privacy', 'https://evuze.example/terms',
  ]);
  clear();
  process.env.VERCEL_PROJECT_PRODUCTION_URL = 'evuze.vercel.app';
  expect(robots().sitemap).toBe('https://evuze.vercel.app/sitemap.xml');
});

test('allows public pages and disallows every signed-in/staff/auth route', () => {
  const rule = (robots().rules as { allow: string[]; disallow: string[] }[])[0];
  for (const p of ['/', '/find', '/find/branch/', '/how-it-works', '/privacy', '/terms']) expect(rule.allow).toContain(p);
  for (const p of ['/patient', '/pharmacy', '/branch', '/staff', '/super-admin', '/hospital', '/api', '/login', '/signup', '/reset-password', '/verify-email'])
    expect(rule.disallow).toContain(p);
});

test('every top-level app route is either public or disallowed', () => {
  const appDir = path.join(__dirname, '../../app');
  const dirs = fs.readdirSync(appDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => '/' + d.name);
  const rule = (robots().rules as { allow: string[]; disallow: string[] }[])[0];
  const publicTop = ['/find', '/how-it-works', '/privacy', '/terms'];
  for (const d of dirs) expect(publicTop.includes(d) || rule.disallow.includes(d)).toBe(true);
});

test('/find is index,follow; branch pages are noindex (client-rendered)', async () => {
  expect(findMeta.robots).toEqual({ index: true, follow: true });
  const m = await generateMetadata({ params: Promise.resolve({ id: 'x' }) });
  expect(m.robots).toEqual({ index: false, follow: true });
});
