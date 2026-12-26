// Helpers for the back-end's bounded lists (GET /orders/my-orders, /orders/pharmacy-orders,
// /prescriptions/branch, GET /notifications).
//
// Contract: the body is still a plain array (newest first), capped at 100 rows by default
// (`limit` up to 200). Paging info travels in response headers, both exposed via CORS:
//   X-Total-Count  total rows the caller owns
//   X-Next-Cursor  pass back as `?cursor=` for the next page; absent on the last page
// There is no count-only or unread-filter endpoint, so unread counters are computed from
// loaded pages and flagged as a lower bound ("N+") when more pages remain.

import type { AxiosInstance } from 'axios';

export const PAGE_LIMIT = 200;
export const DEFAULT_MAX_PAGES = 5;
/** Cap for dashboards/analytics that aggregate over every row: 10 pages of 200 = 2000 rows. */
export const AGGREGATE_MAX_PAGES = 10;

export interface PageInfo {
  total: number | null;
  nextCursor: string | null;
}

type HeaderBag = { get?: (k: string) => unknown; [k: string]: unknown } | undefined | null;

function header(headers: HeaderBag, name: string): string | null {
  if (!headers) return null;
  const lower = name.toLowerCase();
  let v: unknown;
  if (typeof headers.get === 'function') v = headers.get(name);
  if (v == null) {
    const key = Object.keys(headers).find((k) => k.toLowerCase() === lower);
    if (key) v = headers[key];
  }
  if (v == null) return null;
  const s = String(v).trim();
  return s ? s : null;
}

export function readPageInfo(headers: HeaderBag): PageInfo {
  const rawTotal = header(headers, 'x-total-count');
  const n = rawTotal === null ? NaN : Number(rawTotal);
  return {
    total: Number.isFinite(n) && n >= 0 ? n : null,
    nextCursor: header(headers, 'x-next-cursor'),
  };
}

export interface Page<T> extends PageInfo {
  items: T[];
}

type Getter = Pick<AxiosInstance, 'get'>;

/** One page. `url` may already carry a query string (e.g. `/notifications?userType=patient`). */
export async function fetchPage<T>(
  client: Getter,
  url: string,
  opts: { cursor?: string | null; limit?: number; params?: Record<string, string | number>; signal?: AbortSignal } = {},
): Promise<Page<T>> {
  const params: Record<string, string | number> = { ...(opts.params ?? {}) };
  if (opts.limit) params.limit = opts.limit;
  if (opts.cursor) params.cursor = opts.cursor;
  const res = await client.get(url, opts.signal ? { params, signal: opts.signal } : { params });
  const body = (res.data as { data?: unknown } | unknown[] | null | undefined);
  const raw = Array.isArray(body) ? body : (body as { data?: unknown } | null | undefined)?.data;
  return { items: Array.isArray(raw) ? (raw as T[]) : [], ...readPageInfo(res.headers as HeaderBag) };
}

export interface AllPages<T> {
  items: T[];
  /** Total from X-Total-Count when sent, else the number of rows loaded. */
  total: number;
  /** True when rows remain on the server (we stopped at maxPages). */
  hasMore: boolean;
  nextCursor: string | null;
}

/** Follow X-Next-Cursor until exhausted or `maxPages` is reached. A failure on a later page keeps what was loaded. */
export async function fetchAllPages<T>(
  client: Getter,
  url: string,
  opts: { limit?: number; maxPages?: number; params?: Record<string, string | number>; signal?: AbortSignal } = {},
): Promise<AllPages<T>> {
  const limit = opts.limit ?? PAGE_LIMIT;
  const maxPages = opts.maxPages ?? DEFAULT_MAX_PAGES;
  const first = await fetchPage<T>(client, url, { limit, params: opts.params, signal: opts.signal });
  const items = [...first.items];
  let total = first.total;
  let cursor = first.nextCursor;
  for (let i = 1; cursor && i < maxPages; i += 1) {
    let page: Page<T>;
    try {
      page = await fetchPage<T>(client, url, { limit, cursor, params: opts.params, signal: opts.signal });
    } catch {
      if (opts.signal?.aborted) throw new Error('aborted');
      break;
    }
    items.push(...page.items);
    if (page.total !== null) total = page.total;
    // a cursor that does not advance would loop forever
    cursor = page.items.length === 0 || page.nextCursor === cursor ? null : page.nextCursor;
  }
  return { items, total: total ?? items.length, hasMore: !!cursor, nextCursor: cursor };
}

/** "99" or "99+" when the figure is only a lower bound. */
export function countLabel(n: number, lowerBound: boolean): string {
  return lowerBound ? `${n}+` : String(n);
}
