'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { wakeStore, warmUpApi } from '@/lib/coldStart';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

/**
 * Mounted once in the root layout.
 * - Shows a calm status line when the API has been slow to answer for 4 s (cold start).
 * - Fires a single background GET /health/live on the public entry pages
 *   (landing, /find, /login) so the API is already waking while the visitor reads.
 */
const WARM_PATHS = ['/', '/find', '/login'];

export default function ApiWakeBanner() {
  const { t } = useTranslation();
  const waking = useSyncExternalStore(wakeStore.subscribe, wakeStore.getSnapshot, wakeStore.getServerSnapshot);

  useEffect(() => {
    const p = window.location.pathname.replace(/\/+$/, '') || '/';
    if (WARM_PATHS.includes(p) || p.startsWith('/find/')) warmUpApi(API_URL);
  }, []);

  if (!waking) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-md rounded-tile border border-rule bg-wash px-4 py-3 text-center text-sm text-ink shadow-sm"
    >
      {t('common.waking')}
    </div>
  );
}
