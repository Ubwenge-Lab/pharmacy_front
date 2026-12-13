'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Search, Check, ChevronLeft, ChevronRight,
  CalendarPlus, UserPlus, ClipboardCheck, Megaphone,
} from 'lucide-react';
type ReceptionistNotificationType = 'APPOINTMENT_BOOKED' | 'PATIENT_REGISTERED' | 'APPOINTMENT_REMINDER' | 'SYSTEM';
export interface ReceptionistNotification {
  id: string;
  type: ReceptionistNotificationType;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
}
import { useAuth } from '@/context/AuthContext';
import { api, unwrapData } from '@/lib/api';
import { useEffect } from 'react';

const NAVY = 'var(--color-action-press)';
const TEAL = 'var(--color-action)';

type Tab = 'all' | 'unread' | 'read';

const iconConfig: Record<ReceptionistNotificationType, { Icon: typeof CalendarPlus; bg: string; color: string }> = {
  APPOINTMENT_BOOKED: { Icon: CalendarPlus, bg: 'var(--color-wash)', color: 'var(--color-action)' },
  PATIENT_REGISTERED: { Icon: UserPlus, bg: '#EEF2FF', color: '#4F46E5' },
  APPOINTMENT_REMINDER: { Icon: ClipboardCheck, bg: '#ECFEFF', color: '#0891B2' },
  SYSTEM: { Icon: Megaphone, bg: 'var(--color-wash)', color: '#3B82F6' },
};

export default function ReceptionistNotificationsPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const hospitalId = (user as any)?.hospitalId || '';

  const [items, setItems] = useState<ReceptionistNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorProp, setErrorProp] = useState('');

  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');

  useEffect(() => {
  if (!hospitalId) {
  setLoading(false);
  setErrorProp('No hospital session found. Please log in.');
  return;
  }
  api.get(`/hospitals/${hospitalId}/receptionist/notifications`)
  .then(res => setItems(unwrapData(res.data) || []))
  .catch(err => setErrorProp('Failed to load notifications.'))
  .finally(() => setLoading(false));
  }, [hospitalId]);

  const unreadCount = items.filter((n) => !n.isRead).length;

  const markAllRead = () => {
  api.patch(`/hospitals/${hospitalId}/receptionist/notifications/read-all`)
  .then(() => setItems((prev) => prev.map((n) => ({ ...n, isRead: true }))))
  .catch(() => { });
  };

  const markRead = (id: string) => {
  api.patch(`/hospitals/${hospitalId}/receptionist/notifications/${id}/read`)
  .then(() => setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))))
  .catch(() => { });
  };

  const filtered = useMemo(() => {
  return items.filter((n) => {
  if (tab === 'unread' && n.isRead) return false;
  if (tab === 'read' && !n.isRead) return false;
  if (query.trim()) {
  const q = query.toLowerCase();
  return n.title.toLowerCase().includes(q) || n.message.toLowerCase().includes(q);
  }
  return true;
  });
  }, [items, tab, query]);

  const tabs: { key: Tab; labelKey: string; badge?: number }[] = [
  { key: 'all', labelKey: 'common.all' },
  { key: 'unread', labelKey: 'common.unread', badge: unreadCount },
  { key: 'read', labelKey: 'common.read' },
  ];

  return (
  <div className="space-y-6">
  {errorProp && (
  <div className="bg-accent-wash text-accent p-4 rounded-control text-sm border border-accent/30">
  {errorProp}
  </div>
  )}
  {loading && (
  <div className="p-8 text-center text-muted animate-pulse">Loading notifications...</div>
  )}

  {/* ── Hero header ── */}
  <div className="rounded-tile px-6 sm:px-10 py-7" style={{ background: 'var(--color-wash)' }}>
  <h1 className="text-3xl sm:font-display text-[30px] tracking-[-0.02em]" style={{ color: NAVY }}>{t('common.notifications')}</h1>
  <p className="mt-2 text-sm sm:text-base" style={{ color: TEAL }}>{t('hospital.notificationsViewSubtitle')}</p>
  </div>

  {/* ── Search ── */}
  <div className="relative">
  <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
  <input
  type="text"
  value={query}
  onChange={(e) => setQuery(e.target.value)}
  placeholder={t('hospital.searchNotifications')}
  className="w-full bg-tile border border-rule rounded-control pl-11 pr-4 py-3 text-sm text-ink outline-none focus:ring-2 transition-all"
  style={{ '--tw-ring-color': TEAL } as React.CSSProperties}
  />
  </div>

  {/* ── List card ── */}
  <div className="bg-tile rounded-tile border border-rule shadow-sm p-5 sm:p-6">

  {/* Tabs + mark all */}
  <div className="flex items-center justify-between border-b border-rule pb-3 mb-2">
  <div className="flex items-center gap-5">
  {tabs.map((tabItem) => (
  <button
  key={tabItem.key}
  onClick={() => setTab(tabItem.key)}
  className={`relative flex items-center gap-1.5 pb-2 text-sm font-semibold transition-colors ${tab === tabItem.key ? '' : 'text-muted hover:text-ink'
  }`}
  style={tab === tabItem.key ? { color: 'var(--color-action)' } : {}}
  >
  {t(tabItem.labelKey)}
  {tabItem.badge ? (
  <span
  className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold text-white"
  style={{ backgroundColor: 'var(--color-action)' }}
  >
  {tabItem.badge}
  </span>
  ) : null}
  {tab === tabItem.key && (
  <span className="absolute left-0 -bottom-[13px] h-0.5 w-full rounded-full" style={{ backgroundColor: 'var(--color-action)' }} />
  )}
  </button>
  ))}
  </div>

  <button
  onClick={markAllRead}
  className="flex items-center gap-1.5 text-sm font-semibold transition-colors hover:opacity-80"
  style={{ color: 'var(--color-action)' }}
  >
  <Check size={15} />
  <span className="hidden sm:inline">{t('common.markAllRead')}</span>
  </button>
  </div>

  {/* Items */}
  {filtered.length === 0 ? (
  <p className="text-center text-muted text-sm py-12">{t('hospital.noNotificationsFound')}</p>
  ) : (
  <div className="divide-y divide-rule">
  {filtered.map((n) => {
  const cfg = iconConfig[n.type] || iconConfig.SYSTEM;
  const Icon = cfg.Icon;
  return (
  <div
  key={n.id}
  onClick={() => markRead(n.id)}
  className="flex items-start gap-4 py-4 cursor-pointer transition-colors hover:bg-canvas/60 rounded-control px-2"
  >
  {/* Unread dot */}
  <span className="pt-2 w-2.5 shrink-0">
  {!n.isRead && (
  <span className="block w-2.5 h-2.5 rounded-full" style={{ backgroundColor: 'var(--color-action)' }} />
  )}
  </span>

  {/* Icon badge */}
  <div
  className="w-11 h-11 rounded-full flex items-center justify-center shrink-0"
  style={{ backgroundColor: cfg.bg }}
  >
  <Icon size={20} style={{ color: cfg.color }} />
  </div>

  {/* Text */}
  <div className="flex-1 min-w-0">
  <p className="font-semibold text-ink text-sm">{n.title}</p>
  <p className="text-sm text-muted mt-0.5">{n.message}</p>
  </div>

  {/* Time */}
  <span className="text-xs text-muted shrink-0 whitespace-nowrap pt-0.5">{n.time}</span>
  </div>
  );
  })}
  </div>
  )}

  {/* Pagination */}
  <div className="flex items-center justify-end gap-2 mt-6">
  <button className="w-8 h-8 flex items-center justify-center rounded-control border border-rule text-muted hover:bg-canvas transition-colors" aria-label="Previous">
  <ChevronLeft size={16} />
  </button>
  {[1, 2, 3].map((page) => (
  <button
  key={page}
  className="w-8 h-8 flex items-center justify-center rounded-control text-sm font-semibold transition-colors"
  style={page === 1
  ? { backgroundColor: 'var(--color-action)', color: '#fff' }
  : { border: '1px solid var(--color-rule)', color: 'var(--color-muted)' }}
  >
  {page}
  </button>
  ))}
  <button className="w-8 h-8 flex items-center justify-center rounded-control border border-rule text-muted hover:bg-canvas transition-colors" aria-label="Next">
  <ChevronRight size={16} />
  </button>
  </div>
  </div>
  </div>
  );
}
