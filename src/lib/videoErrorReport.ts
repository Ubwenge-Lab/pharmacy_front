import * as Sentry from '@sentry/nextjs';

/**
 * Reports that the video provider script did not load. Fixed message and a single tag only:
 * no room name, token, URL or user detail is sent. Safe without a DSN (the SDK is then a no-op).
 */
export function reportVideoScriptFailure(): void {
  try {
    Sentry.captureMessage('Video provider script failed to load', { level: 'warning', tags: { area: 'video' } });
  } catch {
    /* reporting must never break the room */
  }
}
