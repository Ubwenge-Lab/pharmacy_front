'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api, unwrapData } from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import PageHeader from '@/components/shell/PageHeader';
import { Panel, Tabs } from '@/components/ui';
import { Pill, type PillTone, btnGhost, field, label, ListFooter } from '@/components/hospital/portalKit';

type ReceptionistNotificationType = 'APPOINTMENT_BOOKED' | 'PATIENT_REGISTERED' | 'APPOINTMENT_REMINDER' | 'SYSTEM';

export interface ReceptionistNotification {
  id: string;
  type: ReceptionistNotificationType;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
}

type Tab = 'all' | 'unread' | 'read';

const TYPE: Record<ReceptionistNotificationType, { text: string; tone: PillTone }> = {
  APPOINTMENT_BOOKED: { text: 'Appointment', tone: 'action' },
  PATIENT_REGISTERED: { text: 'Registration', tone: 'muted' },
  APPOINTMENT_REMINDER: { text: 'Reminder', tone: 'amber' },
  SYSTEM: { text: 'System', tone: 'muted' },
};

export default function ReceptionistNotificationsPage() {
  const { user } = useAuth();
  const hospitalId = (user as { hospitalId?: string } | null)?.hospitalId || '';

  const [items, setItems] = useState<ReceptionistNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [marking, setMarking] = useState(false);

  const load = useCallback(() => {
    if (!hospitalId) {
      setLoading(false);
      setError('No hospital session found. Sign in again to see notifications.');
      return;
    }
    setLoading(true);
    setError('');
    api
      .get(`/hospitals/${hospitalId}/receptionist/notifications`)
      .then((res) => setItems(unwrapData<ReceptionistNotification>(res.data)))
      .catch(() => setError('Notifications did not load.'))
      .finally(() => setLoading(false));
  }, [hospitalId]);

  useEffect(() => { load(); }, [load]);

  const unreadCount = items.filter((n) => !n.isRead).length;

  const markAllRead = async () => {
    setMarking(true);
    try {
      await api.patch(`/hospitals/${hospitalId}/receptionist/notifications/read-all`);
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      notifySuccess('All notifications marked as read');
    } catch (err) {
      notifyError(err, 'Could not mark notifications as read');
    } finally {
      setMarking(false);
    }
  };

  const markRead = async (id: string) => {
    try {
      await api.patch(`/hospitals/${hospitalId}/receptionist/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch (err) {
      notifyError(err, 'Could not mark the notification as read');
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((n) => {
      if (tab === 'unread' && n.isRead) return false;
      if (tab === 'read' && !n.isRead) return false;
      return !q || (n.title ?? '').toLowerCase().includes(q) || (n.message ?? '').toLowerCase().includes(q);
    });
  }, [items, tab, query]);

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PageHeader
        eyebrow="Reception - inbox"
        title="Notifications"
        lede="Bookings, registrations and reminders for the front desk. Select one to mark it read."
        facts={[
          { label: 'Unread', value: loading ? '-' : String(unreadCount) },
          { label: 'Total', value: loading ? '-' : String(items.length) },
        ]}
        actions={
          <button onClick={markAllRead} disabled={marking || unreadCount === 0} className={btnGhost}>
            {marking ? 'Marking...' : 'Mark all read'}
          </button>
        }
      />

      <Panel className="overflow-hidden p-0">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule px-3 pt-2">
          <Tabs
            className="border-b-0"
            items={[
              { id: 'all', label: 'All' },
              { id: 'unread', label: `Unread (${unreadCount})` },
              { id: 'read', label: 'Read' },
            ]}
            value={tab}
            onChange={(id) => setTab(id as Tab)}
          />
          <div className="w-full pb-2 sm:w-60">
            <label htmlFor="nt-search" className={label}>Search</label>
            <input id="nt-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Title or message" className={field} />
          </div>
        </div>

        {loading ? (
          <div className="space-y-2 p-3">
            {[0, 1, 2, 3].map((k) => <div key={k} className="h-12 animate-pulse rounded-control bg-canvas" />)}
          </div>
        ) : error ? (
          <div className="px-3 py-8 text-center">
            <p className="text-[11.5px] text-ink">{error}</p>
            <button onClick={load} className={`${btnGhost} mt-2`}>Try again</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-3 py-10 text-center">
            <p className="text-[12.5px] font-semibold text-ink">{items.length === 0 ? 'No notifications yet.' : 'No notifications match.'}</p>
            <p className="mx-auto mt-1 max-w-[42ch] text-[11px] text-muted">
              {items.length === 0 ? 'New bookings and registrations appear here as they happen.' : 'Switch tab or clear the search.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-rule">
            {filtered.map((n) => {
              const cfg = TYPE[n.type] ?? TYPE.SYSTEM;
              return (
                <li key={n.id}>
                  <button
                    onClick={() => !n.isRead && markRead(n.id)}
                    className={`flex min-h-[44px] w-full items-start gap-3 px-3 py-2.5 text-left hover:bg-canvas ${n.isRead ? '' : 'bg-wash/50'}`}
                  >
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.isRead ? 'bg-transparent' : 'bg-action'}`} aria-label={n.isRead ? 'Read' : 'Unread'} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-[12px] font-semibold text-ink">{n.title}</span>
                        <Pill tone={cfg.tone}>{cfg.text}</Pill>
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{n.message}</span>
                    </span>
                    <span className="shrink-0 whitespace-nowrap text-[10px] text-muted">{n.time}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="border-t border-rule px-3 py-2">
          <ListFooter noun="notifications" shown={filtered.length} total={items.length} />
        </div>
      </Panel>
    </div>
  );
}
