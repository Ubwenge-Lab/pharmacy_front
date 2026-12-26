// Server start-up hook: starts error reporting on the Node and edge runtimes and reports
// errors thrown while rendering (onRequestError). Without a DSN both are no-ops.
import * as Sentry from '@sentry/nextjs';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') await import('../sentry.server.config');
  if (process.env.NEXT_RUNTIME === 'edge') await import('../sentry.edge.config');
}

export const onRequestError = Sentry.captureRequestError;
