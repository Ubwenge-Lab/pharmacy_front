'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { BellIcon } from '@heroicons/react/24/outline';
import api from '@/lib/api';
import { fetchPage } from '@/lib/paging';
import { patientNotificationHref, readableMessage, timeAgo } from '@/lib/notificationType';
import { Skeleton } from '@/components/ui';

interface Item {
  id: string;
  title?: string;
  message?: string;
  isRead?: boolean;
  type?: string;
  orderId?: string | null;
  prescriptionId?: string | null;
  createdAt?: string;
}

const PREVIEW = 5;

/**
 * Bell in the patient top bar: an unread dot, and a short dropdown of the newest alerts
 * with a link to the full list. One small request on load and one when it opens; the
 * dropdown only reads, it never marks anything as read (that stays on the alerts page).
 */
export default function NotificationBell() {
  const { t } = useTranslation();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Item[] | null>(null);
  const [failed, setFailed] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    try {
      const page = await fetchPage<Item>(api, '/notifications?userType=patient', { limit: 20 });
      setItems(page.items);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!open) return;
    void load();
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, load]);

  const unread = (items ?? []).filter((n) => !n.isRead).length;
  const preview = (items ?? []).slice(0, PREVIEW);
  const label = unread > 0
    ? t('bell.unread', { defaultValue: 'Alerts, {{count}} unread', count: unread })
    : t('bell.title', 'Alerts');

  return (
    <div ref={wrap} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
        className="relative grid h-11 w-11 place-items-center rounded-control text-muted transition-colors duration-150 hover:bg-tile hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
      >
        <BellIcon className="h-5 w-5" aria-hidden />
        {unread > 0 && <span aria-hidden className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-canvas bg-brass" />}
      </button>

      {open && (
        <div role="region" aria-label={t('bell.title', 'Alerts')} className="ev-pop absolute right-0 top-full z-40 mt-1 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-tile border border-rule bg-tile shadow-[0_18px_40px_-24px_rgba(11,19,16,0.45)]">
          <div className="flex items-center justify-between border-b border-rule px-4 py-2.5">
            <p className="font-display text-[16px] text-ink">{t('bell.title', 'Alerts')}</p>
            {unread > 0 && <span className="text-[12px] font-semibold text-action-press">{t('bell.newCount', { defaultValue: '{{count}} new', count: unread })}</span>}
          </div>

          {items === null && !failed ? (
            <div className="space-y-2 p-4" role="status" aria-label={t('ptNotificationBell.loading', 'Loading')}>
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
            </div>
          ) : failed && items === null ? (
            <p className="px-4 py-6 text-center text-[14px] text-muted">{t('bell.error', 'Alerts did not load.')}</p>
          ) : preview.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-8 text-center">
              <span aria-hidden className="mb-2 flex h-11 w-11 items-center justify-center rounded-full bg-wash"><span className="h-2 w-2 rounded-full bg-brass" /></span>
              <p className="font-display text-[16px] text-ink">{t('bell.empty', 'You are all caught up')}</p>
              <p className="mt-0.5 text-[14px] text-muted">{t('bell.emptyHint', 'Order and prescription updates show up here.')}</p>
            </div>
          ) : (
            <ul className="max-h-[360px] divide-y divide-rule overflow-y-auto">
              {preview.map((n) => {
                const href = patientNotificationHref(n);
                const body = (
                  <span className="flex gap-3">
                    <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-brass'}`} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[14px] ${n.isRead ? 'text-ink' : 'font-semibold text-ink'}`}>{n.title || t('bell.title', 'Alerts')}</span>
                      {n.message && <span className="mt-0.5 line-clamp-2 block text-[14px] leading-snug text-muted">{readableMessage(n.message)}</span>}
                      {n.createdAt && <span className="mt-1 block text-[12px] text-muted">{timeAgo(n.createdAt)}</span>}
                    </span>
                  </span>
                );
                return (
                  <li key={n.id}>
                    {href ? (
                      <button type="button" onClick={() => { setOpen(false); router.push(href); }} className="block min-h-11 w-full px-4 py-3 text-left transition-colors hover:bg-canvas">{body}</button>
                    ) : (
                      <div className="px-4 py-3">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          <div className="border-t border-rule bg-canvas">
            <Link href="/patient/notifications" onClick={() => setOpen(false)} className="flex min-h-11 items-center justify-center text-[14px] font-semibold text-action hover:text-action-press">
              {t('bell.seeAll', 'See all alerts')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
