// The guest search carries the typed medicine and (only if the visitor tapped
// "Use my location") rounded lat/lng in the query string of one GET request.
// Error/performance tooling must not keep those URLs, so strip the query
// string from any URL that targets the public search routes.

const GUEST_PATHS = ['/availability/public', '/medications/suggest'];

export function scrubGuestUrl<T>(url: T): T {
  if (typeof url !== 'string') return url;
  if (!GUEST_PATHS.some((p) => url.includes(p))) return url;
  const i = url.search(/[?#]/);
  return (i === -1 ? url : url.slice(0, i)) as unknown as T;
}

export function scrubSentryBreadcrumb<B extends { data?: any } | null>(crumb: B): B {
  if (crumb?.data && typeof crumb.data === 'object') {
    for (const key of ['url', 'to', 'from']) {
      if (key in crumb.data) crumb.data[key] = scrubGuestUrl(crumb.data[key]);
    }
  }
  return crumb;
}

export function scrubSentryEvent<E extends Record<string, any>>(event: E): E {
  if (event.request?.url) event.request.url = scrubGuestUrl(event.request.url);
  if (event.request?.query_string) {
    if (typeof event.request.url === 'string' && GUEST_PATHS.some((p) => event.request.url.includes(p))) {
      delete event.request.query_string;
    }
  }
  if (Array.isArray(event.breadcrumbs)) event.breadcrumbs.forEach(scrubSentryBreadcrumb);
  if (Array.isArray(event.spans)) {
    for (const span of event.spans) {
      if (typeof span.description === 'string') {
        span.description = span.description.replace(/(\/(?:availability\/public|medications\/suggest))[^\s]*/g, '$1');
      }
      if (span.data && typeof span.data === 'object') {
        for (const k of Object.keys(span.data)) {
          if (typeof span.data[k] === 'string') span.data[k] = scrubGuestUrl(span.data[k]);
        }
      }
    }
  }
  return event;
}
