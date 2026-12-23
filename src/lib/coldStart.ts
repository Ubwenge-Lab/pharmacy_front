// Cold-start tolerance for the API (a sleeping Render instance takes ~60 s to wake).
//
// - GETs (and the first request after a long idle) get a 70 s timeout instead of 15 s.
// - Idempotent GETs are retried with backoff on timeout / 502 / 503 / 504. Writes
//   (POST/PUT/PATCH/DELETE) are retried ONLY when they already carry an
//   Idempotency-Key header, so a retry can never double-apply.
// - A calm "waking up the server" banner is shown when a request has been waiting
//   for more than 4 s, and hidden on the first real answer.
// - warmUpApi() pings /health/live once per page load, fire-and-forget.

import type { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';

export const COLD_TIMEOUT_MS = 70_000;
export const IDLE_AFTER_MS = 5 * 60_000;
export const BANNER_DELAY_MS = 4_000;
export const RETRY_DELAYS_MS = [1_000, 2_500, 5_000];
const RETRY_STATUS = new Set([502, 503, 504]);

type Cfg = InternalAxiosRequestConfig & { _coldTracked?: boolean; _coldAttempt?: number };

// ---- banner store (tiny external store; no React import here) ----
const listeners = new Set<() => void>();
let waking = false;
let pending = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let lastActivity = Date.now();

function emit() {
  listeners.forEach((l) => l());
}
function setWaking(v: boolean) {
  if (waking !== v) {
    waking = v;
    emit();
  }
}
export const wakeStore = {
  subscribe(l: () => void) {
    listeners.add(l);
    return () => void listeners.delete(l);
  },
  getSnapshot: () => waking,
  getServerSnapshot: () => false,
};

function begin() {
  pending += 1;
  if (!timer && !waking) {
    timer = setTimeout(() => {
      timer = null;
      if (pending > 0) setWaking(true);
    }, BANNER_DELAY_MS);
  }
}
/** A logical request finished (answered or finally failed). `answered` = the server replied. */
function settle(answered: boolean) {
  pending = Math.max(0, pending - 1);
  if (answered) lastActivity = Date.now();
  if (answered || pending === 0) {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    setWaking(false);
  }
}

/** Test helper. */
export function __resetColdStart() {
  listeners.clear();
  pending = 0;
  waking = false;
  lastActivity = Date.now();
  if (timer) clearTimeout(timer);
  timer = null;
  warmed = false;
}

const isIdempotent = (c: Cfg) => {
  const method = (c.method || 'get').toLowerCase();
  if (method === 'get' || method === 'head') return true;
  const h = c.headers as unknown as { get?: (k: string) => unknown; [k: string]: unknown } | undefined;
  return !!(h && (h.get ? h.get('Idempotency-Key') : h['Idempotency-Key']));
};

export function attachColdStart(instance: AxiosInstance): void {
  instance.interceptors.request.use((config: Cfg) => {
    const method = (config.method || 'get').toLowerCase();
    const idle = Date.now() - lastActivity > IDLE_AFTER_MS;
    if (method === 'get' || idle) config.timeout = Math.max(config.timeout ?? 0, COLD_TIMEOUT_MS);
    if (!config._coldTracked) {
      config._coldTracked = true;
      begin();
    }
    return config;
  });

  instance.interceptors.response.use(
    (res) => {
      const c = res.config as Cfg;
      if (c?._coldTracked) {
        c._coldTracked = false; // a later replay of this config (e.g. after a token refresh) is a new logical request
        settle(true);
      }
      return res;
    },
    async (error: AxiosError) => {
      const cfg = error.config as Cfg | undefined;
      if (!cfg || !cfg._coldTracked) return Promise.reject(error);
      const status = error.response?.status;
      const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
      const retryable = timedOut || (status !== undefined && RETRY_STATUS.has(status));
      const attempt = cfg._coldAttempt ?? 0;
      if (retryable && isIdempotent(cfg) && attempt < RETRY_DELAYS_MS.length) {
        cfg._coldAttempt = attempt + 1;
        await new Promise((r) => setTimeout(r, RETRY_DELAYS_MS[attempt]));
        return instance.request(cfg); // still the same logical request: banner stays up
      }
      // Final failure. A real non-gateway HTTP answer counts as "the server is awake".
      cfg._coldTracked = false;
      settle(status !== undefined && !RETRY_STATUS.has(status));
      return Promise.reject(error);
    },
  );
}

let warmed = false;
/** One fire-and-forget wake-up ping per page load. Never throws, never shows anything. */
export function warmUpApi(apiUrl: string): void {
  if (warmed || typeof fetch === 'undefined') return;
  warmed = true;
  try {
    // Health lives under the API prefix: <API base incl. /api>/health/live
    const base = new URL(apiUrl).toString().replace(/\/+$/, '');
    void fetch(`${base}/health/live`, { method: 'GET', mode: 'no-cors', credentials: 'omit', cache: 'no-store', keepalive: true }).catch(() => undefined);
  } catch {
    /* bad URL in env: nothing to wake */
  }
}
