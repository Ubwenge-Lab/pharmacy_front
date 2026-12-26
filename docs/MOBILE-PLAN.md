# Mobile plan — E-Vuze patient app (Flutter)

Status: **not started**. Nothing in `evuze_mobile` has been touched.
Gate: begins after web Wave 2 (patient + doctor parity) closes.

## Principles

- The app is the patient product; the web stays the shop window.
- No provider keys ship in the app — routing, payments and OCR go through our API.
- Offline-first for read paths: cache the last availability result and the order list.
- Phone-first, low-end Android: 360×640 must be usable.

## Phase 0 — Preparation (2–3 days)

| Task | Output |
|---|---|
| Freeze API contract | `docs/API-CONTRACT.md`: `/auth/login|refresh`, `/availability`, `/availability/delivery-quote`, `/availability/location`, `/orders`, `/orders/my-orders` |
| Port design tokens | `AppTheme`: canvas, tile, ink, muted, rule, action, press, wash, clay; Fraunces/Inter fonts |
| Project scaffolding | `flutter create`, env flavours (dev/prod), lint rules, CI job that runs `flutter analyze` + `flutter test` |
| HTTP layer | `dio` with interceptors: bearer, 401 → refresh once → retry, typed errors |

**Acceptance:** app boots to a themed empty shell on both flavours; CI green.

## Phase 1 — Authentication, location, availability (2 weeks)

| Screen | Behaviour |
|---|---|
| Welcome / Sign in | Email → Continue → password, matching web. Errors inline, no dead ends |
| Consent sheet | Explains what location is used for; "Use my area instead" path that never asks again |
| Search | Debounced query, recent searches stored locally |
| Results | Branch list ranked by distance; price, stock, prescription flag, delivery eligibility; pull to refresh |
| Branch detail | Address, phone, hours, map snippet, **Directions** via `url_launcher` |
| Orders (read-only) | Status, items, pharmacy, total |

**API:** `/availability` with `lat/lng`; `PATCH /availability/location` only after consent.
**Map:** `flutter_map` + Esri Light Gray tiles (same as web); markers from the same data.
**Acceptance:**
- Search "amoxicillin" returns ≥1 branch from the seeded DB, sorted by distance.
- Declining location still returns results around Kigali centre, with the caveat shown.
- Session survives app restart; expired token refreshes without a re-login.

## Phase 2 — Ordering (2 weeks)

| Screen | Behaviour |
|---|---|
| Branch sheet | Quantity, pickup/delivery, delivery quote (fee + ETA) |
| Checkout | Address capture (map pin optional), CASH only, explicit "pay on collection/delivery" |
| Confirmation | Order number, what happens next |
| Order tracking | Status timeline, pharmacy contact |

**API:** `POST /orders` (type, items, address, `paymentMethod: CASH`), `GET /orders/my-orders`.
**Acceptance:** an order placed in the app appears in the web pharmacist queue with the same number; stock decrements.

## Phase 3 — Blocked or deferred

| Feature | Blocker |
|---|---|
| Mobile money / card | Flutterwave keys |
| Appointments booking | Slot UI on web first; then mirror |
| Push notifications | Needs FCM project + device tokens in API |
| Prescription scan upload | R2 bucket + OCR assist decision execution |

## Risks

1. **Rate limit** (100 req/min/IP) — mobile retries will trip it; raise or key it per account before launch.
2. **Location privacy** — consent must be explicit and revocable in-app; the endpoint already refuses to store without it.
3. **Low-end devices** — map tiles are the heaviest asset; cache and downscale.
4. **No name in login payload** — profile must be fetched separately; do not greet with the email local-part.

## Definition of done for the app

A patient can: sign in, consent (or decline) to location, find a medicine in stock nearby, see how far and how much, get directions, place a cash order, and track it — on a 360px Android device, with the same words and colours as the web.
