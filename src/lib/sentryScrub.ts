// Privacy scrubbing for error reports, shared by the browser, server and edge runtimes.
// Nothing here may throw: a scrubber that fails must not take the error report (or the page) with it.
//
// Rules: no request bodies, cookies or credentials; no query strings; URLs keep their route shape
// (ids become :id); e-mail addresses, phone numbers and national ids are replaced inside any text;
// the only user field that survives is an opaque id.

import { scrubSentryEvent } from '@/lib/guestPrivacy';

type Loose = Record<string, any>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX_ID = /^[0-9a-f]{16,}$/i;
const SECRET_KEY = /pass(word)?|secret|token|authorization|cookie|credential|session|e-?mail|phone|msisdn|national|nid|address|first_?name|last_?name|full_?name|dob|birth/i;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const NATIONAL_ID = /(?<!\d)\d{16}(?!\d)/g;
const PHONE = /(?<![\w.])(?:\+|00)?\d(?:[\s.-]?\d){8,13}(?![\w])/g;

/** One path segment: ids (uuid, long hex, numbers, anything with digits that is long) become :id, e-mails :email. */
function templateSegment(seg: string): string {
  if (!seg) return seg;
  let s = seg;
  try { s = decodeURIComponent(seg); } catch { /* keep raw */ }
  if (s.includes('@')) return ':email';
  if (UUID.test(s) || HEX_ID.test(s) || /^\d+$/.test(s)) return ':id';
  if (s.length >= 12 && /\d/.test(s) && /[A-Za-z]/.test(s)) return ':id';
  return seg;
}

/** `https://x.test/api/orders/9f2...?email=a@b.c#top` -> `https://x.test/api/orders/:id`. Non-URLs are returned redacted. */
export function routeTemplate(url: string): string {
  try {
    const cut = url.search(/[?#]/);
    const base = cut === -1 ? url : url.slice(0, cut);
    const m = /^([a-z][a-z0-9+.-]*:\/\/[^/]*)?(.*)$/i.exec(base);
    const origin = m?.[1] ?? '';
    const path = (m?.[2] ?? '').split('/').map(templateSegment).join('/');
    return `${origin}${path}`;
  } catch {
    return '[url]';
  }
}

export function redactText(text: string): string {
  try {
    return text.replace(EMAIL, '[email]').replace(NATIONAL_ID, '[id]').replace(PHONE, '[phone]');
  } catch {
    return '[text]';
  }
}

function redactDeep(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return redactText(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth > 6) return '[deep]';
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redactDeep(v, depth + 1));
  const out: Loose = {};
  for (const [k, v] of Object.entries(value as Loose)) {
    out[k] = SECRET_KEY.test(k) ? '[Filtered]' : redactDeep(v, depth + 1);
  }
  return out;
}

const URL_KEYS = ['url', 'to', 'from', 'http.url', 'url.full', 'http.target', 'url.path'];
const DROP_KEYS = ['http.query', 'url.query', 'query', 'body', 'request_body', 'data'];

function scrubUrlFields(data: Loose | undefined) {
  if (!data || typeof data !== 'object') return;
  for (const k of URL_KEYS) if (typeof data[k] === 'string') data[k] = routeTemplate(data[k]);
  for (const k of DROP_KEYS) if (k in data && k !== 'data') delete data[k];
}

export function scrubBreadcrumb<B extends Loose | null>(crumb: B): B {
  try {
    if (!crumb) return crumb;
    if (typeof crumb.message === 'string') crumb.message = redactText(crumb.message);
    if (crumb.data && typeof crumb.data === 'object') {
      scrubUrlFields(crumb.data);
      crumb.data = redactDeep(crumb.data) as Loose;
    }
  } catch { /* keep going */ }
  return crumb;
}

/** Only an opaque id may stay on the user. */
function scrubUser(event: Loose) {
  const id = event.user?.id;
  event.user = typeof id === 'string' || typeof id === 'number' ? { id: String(id) } : undefined;
  if (!event.user) delete event.user;
}

export function scrubEvent<E extends Loose>(input: E): E {
  const event = input as Loose;
  try {
    scrubSentryEvent(event);
    if (event.request) {
      const r = event.request as Loose;
      delete r.data;
      delete r.cookies;
      delete r.query_string;
      delete r.env;
      const ua = r.headers && typeof r.headers === 'object' ? (r.headers['User-Agent'] ?? r.headers['user-agent']) : undefined;
      r.headers = ua ? { 'User-Agent': ua } : undefined;
      if (!r.headers) delete r.headers;
      if (typeof r.url === 'string') r.url = routeTemplate(r.url);
    }
    scrubUser(event);
    if (typeof event.transaction === 'string') event.transaction = routeTemplate(event.transaction);
    if (typeof event.message === 'string') event.message = redactText(event.message);
    if (event.logentry?.message) event.logentry.message = redactText(String(event.logentry.message));
    for (const ex of event.exception?.values ?? []) {
      if (typeof ex.value === 'string') ex.value = redactText(ex.value);
    }
    if (Array.isArray(event.breadcrumbs)) event.breadcrumbs.forEach(scrubBreadcrumb);
    if (event.extra) event.extra = redactDeep(event.extra);
    if (event.tags && typeof event.tags === 'object') {
      for (const k of Object.keys(event.tags)) {
        if (typeof event.tags[k] === 'string') event.tags[k] = redactText(event.tags[k]);
      }
    }
    if (event.contexts && typeof event.contexts === 'object') {
      // keep the shape of device/os/browser/trace; redact strings everywhere else
      for (const k of Object.keys(event.contexts)) {
        if (!['trace', 'device', 'os', 'browser', 'runtime', 'app', 'culture'].includes(k)) event.contexts[k] = redactDeep(event.contexts[k]);
      }
      scrubUrlFields(event.contexts.trace?.data);
    }
    if (Array.isArray(event.spans)) {
      for (const span of event.spans) {
        if (typeof span.description === 'string') span.description = routeTemplate(redactText(span.description)).replace(/\s+/g, ' ');
        scrubUrlFields(span.data);
      }
    }
  } catch { /* an unscrubbable part is dropped rather than risk sending it */
    delete event.request; delete event.extra; delete event.user;
  }
  return input;
}

const REQUEST_ID = /^[A-Za-z0-9._-]{8,128}$/;

/**
 * Tags a report with what a failed API call tells us: the server's request id (x-request-id header, or the
 * correlationId in the error body), the status and the route template. Reads the original axios-style error.
 */
export function tagFromApiError(event: Loose, hint?: { originalException?: unknown }): void {
  try {
    const err = hint?.originalException as Loose | undefined;
    const res = err?.response;
    if (!res) return;
    const hdr = res.headers && (typeof res.headers.get === 'function' ? res.headers.get('x-request-id') : res.headers['x-request-id']);
    const fromBody = res.data && typeof res.data === 'object' ? res.data.correlationId : undefined;
    const id = [hdr, fromBody].find((v) => typeof v === 'string' && REQUEST_ID.test(v));
    event.tags = { ...(event.tags ?? {}) };
    if (id) event.tags.requestId = id;
    if (typeof res.status === 'number') event.tags['http.status'] = String(res.status);
    if (typeof err?.config?.url === 'string') {
      event.tags['api.route'] = `${String(err.config.method ?? 'get').toUpperCase()} ${routeTemplate(err.config.url)}`;
    }
  } catch { /* tags are optional */ }
}
