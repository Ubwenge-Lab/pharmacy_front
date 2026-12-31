// Browser start-up hook (Next 16 loads this file before the app, Turbopack and webpack alike).
import * as Sentry from '@sentry/nextjs';
import Cookies from 'js-cookie';
import { initSentry } from '@/lib/sentryConfig';
import { clientIntegrations } from '@/lib/sentryClient';

function identity() {
  const role = Cookies.get('userRole');
  let id: string | undefined;
  try {
    const u = JSON.parse(Cookies.get('user') ?? 'null');
    if (u && typeof u.id === 'string') id = u.id; // opaque id only: never the e-mail or name
  } catch { /* no signed-in user */ }
  return { role, id };
}

initSentry('client', {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  release: process.env.NEXT_PUBLIC_APP_RELEASE || undefined,
  environment: process.env.NEXT_PUBLIC_APP_ENV || process.env.NODE_ENV,
  identity,
  integrations: clientIntegrations(),
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
