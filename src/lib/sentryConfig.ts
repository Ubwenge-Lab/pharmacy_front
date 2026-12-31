// One place that decides how error reporting starts on every runtime (browser, Node server, edge).
// No DSN means no SDK at all: initSentry returns false and nothing is sent, nothing is patched.

import * as Sentry from '@sentry/nextjs';
import { scrubBreadcrumb, scrubEvent, tagFromApiError } from '@/lib/sentryScrub';

export type SentryRuntime = 'client' | 'server' | 'edge';

export interface SentryEnv {
  dsn?: string;
  /** Vercel commit sha (NEXT_PUBLIC_APP_RELEASE) */
  release?: string;
  /** production | preview | development (NEXT_PUBLIC_APP_ENV, else NODE_ENV) */
  environment?: string;
  /** Browser only: the signed-in role and an opaque user id, read from the session cookies. */
  identity?: () => { role?: string; id?: string };
  /** Browser only (replay and console capture do not exist on the server and edge SDKs, so they are passed in). */
  integrations?: unknown[];
}

/** 10% of requests in production and staging/preview; nothing in development or test. */
export function tracesRate(environment?: string): number {
  return environment === 'production' || environment === 'preview' || environment === 'staging' ? 0.1 : 0;
}

const NOISE = [
  /ResizeObserver loop/i,
  /Non-Error promise rejection captured/i,
  /^Network Error$/,
  /Load failed|Failed to fetch|NetworkError when attempting/i,
];

export function buildSentryOptions(runtime: SentryRuntime, env: SentryEnv) {
  const dsn = env.dsn?.trim();
  if (!dsn) return null;
  const opts: Record<string, any> = {
    dsn,
    environment: env.environment || 'development',
    ...(env.release ? { release: env.release } : {}),
    sendDefaultPii: false,
    debug: false,
    tracesSampleRate: tracesRate(env.environment),
    ignoreErrors: NOISE,
    beforeBreadcrumb: (crumb: any) => scrubBreadcrumb(crumb),
    beforeSend: (event: any, hint: any) => {
      tagFromApiError(event, hint);
      if (runtime === 'client' && env.identity) {
        try {
          const who = env.identity();
          if (who.role) event.tags = { ...(event.tags ?? {}), role: who.role };
          if (who.id) event.user = { id: who.id };
        } catch { /* identity is optional */ }
      }
      return scrubEvent(event);
    },
    beforeSendTransaction: (event: any) => scrubEvent(event),
  };
  if (runtime === 'client') {
    opts.replaysSessionSampleRate = 0; // never record routine sessions
    opts.replaysOnErrorSampleRate = 0.1; // a small share of sessions that hit an error
    if (env.integrations) opts.integrations = env.integrations;
  }
  return opts;
}

export function initSentry(runtime: SentryRuntime, env: SentryEnv): boolean {
  const opts = buildSentryOptions(runtime, env);
  if (!opts) return false;
  if (Sentry.isInitialized()) return true;
  Sentry.init(opts);
  return true;
}
