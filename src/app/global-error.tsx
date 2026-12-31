'use client';

import { useEffect } from 'react';
import * as Sentry from '@sentry/nextjs';

/**
 * Last-resort screen for an error thrown while rendering. Without it the error was never sent to
 * error tracking (the browser just showed the framework default). The report is the SDK's own
 * exception capture, so the existing scrubbing applies; nothing is sent without a DSN.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    try {
      Sentry.captureException(error, { tags: { area: 'render', operation: 'render.uncaught' } });
    } catch {
      /* reporting must never break the fallback */
    }
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#FAF7F0', color: '#1B211C' }}>
        <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', textAlign: 'center' }}>
          <div style={{ maxWidth: 420 }}>
            <h1 style={{ fontSize: 22, margin: '0 0 8px' }}>Something went wrong</h1>
            <p style={{ margin: '0 0 20px', lineHeight: 1.5 }}>
              The page could not be shown. Please try again. If it keeps happening, tell your administrator.
            </p>
            <button
              type="button"
              onClick={() => reset()}
              style={{ padding: '10px 18px', borderRadius: 10, border: '1px solid #1B211C', background: '#1B211C', color: '#FAF7F0', fontSize: 15, cursor: 'pointer' }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
