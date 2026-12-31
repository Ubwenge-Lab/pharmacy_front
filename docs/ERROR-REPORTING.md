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

### How to verify source maps

**1. In the Vercel build log** (Deployment > Building), search for `[sentry]`. You should see:

```
[sentry] source maps: ON -> org=ubwenge-lab project=evuze-web release=<7 characters of the commit>
[sentry] env overrides: SENTRY_ORG=... SENTRY_PROJECT=... SENTRY_PROJECT_FORCE=...
```

If the first line says `OFF (SENTRY_AUTH_TOKEN not set at build time)`, the token is not visible to that build (check the variable is enabled for that environment, Production or Preview). The second line shows the `SENTRY_ORG` / `SENTRY_PROJECT` values Vercel passed in (not secrets). The Vercel Sentry integration may set `SENTRY_PROJECT` to the back-end project; the web build ignores that and always uploads to `evuze-web`, and prints a `[sentry] WARNING ... ignoring it` line when it does. Set `SENTRY_PROJECT_FORCE=true` only if you really want the env value used. A failed upload prints `[sentry] source map upload FAILED (build continues): <reason>` (for example `Invalid org token (http status: 401)`); the deploy still goes live.

**2. On the live site.** When the upload step runs, Sentry stamps every JavaScript file with a hidden "debug ID" so it can match an error to its source map. In plain English: open the site, open DevTools > Network, click one of the `/_next/static/chunks/*.js` files and search it for `_sentryDebugIds`. If you find it (it contains a long id in the form `xxxxxxxx-xxxx-...`), the upload ran for that build. If no app chunk contains it, no upload happened for the build that is live. From a terminal: `curl -s https://<site>/_next/static/chunks/<file>.js | grep -c _sentryDebugIds` prints 1 or more when stamped.

## What the owner must set in Vercel

| Name | Value | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SENTRY_DSN` | the evuze-web DSN | turns reporting on (already set) |
| `SENTRY_AUTH_TOKEN` | organisation token, scope `org:ci` | source map upload (build only; keep it out of `NEXT_PUBLIC_*`) |
| `SENTRY_ORG` | `ubwenge-lab` | optional, this is the default |
| `SENTRY_PROJECT` | `evuze-web` | optional; any other value is ignored unless `SENTRY_PROJECT_FORCE=true` |
| `SENTRY_DSN` | same DSN | optional, server and edge fall back to `NEXT_PUBLIC_SENTRY_DSN` |


## Content-Security-Policy

`connect-src` allows `https://*.sentry.io` and the DSN origin (`src/lib/csp.ts`); `worker-src blob:` is there for Replay's compression worker. Nothing else was opened for error reporting.

## Finding one error

Take the `requestId` tag (or the id shown with the error) to System admin > Error lookup, or search `requestId:<id>` in Sentry.

## Silent failures: what is reported and how to read it

Some failures are swallowed on purpose so the page keeps working (a list falls back to empty, a call event must not block the call, a background refresh). `reportFailure(area, operation, error)` in `src/lib/reportFailure.ts` makes them visible without noise.

- Event: message `Silent failure: <area>.<operation>`, tags `area`, `operation` (`<area>.<operation>`) and `error_code`, fingerprint `[area, operation, code]`. The code is `HTTP<status>` or a short error class name. No error message, URL, request or response body, or user data is sent.
- Only server failures (HTTP 5xx) and unexpected non-HTTP errors are reported. 4xx answers, cancelled requests and plain network drops are expected on real phones and are ignored.
- Each fingerprint is sent at most once per 15 minutes per tab, and at most 10 events per hour. Without a DSN nothing is sent. It never throws.
- Areas: `auth` (`init`, `init-refresh`, `logout`, `logout-after-password-change`, `staff-permissions`), `appointments`, `clinical` (vitals, prescriptions, admissions), `dashboard`, `notifications`, `consultation` (`session-event`), and `render`.
- `src/app/global-error.tsx` reports an error thrown while rendering (tag `operation:render.uncaught`) and shows a plain "Something went wrong / Try again" screen. Before this, such errors reached no one.
- Alert on the `operation` tag (for example `operation:auth.*`) or on `area`.

Not reported on purpose: expected 4xx, storage-blocked or clipboard fallbacks, optimistic UI, and screens that already show their own error state to the user.
