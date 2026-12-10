import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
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
