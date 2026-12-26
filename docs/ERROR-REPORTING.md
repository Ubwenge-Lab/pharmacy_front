# Error reporting (Sentry)

Errors from the web app go to the Sentry project **evuze-web** (organisation `ubwenge-lab`). Without a DSN nothing starts and nothing is sent.

## How it starts

| Runtime | File | Notes |
|---|---|---|
| Browser | `src/instrumentation-client.ts` | Replay and console capture live here. Role tag and an opaque user id come from the session cookies. |
| Node server | `src/instrumentation.ts` -> `sentry.server.config.ts` | `onRequestError` reports errors thrown while rendering. |
| Edge | `src/instrumentation.ts` -> `sentry.edge.config.ts` | Same options, no replay. |

All three call `initSentry()` in `src/lib/sentryConfig.ts`. The scrubbers are in `src/lib/sentryScrub.ts` (plus the guest-search rules in `src/lib/guestPrivacy.ts`) and run on every error, every transaction and every breadcrumb.

## What is captured

- Uncaught errors, unhandled promise rejections, `console.error` calls (not `warn`), and errors thrown while rendering on the server.
- The route shape (`/patient/orders/:id`), the release (Vercel commit sha), the environment (`production`, `preview`), browser and device family.
- Tags: `role` (browser only), `requestId` (from the `x-request-id` header or the `correlationId` in the error body of a failed API call), `http.status`, `api.route` (method and route template).
- User: an opaque id only. Never e-mail, name, phone or IP (`sendDefaultPii` is off).
- Traces: 10% of requests in production and preview, none in development.
- Replay: only when an error happens, 10% of those sessions, never routine sessions. All text, all inputs and all media are masked or blocked.

## What is never captured

- Request or response bodies, cookies, `Authorization` and any other header except the user agent.
- Query strings (any URL), and ids in paths: UUIDs, long hex, numbers and long mixed ids become `:id`; e-mail segments become `:email`.
- E-mail addresses, phone numbers and 16-digit national ids inside messages, breadcrumbs, tags and extra data (replaced with `[email]`, `[phone]`, `[id]`). Fields named like password, token, secret, cookie, email, phone, address, name or birth date are replaced with `[Filtered]`.
- Guest medicine searches and rounded coordinates (query string removed).
- No "report a bug" widget is shown; there is no free-text feedback channel.
- Noise filtered out: browser resize loops, offline fetch failures, non-error rejections.

## Source maps

`next.config.ts` uploads source maps to project `evuze-web` during `next build` **only when `SENTRY_AUTH_TOKEN` is set**. Without it the plugin does nothing and the build is unaffected. An upload failure is a warning, never a build failure. Maps are deleted from the build output after upload, so the public bundle ships none. The release is the Vercel commit sha (`VERCEL_GIT_COMMIT_SHA`), the same value the running app reports.

## What the owner must set in Vercel

| Name | Value | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SENTRY_DSN` | the evuze-web DSN | turns reporting on (already set) |
| `SENTRY_AUTH_TOKEN` | organisation token, scope `org:ci` | source map upload (build only; keep it out of `NEXT_PUBLIC_*`) |
| `SENTRY_ORG` | `ubwenge-lab` | optional, this is the default |
| `SENTRY_PROJECT` | `evuze-web` | optional, this is the default |
| `SENTRY_DSN` | same DSN | optional, server and edge fall back to `NEXT_PUBLIC_SENTRY_DSN` |


## Content-Security-Policy

`connect-src` allows `https://*.sentry.io` and the DSN origin (`src/lib/csp.ts`); `worker-src blob:` is there for Replay's compression worker. Nothing else was opened for error reporting.

## Finding one error

Take the `requestId` tag (or the id shown with the error) to System admin > Error lookup, or search `requestId:<id>` in Sentry.
