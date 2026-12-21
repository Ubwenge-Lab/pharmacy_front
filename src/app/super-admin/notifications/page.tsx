'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { normType, textOr, humanizeType } from '@/lib/notificationType';
import { POLLING_INTERVAL_MS } from '@/lib/constants';
import { Button, EmptyState, Panel, Tabs, cn } from '@/components/ui';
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
  warning: 'text-accent',
  success: 'text-action',
  info: 'text-muted',
};

const SEVERITY_CHIP: Record<Severity, string> = {
  critical: 'bg-accent-wash text-alert',
  warning: 'bg-accent-wash text-accent',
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
  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins} min ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  return new Date(dateStr).toLocaleDateString();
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
      const res = await api.get('/notifications?userType=admin');
      setNotifications(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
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
    { id: 'all', label: `All (${notifications.length})` },
    { id: 'unread', label: `Unread${unreadCount ? ` (${unreadCount})` : ''}` },
    { id: 'critical', label: `Critical${criticalCount ? ` (${criticalCount})` : ''}` },
    { id: 'warning', label: `Warning${warningCount ? ` (${warningCount})` : ''}` },
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] leading-tight tracking-[-0.02em] text-ink">
            {t('common.notifications', 'Notifications')}
          </h1>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {unreadCount > 0 ? `${unreadCount} unread` : 'Nothing unread'} · refreshed every{' '}
            {Math.round(POLLING_INTERVAL_MS / 1000)}s
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => fetchNotifications(false)}>
            Refresh
          </Button>
          <Button size="sm" disabled={unreadCount === 0} onClick={handleMarkAllAsRead}>
            Mark all read
          </Button>
        </div>
      </div>

      <Tabs items={tabs} value={activeTab} onChange={(id) => setActiveTab(id as SeverityTab)} />

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-[11.5px] text-muted">Loading notifications…</div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<InboxIcon className="h-7 w-7" aria-hidden />}
            title={activeTab === 'all' ? 'Nothing here yet' : 'Nothing in this filter'}
            description={
              activeTab === 'unread'
                ? 'Everything has been read.'
                : 'Notifications appear here as events happen on the platform.'
            }
          />
        ) : (
          <ul className="divide-y divide-rule">
            {visible.map((n) => {
              const severity = getSeverity(n.type);
              const Icon = getNotifIcon(n.type);
              return (
                <li key={n.id}>
                  <div
                    role={n.isRead ? undefined : 'button'}
                    tabIndex={n.isRead ? undefined : 0}
                    onClick={() => !n.isRead && handleMarkRead(n.id)}
                    onKeyDown={(e) => {
                      if (!n.isRead && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        handleMarkRead(n.id);
                      }
                    }}
                    className={cn(
                      'group flex items-start gap-3 px-3 py-2.5 transition-colors',
                      n.isRead ? 'bg-tile' : 'bg-tile hover:bg-canvas',
                      !n.isRead && 'cursor-pointer',
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn('mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full', SEVERITY_CHIP[severity])}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-2">
                        <p
                          className={cn(
                            'truncate text-[12.5px] text-ink',
                            n.isRead ? 'font-medium' : 'font-semibold',
                          )}
                        >
                          {textOr(n.title, humanizeType(n.type))}
                        </p>
                        {!n.isRead && (
                          <span
                            aria-label="Unread"
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-action"
                          />
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-muted">{textOr(n.message)}</p>
                      <p className="mt-1 text-[10px] text-muted/80">
                        {(severity === 'critical' || severity === 'warning') && (
                          <>
                            <span className={SEVERITY_TEXT[severity]}>{severity}</span>
                            {' · '}
                          </>
                        )}
                        {n.category || getCategory(n.type)}
                        {' · '}
                        {formatTime(n.createdAt)}
                      </p>
                    </div>

                    <button
                      onClick={() => handleDelete(n.id)}
                      aria-label={`Delete notification: ${textOr(n.title, humanizeType(n.type))}`}
                      className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-control text-muted/60 opacity-0 transition-all hover:bg-accent-wash hover:text-alert focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action group-hover:opacity-100"
                    >
                      <TrashIcon className="h-3.5 w-3.5" aria-hidden />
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
