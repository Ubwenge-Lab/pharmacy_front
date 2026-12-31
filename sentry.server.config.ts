import { initSentry } from '@/lib/sentryConfig'

initSentry('server', {
    dsn: process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN,
    release: process.env.NEXT_PUBLIC_APP_RELEASE || undefined,
    environment: process.env.NEXT_PUBLIC_APP_ENV || process.env.NODE_ENV,
})
