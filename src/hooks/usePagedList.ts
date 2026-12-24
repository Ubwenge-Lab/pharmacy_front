import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import api from '@/lib/api';
import { fetchPage, PAGE_LIMIT } from '@/lib/paging';

/**
 * A bounded list (GET /orders/pharmacy-orders, GET /prescriptions/branch): the newest `PAGE_LIMIT`
 * rows first, then "Load more" follows X-Next-Cursor. The body stays an array; paging info is in the
 * X-Total-Count / X-Next-Cursor headers. An older server that sends no headers just yields one page.
 */
export function usePagedList<T extends { id: string }>(url: string, opts: { params?: Record<string, string | number> } = {}) {
  const paramsKey = JSON.stringify(opts.params ?? {});
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const ctl = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    ctl.current?.abort();
    const c = new AbortController();
    ctl.current = c;
    setLoading(true);
    setError(null);
    setLoadMoreFailed(false);
    try {
      const page = await fetchPage<T>(api, url, { limit: PAGE_LIMIT, params: JSON.parse(paramsKey), signal: c.signal });
      if (c.signal.aborted) return;
      setItems(page.items);
      setTotal(page.total);
      setNextCursor(page.nextCursor);
    } catch (err) {
      if (c.signal.aborted) return;
      setError(err instanceof Error && err.message ? err.message : 'Something went wrong');
    } finally {
      if (!c.signal.aborted) setLoading(false);
    }
  }, [url, paramsKey]);

  useEffect(() => {
    load();
    return () => ctl.current?.abort();
  }, [load]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    try {
      const page = await fetchPage<T>(api, url, { limit: PAGE_LIMIT, cursor: nextCursor, params: JSON.parse(paramsKey) });
      setItems((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...page.items.filter((r) => !seen.has(r.id))];
      });
      if (page.total !== null) setTotal(page.total);
      // a page that adds nothing ends the list, so a stuck cursor cannot loop
      setNextCursor(page.items.length ? page.nextCursor : null);
    } catch {
      setLoadMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, url, paramsKey]);

  return {
    items,
    setItems: setItems as Dispatch<SetStateAction<T[]>>,
    /** X-Total-Count, or the loaded count when the server did not send it */
    total: total ?? items.length,
    hasMore: nextCursor !== null,
    loading,
    error,
    loadingMore,
    loadMoreFailed,
    loadMore,
    refetch: load,
  };
}
