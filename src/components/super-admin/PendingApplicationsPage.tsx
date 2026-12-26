'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import PendingApplicationsScreen from './PendingApplicationsScreen';
import { PENDING_KINDS, readRows, type PendingApplication } from '@/lib/pendingApplications';

/**
 * Loads a pending list. The hospital endpoint is bounded: the body is a plain array and the
 * X-Total-Count / X-Next-Cursor headers describe paging, so "Load more" passes the cursor back.
 * The branch endpoint sends no such headers and returns everything.
 */
export default function PendingApplicationsPage({ kind }: { kind: 'BRANCH' | 'HOSPITAL' }) {
  const cfg = PENDING_KINDS[kind];
  const [rows, setRows] = useState<PendingApplication[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(0);

  const load = useCallback(
    async (cursor?: string) => {
      const run = ++alive.current;
      if (cursor) setLoadingMore(true);
      else {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await api.get(cfg.endpoint, cursor ? { params: { cursor } } : undefined);
        if (run !== alive.current) return;
        const next = readRows(res.data).map(cfg.normalize);
        setRows((prev) => (cursor ? [...prev, ...next] : next));
        const h = (res.headers ?? {}) as Record<string, string | undefined>;
        const t = Number(h['x-total-count']);
        setTotal(Number.isFinite(t) && h['x-total-count'] !== undefined ? t : null);
        setNextCursor(h['x-next-cursor'] || null);
      } catch (err) {
        if (run !== alive.current) return;
        if (!cursor) {
          setRows([]);
          setError(getErrorMessage(err));
        }
      } finally {
        if (run === alive.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [cfg],
  );

  useEffect(() => {
    void load();
    return () => {
      alive.current++;
    };
  }, [load]);

  return (
    <PendingApplicationsScreen
      kind={kind}
      rows={rows}
      total={total}
      loading={loading}
      loadingMore={loadingMore}
      error={error}
      onRefresh={() => void load()}
      onLoadMore={nextCursor ? () => void load(nextCursor) : undefined}
    />
  );
}
