// Browser-only parts of the error reporting set-up (these SDK functions are not in the server or edge builds).
import * as Sentry from '@sentry/nextjs';

/** Replay: errors only, everything masked. Console capture: errors only (warnings would flood the free quota). */
export function clientIntegrations() {
  return [
    Sentry.replayIntegration({ maskAllText: true, maskAllInputs: true, blockAllMedia: true }),
    Sentry.captureConsoleIntegration({ levels: ['error'] }),
  ];
}
