/** Absolute site origin for canonical URLs, or undefined when unknown (then no canonical is emitted rather than a wrong one). */
export function siteBase(): URL | undefined {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.hostname === 'localhost' ? u : undefined;
  } catch {
    return undefined;
  }
}

export function canonicalFor(path: string) {
  const base = siteBase();
  return base ? { metadataBase: base, alternates: { canonical: path } } : {};
}
