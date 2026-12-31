import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import { buildCsp } from "./src/lib/csp";
import { planSentryBuild } from "./src/lib/sentryBuild";

// One clear build-log line saying whether source maps will upload (the plugin itself is silent).
const sentryPlan = planSentryBuild(process.env);
for (const line of [...sentryPlan.lines, ...sentryPlan.warnings]) console.log(line);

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
  // Release and environment for error reports come from Vercel's own build variables (same value on every runtime).
  env: {
    NEXT_PUBLIC_APP_RELEASE: process.env.VERCEL_GIT_COMMIT_SHA ?? '',
    NEXT_PUBLIC_APP_ENV: process.env.VERCEL_ENV ?? '',
  },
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

// Source maps go to the Sentry project evuze-web (a SENTRY_PROJECT env is ignored unless SENTRY_PROJECT_FORCE=true), and only when SENTRY_AUTH_TOKEN is present. Without a token the
// plugin is told to skip source-map work entirely (no upload, no failure). An upload problem is logged and never
// fails the build. Maps are deleted from the build output after upload, so the public bundle ships none.
export default withSentryConfig(nextConfig, {
  org: sentryPlan.org,
  project: sentryPlan.project,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  // Info chatter stays off; failures still reach the errorHandler below, which always prints a warning.
  silent: true,
  telemetry: false,
  widenClientFileUpload: true,
  release: sentryPlan.release ? { name: sentryPlan.release } : undefined,
  sourcemaps: { disable: !sentryPlan.enabled, deleteSourcemapsAfterUpload: true },
  errorHandler: (err: Error) => {
    console.warn(`[sentry] source map upload FAILED (build continues): ${err.message}`);
  },
})
