import * as Sentry from '@sentry/nextjs';

// One small helper for failures the UI deliberately swallows (a list that falls back to empty, a
// session event that must not block the call, a background refresh). Builds on the existing Sentry
// set-up (sentryConfig / sentryScrub) and follows videoErrorReport: fixed message, tags only.
//
// Sent: message "Silent failure: <area>.<operation>", tags area/operation/error_code, fingerprint
// [area, operation, code]. Never sent: the error message or stack, URLs, request or response bodies,
// user data, tokens. Nothing is sent without a DSN (the SDK is then a no-op), and it never throws.
//
// Low noise: only server failures (HTTP 5xx) and unexpected non-HTTP errors (a TypeError in a
// handler, say) are worth an event. 4xx answers (expired session, not found, no access), cancelled
// requests and plain network drops are expected on real phones and are ignored. Each fingerprint
// is sent at most once per 15 minutes per browser tab, and at most 10 events per hour.

export type FailureArea =
  | 'auth'
  | 'appointments'
  | 'clinical'
  | 'dashboard'
  | 'notifications'
  | 'consultation'
  | 'render';

export const DEDUPE_WINDOW_MS = 15 * 60_000;
export const MAX_PER_HOUR = 10;
const HOUR_MS = 60 * 60_000;
const MAX_FINGERPRINTS = 100;

const seen = new Map<string, number>();
let windowStart = 0;
let sentInWindow = 0;

/** Test helper. */
export function resetFailureState(): void {
  seen.clear();
  windowStart = 0;
  sentInWindow = 0;
}

const SAFE = /^[A-Za-z0-9_.:-]{1,40}$/;

/** `HTTP503`, a short error class name, or null when the failure is expected and not worth reporting. */
export function failureCode(error: unknown): string | null {
  try {
    const e = error as
      | { response?: { status?: unknown }; code?: unknown; name?: unknown }
      | null
      | undefined;
    const status = e?.response?.status;
    if (typeof status === 'number') return status >= 500 ? `HTTP${status}` : null;
    const name = typeof e?.name === 'string' ? e.name : '';
    const code = typeof e?.code === 'string' ? e.code : '';
    // Cancelled requests and plain network drops (no response at all) are routine.
    if (name === 'AbortError' || name === 'CanceledError' || code === 'ERR_CANCELED') return null;
    if (code === 'ERR_NETWORK' || code === 'ECONNABORTED' || code === 'ETIMEDOUT') return null;
    return SAFE.test(name) ? name : 'Error';
  } catch {
    return 'Error';
  }
}

/** Reports one swallowed failure. `area` and `operation` are fixed strings, never user input. */
export function reportFailure(
  area: FailureArea,
  operation: string,
  error?: unknown,
  now: number = Date.now(),
): boolean {
  try {
    const code = failureCode(error);
    if (code === null) return false;
    const key = `${area}|${operation}|${code}`;
    if (now - windowStart >= HOUR_MS) {
      windowStart = now;
      sentInWindow = 0;
    }
    const last = seen.get(key);
    if (last !== undefined && now - last < DEDUPE_WINDOW_MS) return false;
    if (sentInWindow >= MAX_PER_HOUR) return false;
    if (last === undefined && seen.size >= MAX_FINGERPRINTS) seen.clear();
    seen.set(key, now);
    sentInWindow += 1;
    Sentry.withScope((scope) => {
      scope.setLevel('error');
      scope.setTag('area', area);
      scope.setTag('operation', `${area}.${operation}`);
      scope.setTag('error_code', code);
      scope.setFingerprint([area, operation, code]);
      Sentry.captureMessage(`Silent failure: ${area}.${operation}`);
    });
    return true;
  } catch {
    return false; // reporting must never break the page
  }
}
