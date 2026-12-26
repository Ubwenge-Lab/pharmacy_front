// Content-Security-Policy for the web app. Used by next.config.ts (headers) and covered by a jest test.
//
// Scripts: Next.js writes small inline bootstrap scripts into every page. A nonce or hash policy would
// force every page to render per request (no static pages, no CDN cache), so scripts keep 'unsafe-inline'
// and are limited by host instead. 'unsafe-eval' is never allowed in production (dev needs it for hot reload).
// Everything else is locked down: no plugins, no <base> tricks, forms post to ourselves, nobody may frame us.

export interface CspOptions {
  /** NEXT_PUBLIC_API_URL, e.g. https://api.example.com/api */
  apiUrl?: string;
  /** NEXT_PUBLIC_SENTRY_DSN (optional) */
  sentryDsn?: string;
  /** NEXT_PUBLIC_UPLOAD_PREVIEW_ORIGIN (optional): custom host that serves signed upload previews. */
  previewOrigin?: string;
  isProd: boolean;
}

function originOf(value?: string): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function buildCsp({ apiUrl, sentryDsn, previewOrigin, isProd }: CspOptions): string {
  const api = originOf(apiUrl) ?? 'http://localhost:4000';
  const apiWs = api.replace(/^http/, 'ws');
  const sentry = originOf(sentryDsn);
  // Signed 5-minute preview links from POST /upload/* point at private object storage (Cloudflare R2).
  const previewHosts = ['https://*.r2.cloudflarestorage.com', ...(originOf(previewOrigin) ? [originOf(previewOrigin) as string] : [])];

  // Leaflet (loaded from unpkg when a map opens), Jitsi external API (telemedicine room: meet.jit.si, or 8x8.vc/<appId>/external_api.js for JaaS).
  const scriptHosts = ['https://unpkg.com', 'https://meet.jit.si', 'https://8x8.vc'];
  const connect = ["'self'", api, apiWs, 'https://*.sentry.io', ...(sentry ? [sentry] : [])];
  // Map tiles (OpenStreetMap, Esri light grey), Leaflet marker images (cdnjs, unpkg), seeded demo photos (Unsplash).
  const img = [
    "'self'",
    'data:',
    'blob:',
    api,
    'https://*.tile.openstreetmap.org',
    'https://server.arcgisonline.com',
    'https://cdnjs.cloudflare.com',
    'https://unpkg.com',
    'https://images.unsplash.com',
    ...previewHosts,
  ];

  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"} ${scriptHosts.join(' ')}`,
    "style-src 'self' 'unsafe-inline' https://unpkg.com",
    `img-src ${img.join(' ')}`,
    "font-src 'self' data:",
    `connect-src ${connect.join(' ')}${isProd ? '' : ' ws://localhost:* http://localhost:*'}`,
    // The telemedicine room (Jitsi) and prescription files served by the API.
    `frame-src 'self' blob: https://meet.jit.si https://8x8.vc ${api} ${previewHosts.join(' ')}`,
    "media-src 'self' blob: data:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
