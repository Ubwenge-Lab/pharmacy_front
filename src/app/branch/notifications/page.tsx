// frontend/src/app/pharmacy/notifications/page.tsx

'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import {
  ShoppingCartIcon, ExclamationTriangleIcon, BellIcon,
  CubeIcon, CheckCircleIcon, UserGroupIcon, ArrowPathIcon,
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { POLLING_INTERVAL_MS } from '@/lib/constants';


interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  orderId?: string;
}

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
  if (showRefresh) {
  setRefreshing(true);
  } else {
  setLoading(true);
  }

  const res = await api.get('/notifications?userType=branch');

  const payload = res.data?.data ?? res.data;
  const rawNotifications = Array.isArray(payload) ? payload : [];

  const normalizedNotifications = rawNotifications.map((notif: any) => {
  const matchesOutOfStock = notif.title?.toLowerCase().includes('out of stock') ||
  notif.message?.toLowerCase().includes('out of stock');

  return {
  ...notif,
  type: matchesOutOfStock ? 'OUT_OF_STOCK' : notif.type,
  orderId: notif.orderId ?? undefined,
  };
  });

  setNotifications(normalizedNotifications);
  setLastUpdated(new Date());
  } catch {
  // Notifications stay stale on polling failure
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
  setNotifications(prev => prev.map(n => n.id === id ? { ...n, isRead: true } : n));
  } catch {
  // stale on failure is acceptable
  }
  };

  const markAllAsRead = async () => {
  try {
  await api.put('/notifications/read-all?userType=branch');
  setNotifications(notifications.map(n => ({ ...n, isRead: true })));
  toast.success(t('success.allNotificationsRead'));
  } catch {
  toast.error(t('success.notificationsReadFailed'));
  }
  };

  // ─── Helpers ──────────────────────────────────────────────────────────────
  const getNotificationIcon = (type: string) => {
  switch (type) {
  case 'ORDER_PLACED': case 'ORDER_ACCEPTED': case 'ORDER_CANCELLED': return ShoppingCartIcon;
  case 'LOW_STOCK': case 'OUT_OF_STOCK':  return ExclamationTriangleIcon;
  case 'INVENTORY_UPDATED':  return CubeIcon;
  case 'ORDER_COMPLETED':  return CheckCircleIcon;
  case 'NEW_CUSTOMER':  return UserGroupIcon;
  default:  return BellIcon;
  }
  };

  const getNotificationColor = (type: string) => {
  switch (type) {
  case 'ORDER_PLACED':  return { bg: 'bg-wash',  icon: 'text-action',  border: 'border-action/30' };
  case 'LOW_STOCK': case 'OUT_OF_STOCK':
  return { bg: 'bg-accent-wash',  icon: 'text-accent',  border: 'border-accent/30' };
  case 'ORDER_COMPLETED': return { bg: 'bg-wash', icon: 'text-action', border: 'border-action/30' };
  default:  return { bg: 'bg-canvas',  icon: 'text-muted',  border: 'border-rule-strong' };
  }
  };

  const getNotificationType = (type: string) => {
  if (['ORDER_PLACED', 'ORDER_ACCEPTED', 'ORDER_CANCELLED', 'ORDER_COMPLETED'].includes(type)) return 'order';
  if (['LOW_STOCK', 'OUT_OF_STOCK', 'INVENTORY_UPDATED'].includes(type))  return 'inventory';
  return 'other';
  };

  const formatTime = (dateStr: string) => {
  const diffMs  = Date.now() - new Date(dateStr).getTime();
  const diffMins  = Math.floor(diffMs / 60_000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays  = Math.floor(diffHours / 24);
  if (diffMins < 1)  return t('common.justNow');
  if (diffMins < 60)  return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  return `${diffDays}d ago`;
  };

  // ─── Derived state ────────────────────────────────────────────────────────
  const filteredNotifications = notifications.filter(n => {
  if (filter === 'ALL')  return true;
  const type = getNotificationType(n.type);
  if (filter === 'ORDERS')  return type === 'order';
  if (filter === 'INVENTORY') return type === 'inventory';
  if (filter === 'OTHER')  return type === 'other';
  return true;
  });

  const unreadCount  = notifications.filter(n => !n.isRead).length;
  const orderCount  = notifications.filter(n => getNotificationType(n.type) === 'order').length;
  const inventoryCount  = notifications.filter(n => getNotificationType(n.type) === 'inventory').length;
  const otherCount  = notifications.filter(n => getNotificationType(n.type) === 'other').length;

  if (loading) {
  return (
  <div className="min-h-screen flex items-center justify-center">
  <LoadingSpinner />
  </div>
  );
  }

  return (
  <div className="space-y-6">
  {/* Header */}
  <div className="flex justify-between items-start">
  <div>
  <h1 className="font-display text-[24px] tracking-[-0.02em] text-[#1B4080]">{t('notifications2.notifications')}</h1>
  <p className="mt-1 text-[#35BAF5]">
  {unreadCount > 0 ? `${unreadCount} unread notifications` : 'You are all caught up'}
  </p>
  </div>

  <div className="flex items-center gap-3">
  {/* Live refresh indicator */}
  <div className="flex items-center gap-1.5 text-xs text-muted">
  <ArrowPathIcon className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-action' : ''}`} />
  <span>
  {refreshing
  ? 'Refreshing…'
  : lastUpdated
  ? `Updated ${formatTime(lastUpdated.toISOString())}`
  : ''}
  </span>
  </div>

  {/* <button
  onClick={markAllAsRead}
  className="px-4 py-2 text-ink hover:text-ink font-medium hover:bg-canvas rounded-control transition-colors"
  >
  Mark all as read
  </button> */}
  </div>
  </div>

  {/* Summary Cards */}
  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
  <div className="bg-tile border-l-4 border-action/30 rounded-control shadow-sm p-6">
  <div className="flex items-center justify-between">
  <div>
  <p className="font-display text-[30px] tracking-[-0.02em] text-ink">{orderCount}</p>
  <p className="text-sm text-muted mt-1">{t('notifications2.orderNotifications')}</p>
  </div>
  <ShoppingCartIcon className="w-12 h-12 text-action" />
  </div>
  </div>

  <div className="bg-tile border-l-4 border-accent/30 rounded-control shadow-sm p-6">
  <div className="flex items-center justify-between">
  <div>
  <p className="font-display text-[30px] tracking-[-0.02em] text-ink">{inventoryCount}</p>
  <p className="text-sm text-muted mt-1">{t('notifications2.stockAlerts')}</p>
  </div>
  <ExclamationTriangleIcon className="w-12 h-12 text-accent" />
  </div>
  </div>

  <div className="bg-tile border-l-4 border-action/30 rounded-control shadow-sm p-6">
  <div className="flex items-center justify-between">
  <div>
  <p className="font-display text-[30px] tracking-[-0.02em] text-ink">{unreadCount}</p>
  <p className="text-sm text-muted mt-1">{t('notifications2.unread')}</p>
  </div>
  <BellIcon className="w-12 h-12 text-action" />
  </div>
  </div>
  </div>

  {/* Filter Tabs */}
  <div className="flex flex-wrap gap-3 border-b border-rule pb-4">
  {([
  { id: 'ALL',  label: 'All',  icon: BellIcon,  count: notifications.length },
  { id: 'ORDERS',  label: t('common.orders'),  icon: ShoppingCartIcon,  count: orderCount },
  { id: 'INVENTORY', label: t('branch.inventory'),  icon: CubeIcon,  count: inventoryCount },
  { id: 'OTHER',  label: 'Other',  icon: UserGroupIcon,  count: otherCount },
  ] as const).map(({ id, label, icon: Icon, count }) => (
  <button key={id} onClick={() => setFilter(id)}
  className={`flex items-center gap-2 px-4 py-2 rounded-control font-medium transition-all ${
  filter === id ? 'text-white' : 'text-ink hover:bg-canvas'
  }`}
  style={filter === id ? { background: 'var(--color-action)' } : {}}>
  <Icon className="w-4 h-4" />
  {label} ({count})
  </button>
  ))}
  </div>

  {/* Notifications List */}
  <div className="space-y-4">
  <h2 className="text-xl font-bold text-ink">{t('notifications2.allNotifications')}</h2>

  {filteredNotifications.length === 0 ? (
  <div className="bg-tile rounded-control shadow-sm p-16 text-center">
  <BellIcon className="w-16 h-16 text-muted mx-auto mb-4" />
  <p className="text-muted text-lg">{t('notifications2.noNotificationsYet')}</p>
  </div>
  ) : (
  filteredNotifications.map(notif => {
  const Icon  = getNotificationIcon(notif.type);
  const colors = getNotificationColor(notif.type);
  return (
  <div
  key={notif.id}
  onClick={() => {
  if (!notif.isRead) markAsRead(notif.id);
  if (notif.orderId) router.push(`/pharmacy/orders/${notif.orderId}`);
  }}
  className={`${colors.bg} ${
  !notif.isRead ? `border-l-4 ${colors.border}` : 'border border-rule'
  } rounded-control p-6 hover:shadow-sm transition-all cursor-pointer`}
  >
  <div className="flex gap-4">
  <div className={`w-12 h-12 rounded-control ${colors.bg} flex items-center justify-center shrink-0`}>
  <Icon className={`w-6 h-6 ${colors.icon}`} />
  </div>
  <div className="flex-1">
  <div className="flex items-start justify-between mb-2">
  <div className="flex items-center gap-2">
  <h3 className="font-semibold text-ink">{notif.title}</h3>
  {!notif.isRead && (
  <span className="bg-wash text-white text-xs px-2 py-1 rounded-full font-bold">New</span>
  )}
  </div>
  </div>
  <p className="text-ink mb-2">{notif.message}</p>
  <p className="text-sm text-muted">{formatTime(notif.createdAt)}</p>
  </div>
  </div>
  </div>
  );
  })
  )}
  </div>
  </div>
  );
}
