// frontend/src/app/patient/notifications/page.tsx

'use client';

import { fetchAllPages } from '@/lib/paging';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api, { unwrapData } from '@/lib/api';
import toast from 'react-hot-toast';
import { normType, textOr, humanizeType, patientNotificationHref, NOTIFICATION_TYPES } from '@/lib/notificationType';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import {
  BellIcon,
  CheckCircleIcon,
  CubeIcon,
  DocumentTextIcon,
  ShoppingCartIcon,
  TrashIcon,
  TruckIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { POLLING_INTERVAL_MS } from '@/lib/constants';
import { formatCurrency } from '@/lib/currency';
import { PageHeading } from '@/components/patient/PatientShell';
import { Button, EmptyState, Panel, Tabs } from '@/components/ui';

/**
 * Notifications, newest first.
 *
 * Beyond the paint, two behaviours were wrong:
 *
 *  1. Deleting a notification removed it from the list even when the request
 *     failed, so it silently came back on the next poll - the list disagreed with
 *     the server for up to a polling interval.
 *  2. Every type carried its own hex colour and an emoji, so the feed read as a
 *     rainbow rather than a feed. Unread is now the only thing that stands out.
 */

type Category = 'all' | 'orders' | 'prescriptions' | 'alerts';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  orderId?: string | null;
  prescriptionId?: string | null;
  createdAt: string;
}

const categoryOf = (rawType: string): Exclude<Category, 'all'> => {
  const type = normType(rawType);
  if (type.startsWith('ORDER_')) return 'orders';
  if (type.startsWith('PRESCRIPTION_')) return 'prescriptions';
  return 'alerts';
};

/**
 * Notification bodies are written by the API and carry database identifiers and
 * unformatted amounts: "Invoice #bd100d5d-fa22-… is ready" and "RWF 45000".
 * Shorten the identifier to its last six characters and format the money, so the
 * feed reads like a message rather than a log line.
 */
const readable = (message: string) =>
  message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (id) =>
      '#' + id.slice(-6).toUpperCase(),
    )
    .replace(/RWF\s*(\d[\d,]*)/g, (_, n: string) => formatCurrency(Number(n.replace(/,/g, ''))));

const iconOf = (rawType: string) => {
  const type = normType(rawType);
  if (type === 'ORDER_OUT_FOR_DELIVERY') return TruckIcon;
  if (type.startsWith('ORDER_')) return ShoppingCartIcon;
  if (type === 'PRESCRIPTION_APPROVED') return CheckCircleIcon;
  if (type === 'PRESCRIPTION_REJECTED') return XMarkIcon;
  if (type.startsWith('PRESCRIPTION_')) return DocumentTextIcon;
  if (type.includes('STOCK')) return CubeIcon;
  return BellIcon;
};

export default function PatientNotificationsPage() {
  const { t } = useTranslation();
  const router = useRouter();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [category, setCategory] = useState<Category>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchNotifications = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      // follows X-Next-Cursor (up to 1000 newest) so users with >100 alerts are not silently truncated
      const all = await fetchAllPages<Notification>(api, '/notifications?userType=patient');
      setNotifications(all.items);
    } catch {
      // keep the last good list; a poll failure is not worth a toast
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications(false);
    intervalRef.current = setInterval(() => fetchNotifications(true), POLLING_INTERVAL_MS);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchNotifications]);

  const markAsRead = async (n: Notification) => {
    if (n.isRead) return;
    try {
      await api.put(`/notifications/${n.id}/read`);
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
    } catch {
      // stays unread; the next poll tells the truth
    }
  };

  const handleOpen = async (n: Notification) => {
    await markAsRead(n);
    const href = patientNotificationHref(n);
    if (href) router.push(href);
  };

  const handleMarkAll = async () => {
    try {
      await api.put('/notifications/read-all?userType=patient');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success(t('success.allNotificationsRead', 'All notifications marked read'));
    } catch {
      toast.error(t('success.notificationsReadFailed', 'Could not mark them read.'));
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setBusyId(id);
    try {
      await api.delete(`/notifications/${id}`);
      // only drop it once the server agreed
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch {
      toast.error(t('notifications.deleteFailed', 'Could not delete that notification.'));
    } finally {
      setBusyId(null);
    }
  };

  const unread = notifications.filter((n) => !n.isRead).length;
  const counts = {
    all: notifications.length,
    orders: notifications.filter((n) => categoryOf(n.type) === 'orders').length,
    prescriptions: notifications.filter((n) => categoryOf(n.type) === 'prescriptions').length,
    alerts: notifications.filter((n) => categoryOf(n.type) === 'alerts').length,
  };

  const visible = category === 'all' ? notifications : notifications.filter((n) => categoryOf(n.type) === category);

  const when = (iso: string) => {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return t('common.justNow', 'just now');
    if (mins < 60) return `${mins}m ago`;
    if (mins < 1440) return `${Math.floor(mins / 60)}h ago`;
    return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <PageHeading
        eyebrow="Patient - Account"
        facts={[
          { label: 'Unread', value: String(unread) },
          { label: 'Total', value: String(counts.all) },
          { label: 'Orders', value: String(counts.orders) },
          { label: 'Prescriptions', value: String(counts.prescriptions) },
        ]}
        title={t('notifications.title', 'Alerts')}
        lede={
          unread > 0
            ? `${unread} ${t('notifications.unread', 'unread')} · ${refreshing ? 'refreshing…' : 'up to date'}`
            : t('notifications.allRead', 'Everything here has been read.')
        }
        action={
          unread > 0 ? (
            <Button size="sm" variant="secondary" onClick={handleMarkAll}>
              {t('notifications.markAllRead', 'Mark all read')}
            </Button>
          ) : undefined
        }
      />

      <Tabs
        items={[
          { id: 'all', label: `All (${counts.all})` },
          { id: 'orders', label: `${t('common.orders', 'Orders')} (${counts.orders})` },
          { id: 'prescriptions', label: `${t('medications.prescriptions', 'Prescriptions')} (${counts.prescriptions})` },
          { id: 'alerts', label: `${t('notifications.alerts', 'Alerts')} (${counts.alerts})` },
        ]}
        value={category}
        onChange={(id) => setCategory(id as Category)}
      />

      {visible.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<BellIcon className="h-7 w-7" aria-hidden />}
            title={t('notifications.empty', 'Nothing here yet')}
            description={t('notifications.emptyHint', 'Order and prescription updates appear here.')}
          />
        </Panel>
      ) : (
        <Panel className="divide-y divide-rule overflow-hidden">
          {visible.map((n) => {
            const Icon = iconOf(n.type);
            const clickable = Boolean(patientNotificationHref(n));
            const isRxReady = normType(n.type) === NOTIFICATION_TYPES.PRESCRIPTION_READY;
            return (
              <div
                key={n.id}
                role={clickable ? 'link' : undefined}
                tabIndex={clickable ? 0 : undefined}
                onKeyDown={(e) => { if (clickable && e.key === 'Enter') handleOpen(n); }}
                onClick={() => handleOpen(n)}
                className={
                  'flex items-start gap-2.5 px-3.5 py-2.5 ' +
                  (clickable ? 'cursor-pointer hover:bg-canvas' : '')
                }
              >
                <span
                  className={
                    'mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-control ' +
                    (n.isRead ? 'bg-canvas text-muted' : 'bg-wash text-action')
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className={'truncate text-[12.5px] ' + (n.isRead ? 'text-ink' : 'font-semibold text-ink')}>
                      {isRxReady ? t('rxNotif.readyTitle', 'New prescription') : textOr(n.title, humanizeType(n.type))}
                    </p>
                    {!n.isRead && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="unread" />}
                  </div>
                  <p className="mt-0.5 text-[11.5px] leading-relaxed text-muted">{isRxReady ? t('rxNotif.readyMessage', 'Your doctor sent you a prescription.') : readable(textOr(n.message))}</p>
                  <p className="mt-0.5 text-[10.5px] text-muted">{when(n.createdAt)}</p>
                </div>

                <button
                  onClick={(e) => handleDelete(e, n.id)}
                  disabled={busyId === n.id}
                  className="mt-0.5 grid h-11 w-11 shrink-0 sm:h-8 sm:w-8 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-accent disabled:opacity-50"
                  aria-label={t('notifications.delete', 'Delete notification')}
                >
                  <TrashIcon className="h-4 w-4" aria-hidden />
                </button>
              </div>
            );
          })}
          <p className="px-3.5 py-2 text-[9.5px] tabular-nums text-muted">End of alerts - {visible.length} of {counts.all}</p>
        </Panel>
      )}
    </div>
  );
}
