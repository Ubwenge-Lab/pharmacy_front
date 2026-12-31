// src/app/login/page.tsx
// The page text lives in LoginScreen (a client component) so it follows the chosen language; only the
// browser-tab title and description below are fixed English because metadata is built on the server.

import { Suspense } from 'react';
import type { Metadata } from 'next';
import LoginScreen from './LoginScreen';

// i18n-fallback: server metadata, English only.
export const metadata: Metadata = {
  title: 'Sign in — E-Vuze',
  description:
    'Sign in to E-Vuze to manage your pharmacy, place medication orders, or access your patient dashboard.',
};

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginScreen />
    </Suspense>
  );
}
