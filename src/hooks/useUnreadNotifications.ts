import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { fetchAllPages, fetchPage, PAGE_LIMIT } from '@/lib/paging';
import { reportFailure } from '@/lib/reportFailure';

type Notif = { id?: string; isRead?: boolean; [k: string]: unknown };

/**
 * Loads the newest notifications (following X-Next-Cursor for a few pages so the bell count
 * is right for heavy users). The API has no unread filter or count-only endpoint, so when
 * pages still remain `unreadCount` is a lower bound: `unreadCapped` is true and the UI shows "N+".
 */
export function useUnreadNotifications(userType: 'admin' | 'pharmacy' | 'patient' | 'branch') {
  const [notifications, setNotifications] = useState<Notif[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const all = await fetchAllPages<Notif>(api, `/notifications?userType=${userType}`, { maxPages: 3 });
        if (cancelled) return;
        setNotifications(all.items);
        setTotal(all.total);
        setNextCursor(all.nextCursor);
      } catch (err) {
        reportFailure('notifications', 'fetch', err);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userType]);

  /** Append the next page (for the dropdown's "Load more"). */
  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await fetchPage<Notif>(api, `/notifications?userType=${userType}`, { cursor: nextCursor, limit: PAGE_LIMIT });
      setNotifications((prev) => [...prev, ...page.items]);
      if (page.total !== null) setTotal(page.total);
      setNextCursor(page.items.length ? page.nextCursor : null);
    } catch (err) {
      reportFailure('notifications', 'load-more', err);
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, userType]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const hasMore = nextCursor !== null;

  return { unreadCount, unreadCapped: hasMore, notifications, total, hasMore, loadingMore, loadMore };
}
