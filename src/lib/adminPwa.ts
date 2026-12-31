import type { Metadata, Viewport } from 'next';

// The admin portal installs as its own app ("Add to Home screen"): its manifest starts at the Platform health page.
// The offline-page service worker (public/sw.js) is the one the whole app already registers; it caches no pages or API answers.
// Product names (E-Vuze Admin) are not translated, so they live here rather than in the layout.
export const adminMetadata: Metadata = {
  title: 'E-Vuze Admin',
  manifest: '/admin.webmanifest',
  appleWebApp: { capable: true, title: 'Admin', statusBarStyle: 'default' },
};

export const adminViewport: Viewport = {
  themeColor: '#1F5D4C',
  viewportFit: 'cover',
  width: 'device-width',
  initialScale: 1,
};
