# Web QA in CI (mocked, small subset)

Workflow: `.github/workflows/web-qa.yml` (separate from `ci.yml`). It builds the production app, starts it on port 3900 and runs
`scripts/qa-pages.mjs` with `scripts/qa/cases-ci.mjs`. The API is mocked inside the browser (Playwright routes), so there is no
back-end and no secret. English only, at 390x844 and 1440x900.

## What fails the job

| Check | Env | Rule |
|---|---|---|
| axe | always | any `serious` or `critical` violation |
| CSP | always | any `securitypolicyviolation` event |
| Horizontal scroll | always | `scrollWidth > innerWidth` |
| Controls under 44 px | `QA_TAP=1` | visible links, buttons, inputs, radios under 44 px high |
| Console errors | `QA_CONSOLE=1` | `console.error` from our own origin (third-party URLs ignored) |
| Page errors, wrong redirect, prepare step failing | always | uncaught exceptions, final path differs from the case path |

Portal cases set `tapTouchOnly: true`: the portal sidebar rows are deliberately 40 px on desktop (`AppSidebar`), so the 44 px rule is
checked at 390 only for those cases. Public pages are checked at both sizes.

## Covered

Landing `/`, `/find`, `/login`, `/signup`, `/forgot-password`, the patient booking drawer (open, hospital + doctor + day chosen, slots shown)
and the hospital admin staff page with the "Add staff" dialog open (with the department select) and its "email could not be delivered" state.

Not covered: other portals/roles, French and Kinyarwanda, real API contracts, real login, map pages, uploads, video, email, PWA/offline,
visual regression. Those stay in the local suites (`cases-all.mjs`, `cases-auth.mjs`, ...), unit tests and the staging checks.

## Failure handling

* Chromium is downloaded with up to 3 tries. Only that step may fail softly (`continue-on-error`); then the assertion steps are skipped
  and a warning annotation says so. Once a browser exists, every assertion step is a hard failure.
* On failure, screenshots of the failing views are uploaded as the `web-qa-screenshots` artifact (7 days). Passing runs upload nothing.
* Cached: npm, `.next/cache`, `~/.cache/ms-playwright`. Timeout 12 min (target about 5).

## Run locally

```bash
npm ci && npm run build
npx next start -p 3900 &                      # keep it running, stop it by pid afterwards
QA_TAP=1 QA_CONSOLE=1 QA_SHOT_ON_FAIL=1 \
  node scripts/qa-pages.mjs --base http://localhost:3900 --cases scripts/qa/cases-ci.mjs --out /tmp/qa-ci
```

Options: `--only <regex on case name>`, `--lang en|fr|rw`, `--tz <zone>`.
Env: `QA_TAP`, `QA_CONSOLE`, `QA_FULL` (full-page shots), `QA_SHOT_ON_FAIL`, `QA_CLIP` (report clipped text),
`CHROME_PATH` (a browser binary; `bundled` uses Playwright's Chromium from `npx playwright install chromium`; default is
`/usr/bin/google-chrome` when present), `API_ORIGIN` (default `http://localhost:4000`, must match `NEXT_PUBLIC_API_URL` at build time).
Run one heavy process at a time: build, then browser (about 1.5 GB for the browser run).

## Add a case

Add an object to `CASES` in `scripts/qa/cases-ci.mjs`:

```js
{ name: 'ci_my_page', role: 'PATIENT', user: M.PATIENT_USER, path: '/patient/x',
  api: [[/^\/things$/, [{ id: 1 }]], [/notifications/, []]],   // [regex on the path after /api, body or fn, method?]
  tapTouchOnly: true,                                           // only for portal shells
  async prepare(page) { await page.getByRole('button', { name: 'Open' }).click(); } }
```

Omit `role` for public pages. Unmocked calls answer `[]` and are listed as `(unmocked)`. Keep the subset small: each case runs twice
and the whole job should stay near 5 minutes. Put wider coverage in the local case files, not here.
