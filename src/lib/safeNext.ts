// Post-login return path ("?next="). Only same-origin, app-internal paths under
// an allow-list of prefixes are accepted, so a crafted link can never send a
// freshly signed-in user to another site (open redirect).

const ALLOWED_PREFIXES = ['/find', '/patient', '/cashier'];
const BASE = 'http://evuze.invalid';

/** Returns a safe same-origin path (path + query, no hash) or null. */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value || value.length > 300) return null;
  // Must be a single-slash relative path. Rejects "//host", "/\host", "http:", "javascript:" and control chars.
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return null;
  if (/[\u0000-\u001f\u007f]/.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return null;
  }
  if (url.origin !== BASE) return null;
  const path = url.pathname;
  const allowed = ALLOWED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
  if (!allowed) return null;
  return `${path}${url.search}`;
}

/** Append a validated `next` to an auth link, e.g. withNext('/login', '/find/branch/1'). */
export function withNext(authPath: string, next: unknown): string {
  const safe = safeNextPath(next);
  return safe ? `${authPath}?next=${encodeURIComponent(safe)}` : authPath;
}

/** /verify-email?email=..&next=.. — `next` only when it validates. */
export function verifyEmailUrl(email: string, next: unknown): string {
  const safe = safeNextPath(next);
  return `/verify-email?email=${encodeURIComponent(email)}${safe ? `&next=${encodeURIComponent(safe)}` : ''}`;
}

// The verification code is typed into /verify-email, which may be opened from a
// different tab or from an old link without ?next=. The validated path (never an
// email or a token) is kept in sessionStorage so the return path survives that.
const NEXT_KEY = 'evuze.auth.next';

export function rememberNext(next: unknown): void {
  const safe = safeNextPath(next);
  try {
    if (safe) sessionStorage.setItem(NEXT_KEY, safe);
  } catch {
    /* storage blocked: the ?next= in the URL still works */
  }
}

/** Validated next from the URL value, else from sessionStorage. Re-validated on read. */
export function recallNext(fromUrl: unknown): string | null {
  const url = safeNextPath(fromUrl);
  if (url) return url;
  try {
    return safeNextPath(sessionStorage.getItem(NEXT_KEY));
  } catch {
    return null;
  }
}

export function forgetNext(): void {
  try {
    sessionStorage.removeItem(NEXT_KEY);
  } catch {
    /* ignore */
  }
}
