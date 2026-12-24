import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const isProd = process.env.NODE_ENV === 'production';

// Report-only on purpose: it surfaces violations in the console without blocking anything.
// Enforcing CSP is a later step once the report is clean.
const cspReportOnly = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"} https://unpkg.com https://meet.jit.si`,
  "style-src 'self' 'unsafe-inline' https://unpkg.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https: wss:",
  "frame-src 'self' https:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // Geolocation: find-a-pharmacy. Camera/microphone: the telemedicine call runs in a Jitsi iframe.
  {
    key: 'Permissions-Policy',
    value: 'geolocation=(self), camera=(self "https://meet.jit.si"), microphone=(self "https://meet.jit.si")',
  },
  { key: 'Content-Security-Policy-Report-Only', value: cspReportOnly },
];

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // The dev indicator parks itself in the bottom-left corner, on top of whatever the
  // shell puts there - the patient dock's first tab, the pharmacy sidebar's log out.
  // Dev-only, but it makes every shell review misleading.
  devIndicators: false,
  images: {
    // Seeded demo medication photos. Replace with the object-storage host once files move out of the database.
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }],
  },
};

export default withSentryConfig(nextConfig, {
  org: "ubwenge-lab",
  project: "evuze",
  silent: !process.env.CI,
  widenClientFileUpload: true,
})
