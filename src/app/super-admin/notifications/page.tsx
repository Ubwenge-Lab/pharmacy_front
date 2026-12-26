'use client';

import { formatKigaliDate } from '@/lib/time';
import { tr, uiLang } from '@/lib/tr';
import { fetchAllPages } from '@/lib/paging';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { normType, textOr, humanizeType } from '@/lib/notificationType';
import { POLLING_INTERVAL_MS } from '@/lib/constants';
import { Button, EmptyState, Panel, SkeletonRows, Tabs, cn } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import {
  BellIcon,
  CheckCircleIcon,
  CircleStackIcon,
  ExclamationTriangleIcon,
  InboxIcon,
  ServerStackIcon,
  ShieldExclamationIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';

type SeverityTab = 'all' | 'unread' | 'critical' | 'warning';
type Severity = 'critical' | 'warning' | 'success' | 'info';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  category?: string;
}

const getSeverity = (type: string): Severity => {
  const t = normType(type);
  if (t.includes('CRITICAL') || t.includes('UNAUTHORIZED') || t.includes('REJECTED') || t.includes('ALERT'))
    return 'critical';
  if (t.includes('WARNING') || t.includes('PENDING') || t.includes('LOW') || t.includes('EXPIRE'))
    return 'warning';
  if (t.includes('COMPLETE') || t.includes('APPROVED') || t.includes('BACKUP') || t.includes('SUCCESS'))
    return 'success';
  return 'info';
};

// one place where severity becomes colour, instead of four hex tables
const SEVERITY_TEXT: Record<Severity, string> = {
  critical: 'text-alert',
  warning: 'text-alert',
  success: 'text-action',
  info: 'text-muted',
};

const SEVERITY_CHIP: Record<Severity, string> = {
  critical: 'bg-accent-wash text-alert',
  warning: 'bg-accent-wash text-alert',
  success: 'bg-wash text-action',
  info: 'bg-canvas text-muted',
};

const getNotifIcon = (type: string): React.ElementType => {
  const t = normType(type);
  if (t.includes('UNAUTHORIZED') || t.includes('SECURITY')) return ShieldExclamationIcon;
  if (t.includes('CPU') || t.includes('SERVER') || t.includes('INFRA')) return ServerStackIcon;
  if (t.includes('DATABASE') || t.includes('DB') || t.includes('BACKUP')) return CircleStackIcon;
  if (t.includes('COMPLETE') || t.includes('SUCCESS') || t.includes('APPROVED')) return CheckCircleIcon;
  if (t.includes('WARNING') || t.includes('LOW')) return ExclamationTriangleIcon;
  return BellIcon;
};

const getCategory = (type: string): string => {
  const t = normType(type);
  if (t.includes('CPU') || t.includes('SERVER') || t.includes('INFRA')) return 'Infrastructure';
  if (t.includes('UNAUTHORIZED') || t.includes('SECURITY')) return 'Security';
  if (t.includes('BACKUP') || t.includes('DATABASE') || t.includes('DB')) return 'Backup';
  if (t.includes('PHARMACY')) return 'Pharmacy';
  if (t.includes('ORDER')) return 'Orders';
  if (t.includes('PATIENT')) return 'Patients';
  return 'System';
};

const formatTime = (dateStr: string): string => {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffMins = Math.floor(diffMs / 60_000);
  if (diffMins < 1) return tr('saNotifications.justNow', 'just now');
  if (diffMins < 60) return tr('saNotifications.minAgo', '{{count}} min ago', { count: diffMins });
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return tr('saNotifications.hoursAgo', '{{count}}h ago', { count: diffHrs });
  return formatKigaliDate(dateStr, uiLang());
};

export default function SuperAdminNotificationsPage() {
  const { t } = useTranslation();

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<SeverityTab>('all');
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchNotifications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      setNotifications((await fetchAllPages<any>(api, '/notifications?userType=admin')).items);
    } catch {
      // keep stale data if a poll fails
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications(false);
    intervalRef.current = setInterval(() => fetchNotifications(true), POLLING_INTERVAL_MS);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchNotifications]);

  const handleMarkAllAsRead = async () => {
    try {
      await api.put('/notifications/read-all?userType=admin');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      toast.success(t('success.allNotificationsRead'));
    } catch {
      toast.error(t('success.notificationsReadFailed'));
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      /* silent — the list is a read model, a failed mark is not worth a toast */
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/notifications/${id}`);
    } catch {
      /* best effort */
    }
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const criticalCount = notifications.filter((n) => getSeverity(n.type) === 'critical').length;
  const warningCount = notifications.filter((n) => getSeverity(n.type) === 'warning').length;

  const visible = notifications.filter((n) => {
    if (activeTab === 'unread') return !n.isRead;
    if (activeTab === 'critical') return getSeverity(n.type) === 'critical';
    if (activeTab === 'warning') return getSeverity(n.type) === 'warning';
    return true;
  });

  const tabs = [
    { id: 'all', label: t('saNotifications.allCount', 'All ({{count}})', { count: notifications.length }) },
    { id: 'unread', label: unreadCount ? t('saNotifications.unreadCount', 'Unread ({{count}})', { count: unreadCount }) : t('saNotifications.unreadTab', 'Unread') },
    { id: 'critical', label: criticalCount ? t('saNotifications.criticalCount', 'Critical ({{count}})', { count: criticalCount }) : t('saNotifications.criticalTab', 'Critical') },
    { id: 'warning', label: warningCount ? t('saNotifications.warningCount', 'Warning ({{count}})', { count: warningCount }) : t('saNotifications.warningTab', 'Warning') },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('saNotifications.account', 'Account')}
        title={t('common.notifications', 'Notifications')}
        lede={`${unreadCount > 0 ? t('saNotifications.nUnread', '{{count}} unread', { count: unreadCount }) : t('saNotifications.nothingUnread', 'Nothing unread')} · ${t('saNotifications.refreshedEvery', 'refreshed every {{seconds}}s', { seconds: Math.round(POLLING_INTERVAL_MS / 1000) })}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => fetchNotifications(false)}>
              {t('saNotifications.refresh', 'Refresh')}
            </Button>
            <Button disabled={unreadCount === 0} onClick={handleMarkAllAsRead}>
              {t('saNotifications.markAllRead', 'Mark all read')}
            </Button>
          </>
        }
      />

      <Tabs items={tabs} value={activeTab} onChange={(id) => setActiveTab(id as SeverityTab)} />

      <Panel className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={5} className="p-3" />
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<InboxIcon className="h-7 w-7" aria-hidden />}
            title={activeTab === 'all' ? t('saNotifications.nothingHereYet', 'Nothing here yet') : t('saNotifications.nothingInThisFilter', 'Nothing in this filter')}
            description={
              activeTab === 'unread'
                ? t('saNotifications.everythingHasBeenRead', 'Everything has been read.')
                : t('saNotifications.notificationsAppearHereAsEvents', 'Notifications appear here as events happen on the platform.')
            }
          />
        ) : (
          <ul className="divide-y divide-rule">
            {visible.map((n) => {
              const severity = getSeverity(n.type);
              const Icon = getNotifIcon(n.type);
              return (
                <li key={n.id}>
                  <div className={cn('group flex items-start gap-1 bg-tile transition-colors', !n.isRead && 'hover:bg-canvas')}>
                    <button
                      type="button"
                      disabled={n.isRead}
                      onClick={() => handleMarkRead(n.id)}
                      aria-label={n.isRead ? undefined : t('saNotifications.markReadAria', 'Mark as read: {{title}}', { title: textOr(n.title, humanizeType(n.type)) })}
                      className={cn(
                        'flex min-h-14 min-w-0 flex-1 items-start gap-3 px-3 py-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action',
                        n.isRead ? 'cursor-default' : 'cursor-pointer',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full', SEVERITY_CHIP[severity])}
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-2">
                          <span className={cn('block truncate text-[14px] text-ink', n.isRead ? 'font-medium' : 'font-semibold')}>
                            {textOr(n.title, humanizeType(n.type))}
                          </span>
                          {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-brass" aria-hidden />}
                          {!n.isRead && <span className="sr-only">{t('saNotifications.unread', 'Unread')}</span>}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-[14px] leading-relaxed text-muted">{textOr(n.message)}</span>
                        <span className="mt-1 block text-[12px] text-muted">
                          {(severity === 'critical' || severity === 'warning') && (
                            <>
                              <span className={SEVERITY_TEXT[severity]}>{severity}</span>
                              {' · '}
                            </>
                          )}
                          {n.category || getCategory(n.type)}
                          {' · '}
                          {formatTime(n.createdAt)}
                        </span>
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(n.id)}
                      aria-label={t('saNotifications.deleteAria', 'Delete notification: {{title}}', { title: textOr(n.title, humanizeType(n.type)) })}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-control text-muted transition-colors hover:bg-accent-wash hover:text-alert focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
                    >
                      <TrashIcon className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </div>
  );
}
