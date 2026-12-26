// frontend/src/app/pharmacy/notifications/page.tsx

'use client';

import { fetchAllPages } from '@/lib/paging';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import {
  ShoppingCartIcon,
  ExclamationTriangleIcon,
  BellIcon,
  CubeIcon,
  CheckCircleIcon,
  UserGroupIcon,
  ArrowPathIcon,
  DocumentTextIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { normType, staffNotificationHref, textOr, humanizeType } from '@/lib/notificationType';
import { POLLING_INTERVAL_MS } from '@/lib/constants';
import { Button, EmptyState, Panel, Tabs } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';

/**
 * Notifications, newest first.
 *
 * Three pastel cards repeated counts the tabs already carry, and the heading said
 * "Notifications" under a topbar that said the same. The counts now live in the
 * tab labels, and "Mark all as read" - which was commented out, so the endpoint
 * existed with no way to reach it - is back.
 */

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  orderId?: string;
}

const typeOf = (rawType: string) => {
  const type = normType(rawType);
  if (['ORDER_PLACED', 'ORDER_ACCEPTED', 'ORDER_CANCELLED', 'ORDER_COMPLETED'].includes(type)) return 'order';
  if (['LOW_STOCK', 'OUT_OF_STOCK', 'INVENTORY_UPDATED'].includes(type)) return 'inventory';
  return 'other';
};

export default function BranchNotificationsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'ORDERS' | 'INVENTORY' | 'OTHER'>('ALL');
  const pollTimerRef = useRef<number | null>(null);

  const fetchNotifications = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      const raw = (await fetchAllPages<any>(api, '/notifications?userType=branch')).items;

      setNotifications(
        raw.map((n: any) => {
          const matchesOutOfStock =
            String(n.title ?? '').toLowerCase().includes('out of stock') || String(n.message ?? '').toLowerCase().includes('out of stock');
          return { ...n, type: matchesOutOfStock ? 'OUT_OF_STOCK' : n.type, orderId: n.orderId ?? undefined };
        }),
      );
      setLastUpdated(new Date());
    } catch {
      // keep the last good list; a poll failure is not worth a toast
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
    pollTimerRef.current = window.setInterval(() => fetchNotifications(true), POLLING_INTERVAL_MS);
    return () => {
      if (pollTimerRef.current !== null) window.clearInterval(pollTimerRef.current);
    };
  }, [fetchNotifications]);

  const markAsRead = async (id: string) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // stays unread; the next poll tells the truth
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all?userType=branch');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success(t('success.allNotificationsRead', 'All notifications marked read'));
    } catch {
      toast.error(t('success.notificationsReadFailed', 'Could not mark them read.'));
    }
  };

  const iconFor = (type: string) => {
    switch (normType(type)) {
      case 'PRESCRIPTION_REQUEST_RECEIVED':
        return DocumentTextIcon;
      case 'ORDER_PLACED':
      case 'ORDER_ACCEPTED':
      case 'ORDER_CANCELLED':
        return ShoppingCartIcon;
      case 'LOW_STOCK':
      case 'OUT_OF_STOCK':
        return ExclamationTriangleIcon;
      case 'INVENTORY_UPDATED':
        return CubeIcon;
      case 'ORDER_COMPLETED':
        return CheckCircleIcon;
      case 'NEW_CUSTOMER':
        return UserGroupIcon;
      default:
        return BellIcon;
    }
  };

  const formatTime = (dateStr: string) => {
    const diffMins = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60_000);
    if (diffMins < 1) return t('common.justNow', 'just now');
    if (diffMins < 60) return t('ptNotifications.minutesAgo', { defaultValue: '{{count}}m ago', count: diffMins });
    if (diffMins < 1440) return t('ptNotifications.hoursAgo', { defaultValue: '{{count}}h ago', count: Math.floor(diffMins / 60) });
    return t('brC.daysAgo', { defaultValue: '{{count}}d ago', count: Math.floor(diffMins / 1440) });
  };

  const unread = notifications.filter((n) => !n.isRead).length;
  const counts = {
    ALL: notifications.length,
    ORDERS: notifications.filter((n) => typeOf(n.type) === 'order').length,
    INVENTORY: notifications.filter((n) => typeOf(n.type) === 'inventory').length,
    OTHER: notifications.filter((n) => typeOf(n.type) === 'other').length,
  };

  const visible = notifications.filter((n) => {
    if (filter === 'ALL') return true;
    if (filter === 'ORDERS') return typeOf(n.type) === 'order';
    if (filter === 'INVENTORY') return typeOf(n.type) === 'inventory';
    return typeOf(n.type) === 'other';
  });

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={t('bPg.branchAlerts', 'Branch - alerts')}
        title={t('notifications2.notifications', 'Notifications')}
        lede={
          <>
            {unread > 0 ? t('sTpl.unreadUnreadOfLength', { defaultValue: '{{unread}} unread of {{length}}', unread, length: notifications.length }) : t('sTpl.allLengthRead', { defaultValue: 'All {{length}} read', length: notifications.length })}
            {lastUpdated && (
              <span className="ml-2 inline-flex items-center gap-1 text-[12px]">
                <ArrowPathIcon className={refreshing ? 'h-3 w-3 animate-spin' : 'h-3 w-3'} aria-hidden />
                {refreshing ? 'refreshing…' : t('sTpl.updatedFormattime', { defaultValue: 'updated {{formatTime}}', formatTime: formatTime(lastUpdated.toISOString()) })}
              </span>
            )}
          </>
        }
        actions={
          unread > 0 ? (
            <Button size="sm" variant="secondary" onClick={markAllAsRead}>
              {t('notifications2.markAllRead', 'Mark all as read')}
            </Button>
          ) : undefined
        }
      />

      <Tabs
        items={[
          { id: 'ALL', label: `${t('common.all', 'All')} (${counts.ALL})` },
          { id: 'ORDERS', label: `${t('common.orders', 'Orders')} (${counts.ORDERS})` },
          { id: 'INVENTORY', label: `${t('branch.inventory', 'Inventory')} (${counts.INVENTORY})` },
          { id: 'OTHER', label: `${t('form.other', 'Other')} (${counts.OTHER})` },
        ]}
        value={filter}
        onChange={(id) => setFilter(id as typeof filter)}
      />

      {visible.length === 0 ? (
        <EmptyState
          icon={<BellIcon className="h-7 w-7" aria-hidden />}
          title={t('notifications2.noNotificationsYet', 'Nothing here yet')}
          description={
            filter === 'ALL'
              ? t('bPg.orderAndStockAlertsLand', 'Order and stock alerts land here as they happen.')
              : t('bPg.noNotificationOfThisKind', 'No notification of this kind has arrived.')
          }
        />
      ) : (
        <Panel className="divide-y divide-rule overflow-hidden">
          {visible.map((n) => {
            const Icon = iconFor(n.type);
            const href = staffNotificationHref(n, (id) => `/branch/orders?order=${id}`);
            const clickable = Boolean(href);
            return (
              <button
                key={n.id}
                onClick={() => {
                  if (!n.isRead) markAsRead(n.id);
                  if (href) router.push(href);
                }}
                className={
                  'flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors ' +
                  (clickable ? 'hover:bg-canvas' : 'cursor-default')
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

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span
                      className={
                        'truncate text-[14px] ' + (n.isRead ? 'text-ink' : 'font-semibold text-ink')
                      }
                    >
                      {textOr(n.title, humanizeType(n.type))}
                    </span>
                    {!n.isRead && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-label="unread" />
                    )}
                  </span>
                  <span className="mt-0.5 block text-[14px] leading-relaxed text-muted">{textOr(n.message)}</span>
                  <span className="mt-0.5 block text-[12px] text-muted">{formatTime(n.createdAt)}</span>
                </span>

                {clickable && <span className="mt-1 text-[12px] text-action">{t('bPg.view', 'view')}</span>}
              </button>
            );
          })}
        </Panel>
      )}
    </div>
  );
}
