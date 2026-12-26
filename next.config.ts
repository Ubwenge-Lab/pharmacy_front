import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";
import { buildCsp } from "./src/lib/csp";

const isProd = process.env.NODE_ENV === 'production';

// CSP_MODE=report-only keeps the policy non-blocking (violations only show in the console).
const cspHeaderName =
  process.env.CSP_MODE === 'report-only' ? 'Content-Security-Policy-Report-Only' : 'Content-Security-Policy';
const csp = buildCsp({
  apiUrl: process.env.NEXT_PUBLIC_API_URL,
  sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  previewOrigin: process.env.NEXT_PUBLIC_UPLOAD_PREVIEW_ORIGIN,
  isProd,
});

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // Geolocation: find-a-pharmacy. Camera/microphone: the telemedicine call runs in a Jitsi iframe.
  {
    key: 'Permissions-Policy',
    value: 'geolocation=(self), camera=(self "https://meet.jit.si" "https://8x8.vc"), microphone=(self "https://meet.jit.si" "https://8x8.vc")',
  },
  { key: cspHeaderName, value: csp },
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
