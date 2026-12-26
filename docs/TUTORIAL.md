# "See how it works" tutorial (`/how-it-works` and the landing section)

An in-app, scroll-driven stepper with three guides: **Patient** (find a medicine and reserve it, book a visit in person or by video), **Pharmacy** (handle an order, counter till, cash only) and **Hospital** (check in, consultation, prescription). No video yet: the screens are real app screenshots, the captions are short text in en / fr / rw.

## Where things live

| What | File |
|---|---|
| Component (tabs, rail, device frame) | `src/components/landing/HowItWorks.tsx`, `howto.css` |
| Steps, tap-ring positions, screenshot sizes | `src/lib/tutorial/tracks.ts`, `shotSizes.json` (written by the capture script) |
| Captions (`howto.*`) | `src/lib/i18n/{en,fr,rw}.ts` |
| Standalone page | `src/app/how-it-works/` |
| Landing section | `#tutorial` in `src/app/LandingClient.tsx` |
| Screenshots | `public/tutorial/<lang>/<track>/<n>.webp` (at most 60 KB each) |
| Capture script | `scripts/capture-tutorial-shots.mjs`, `scripts/tutorial/screens.mjs`, `scripts/tutorial/mocks.mjs` |

Step ids are globally unique and are the page anchors: `/how-it-works?track=pharmacy#till`.

## Regenerating the screenshots

```bash
npm run build && npx next start -p 3950 &
npm run tutorial:shots -- --base http://localhost:3950            # all languages and tracks
npm run tutorial:shots -- --lang fr --track patient --only patient/3
```

The script uses Playwright (needs a Chromium: `npx playwright install chromium`, or `CHROME_PATH=/path/to/chrome`) and `sharp` (installed with Next.js). It talks to no real API: every request to `http://localhost:4000` (override with `API_ORIGIN`) is answered from `scripts/tutorial/mocks.mjs`, sessions are fake cookies (the web app only decodes the token), the clock is fixed at 28 Dec 2026 07:00 UTC and the locale is set per language. Shots are taken at 2x pixel ratio and re-encoded to WebP at the best quality that fits 60 KB. All names, prices and dates are invented demo data.

Rules for the shots: cash only (the till shows only the Cash method; the other method buttons are removed from the captured DOM, not from the app), no payment provider anywhere, no real people.

Adding a step: add a screen to `scripts/tutorial/screens.mjs`, run the script, add the step id and tap position to `tracks.ts`, add `howto.steps.<id>` in the three dictionaries. `src/__tests__/tutorial/tracks.test.ts` checks that every step has a screenshot and captions in every language.

## Behaviour

- Tabs: `role="tablist"`, arrow keys, Home and End. `?track=` and `#step` deep links.
- From 960 px (motion allowed) the screens share one sticky device frame that changes per step (transform and clip-path only, never text opacity) with a tap ring. Below that, and under `prefers-reduced-motion`, every step is a plain list item with its own screen inline.
- The rail fills with a CSS scroll timeline (`animation-timeline: view()`); an IntersectionObserver sets the active step and the fallback fill elsewhere.
- Images are lazy with width and height set, so nothing shifts. Only the active step and its neighbours are mounted in the frame.
- CSP: CSS and one IntersectionObserver. No library, no eval, no new host.

## Untranslated app screens

The captured screens are the real app. Parts of the app are still English only (for example the Appointments page, the point of sale, the hospital portal), so fr and rw shots show some English. They will update when those pages are translated: re-run the script.

## Help entry points (in the app)

- `src/components/help/HelpButton.tsx`: a 44 px "?" in the top bar of the patient, pharmacy, branch, staff, hospital, super-admin and system-admin portals and in the cashier counter header. It opens the shared `Drawer` with the role's key tasks (links to `/how-it-works?track=<guide>#<step>`, titles reused from `howto.steps.*`) and a "Request a tutorial" block.
- The request block is a plain `mailto:` link to `SUPPORT_EMAIL` (`src/lib/constants.ts`) with topic, language and the person's own words. Nothing about the signed-in user is added. There is no back-end endpoint for tutorial requests yet; a route can replace the link later without touching the sheet.
- `src/components/help/HelpTourCard.tsx`: first-visit "60 second tour" card on the patient, pharmacy, branch, staff and hospital dashboards. Inline (never a modal), dismissible, remembered per role in `localStorage` key `evuze.tour.<role>` only.
- Which tasks each role sees: `src/components/help/helpTasks.ts`. Admins have no guide of their own yet, so they see one step from each guide.

## Language review pack (for a native speaker)

`scripts/language-review-pack.mjs` builds one folder a reviewer can open without logging in to any portal: `index.html` (per portal, per page: screenshots at 390x844 and 1440x900 in Kinyarwanda and French, and the visible strings with English, French, Kinyarwanda and a status), `strings.csv` (key, en, fr, rw, portal, page, status, reviewer_note) and the WebP screenshots (kept under 150 MB). It uses the mocked API of `scripts/qa/cases-all.mjs`, so no back end is needed:

```bash
npm run build && npx next start -p 3900 &
node scripts/language-review-pack.mjs --base http://localhost:3900 --out "/path/to/language-review-pack"
```

Status `CHECK` means the string uses a word that `docs/GLOSSARY.md` marks CHECK, or the Kinyarwanda equals the English. `DATA` is text that comes from the data. The folder is not committed.
