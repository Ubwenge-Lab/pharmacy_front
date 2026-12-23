import * as Sentry from '@sentry/nextjs'
import { scrubSentryBreadcrumb, scrubSentryEvent } from '@/lib/guestPrivacy'

Sentry.init({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    tracesSampleRate: 0.1, // 10% of page loads, not every one
    debug: false,
    // Guest search URLs carry the query and rounded coordinates: never keep them.
    beforeBreadcrumb: (crumb) => scrubSentryBreadcrumb(crumb),
    beforeSend: (event) => scrubSentryEvent(event),
    beforeSendTransaction: (event) => scrubSentryEvent(event),
    replaysSessionSampleRate: 0, // no routine session recordings: errors only
    replaysOnErrorSampleRate: 1.0, // still record the session around an error
    integrations: [
        Sentry.replayIntegration({
            // Strict privacy mode: masks all text with *** to protect patient data
            maskAllText: true,
            blockAllMedia: true,
        }),
        Sentry.feedbackIntegration({
            // Adds a "Report a Bug" popup automatically when an error occurs
            colorScheme: "system",
            autoInject: true,
        }),
        Sentry.captureConsoleIntegration({ levels: ["warn", "error"] })
    ],
})
