// src/app/hospital/doctor/dashboard/page.tsx

'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { ArrowRightIcon, CalendarIcon } from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { useHospitalId, useHospitalDoctorUser, useHospitalDashboardStats } from '@/lib/hospital';

/**
 * The doctor's home — queue first.
 *
 * An earlier pass made this a recoloured dashboard; the pass after that made it a
 * bento, which still led with a greeting band, a row of equal tiles and a table.
 * That is the same grammar as the old screen: the page announces itself before it
 * shows you the work.
 *
 * This version inverts it. The day's list is the page — full height, status per
 * row, the greeting reduced to a heading above it. The hospital-wide figures and
 * alerts are a supporting column, not a wall of tiles across the top.
 */

interface BackendAppointment {
  id: string;
  date: string;
  status: string;
  type?: string;
  reason?: string;
  scheduledAt?: string;
  patient?: { firstName?: string; lastName?: string };
}

interface BackendNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

const STATUS_TONE: Record<string, string> = {
  PENDING: 'bg-accent-wash text-accent',
  CONFIRMED: 'bg-wash text-action',
  SCHEDULED: 'bg-wash text-action',
  READY_FOR_DOCTOR: 'bg-wash text-action',
  IN_PROGRESS: 'bg-wash text-action',
  COMPLETED: 'bg-canvas text-muted',
  CANCELLED: 'bg-accent-wash text-accent',
  NO_SHOW: 'bg-accent-wash text-accent',
};

const human = (s: string) =>
  s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export default function HospitalDoctorDashboardPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const { userName: doctorName } = useHospitalDoctorUser();

  const { stats, weeklyRevenue, loading: loadingStats, error: statsError } =
    useHospitalDashboardStats(hospitalId);

  const [appointments, setAppointments] = useState<BackendAppointment[]>([]);
  const [notifications, setNotifications] = useState<BackendNotification[]>([]);
  const [loadingAppts, setLoadingAppts] = useState(true);
  const [loadingNotes, setLoadingNotes] = useState(true);

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return t('hospital.goodMorning', 'Good morning');
    if (h < 17) return t('hospital.goodAfternoon', 'Good afternoon');
    return t('hospital.goodEvening', 'Good evening');
  };

  const fetchAppointments = useCallback(async () => {
    setLoadingAppts(true);
    try {
      const res = await api.get<BackendAppointment[] | { data: BackendAppointment[] }>('/appointments');
      const raw = Array.isArray(res.data) ? res.data : ((res.data as { data?: BackendAppointment[] })?.data ?? []);
      const sorted = [...raw].sort(
        (a, b) => new Date(b.scheduledAt || b.date).getTime() - new Date(a.scheduledAt || a.date).getTime(),
      );
      setAppointments(sorted.slice(0, 24));
    } catch {
      setAppointments([]);
    } finally {
      setLoadingAppts(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    setLoadingNotes(true);
    try {
      const res = await api.get<BackendNotification[] | { data: BackendNotification[] }>(
        '/notifications?userType=doctor',
      );
      const raw = Array.isArray(res.data) ? res.data : ((res.data as { data?: BackendNotification[] })?.data ?? []);
      setNotifications(raw);
    } catch {
      setNotifications([]);
    } finally {
      setLoadingNotes(false);
    }
  }, []);

  useEffect(() => {
    fetchAppointments();
    fetchNotifications();
  }, [fetchAppointments, fetchNotifications]);

  // ── Derived ───────────────────────────────────────────────────────────────

  const displayName = (doctorName || '').replace(/[\d\s]+$/, '').trim() || 'Doctor';
  const unread = notifications.filter((n) => !n.isRead).length;

  const byStatus = stats?.appointmentsByStatus ?? { PENDING: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0 };
  const statusRows = [
    { label: t('hospital.completed', 'Completed'), value: byStatus.COMPLETED ?? 0, tone: 'var(--color-action)' },
    {
      label: t('hospital.active', 'Active'),
      value: (byStatus.PENDING ?? 0) + (byStatus.CONFIRMED ?? 0),
      tone: 'var(--color-action)',
    },
    { label: t('hospital.cancelled', 'Cancelled'), value: byStatus.CANCELLED ?? 0, tone: 'var(--color-accent)' },
  ];
  const statusTotal = statusRows.reduce((n, r) => n + r.value, 0);

  const weekTotal = weeklyRevenue.reduce((n, w) => n + (w.revenue ?? 0), 0);
  const hasWeekRevenue = weeklyRevenue.length > 0 && weekTotal > 0;

  const when = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  return (
    <div className="flex min-h-[calc(100vh-7.5rem)] flex-col gap-2.5">

      {statsError && (
        <div className="flex items-center justify-between gap-3 rounded-control border border-accent/30 bg-accent-wash px-3 py-2">
          <p className="text-[12px] text-accent">
            {t('hospital.statsFailed', 'The hospital figures did not load.')}
          </p>
          <button
            onClick={() => { fetchAppointments(); fetchNotifications(); }}
            className="shrink-0 rounded-control border border-accent/40 px-2.5 py-1 text-[11.5px] font-semibold text-accent"
          >
            {t('common.retry', 'Retry')}
          </button>
        </div>
      )}

      <div className="grid flex-1 grid-cols-12 gap-2.5">

        {/* ── The page: today's list ─────────────────────────────────────── */}
        <section className="col-span-12 flex min-h-0 flex-col rounded-tile border border-rule bg-tile lg:col-span-8">
          <header className="flex flex-wrap items-end justify-between gap-2 border-b border-rule px-4 py-3">
            <div className="min-w-0">
              <p className="text-[11px] text-muted">{greeting()}</p>
              <h1 className="font-display text-[24px] leading-tight tracking-[-0.02em] text-ink">
                {displayName}
              </h1>
            </div>
            <div className="flex items-end gap-4">
              <div className="text-right">
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
                  {t('hospital.appointmentsThisMonth', 'Month')}
                </p>
                <p className="font-display text-[22px] leading-none tabular-nums text-ink">
                  {loadingStats ? '—' : (stats?.totalAppointments.thisMonth ?? 0).toLocaleString()}
                </p>
              </div>
              <Link
                href="/hospital/doctor/appointments"
                className="inline-flex items-center gap-1.5 rounded-control bg-action px-3 py-2 text-[11.5px] font-semibold text-white transition-colors hover:bg-action-press"
              >
                {t('hospital.allAppointments', 'All appointments')}
                <ArrowRightIcon className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loadingAppts ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-7 animate-pulse rounded bg-canvas" />
                ))}
              </div>
            ) : appointments.length === 0 ? (
              <div className="grid h-full place-items-center p-8 text-center">
                <div>
                  <CalendarIcon className="mx-auto h-7 w-7 text-muted/60" aria-hidden />
                  <p className="mt-2 text-[13px] font-semibold text-ink">
                    {t('hospital.noAppointmentsYet', 'No appointments on your list yet.')}
                  </p>
                  <p className="mx-auto mt-1 max-w-[36ch] text-[11.5px] leading-relaxed text-muted">
                    {t('hospital.noAppointmentsHint', 'Booked patients appear here as soon as reception sends them.')}
                  </p>
                </div>
              </div>
            ) : (
              <table className="w-full">
                <thead className="sticky top-0 bg-tile">
                  <tr>
                    <Th>{t('hospital.patient', 'Patient')}</Th>
                    <Th>{t('hospital.reason', 'Reason')}</Th>
                    <Th>{t('common.date', 'Date')}</Th>
                    <Th right>{t('common.status', 'Status')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((a) => {
                    const name = [a.patient?.firstName, a.patient?.lastName].filter(Boolean).join(' ') || '—';
                    return (
                      <tr key={a.id} className="border-t border-[#F3EEE3] hover:bg-canvas/60">
                        <Td>{name}</Td>
                        <Td muted>{a.reason || a.type || '—'}</Td>
                        <Td muted>{when(a.scheduledAt || a.date)}</Td>
                        <Td right>
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_TONE[a.status] ?? 'bg-canvas text-muted'}`}>
                            {human(a.status)}
                          </span>
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </section>

        {/* ── Supporting column ─────────────────────────────────────────── */}
        <aside className="col-span-12 flex flex-col gap-2.5 lg:col-span-4">

          <div className={unread > 0
            ? 'rounded-tile border border-action bg-action p-3'
            : 'rounded-tile border border-rule bg-tile p-3'}>
            <p className={unread > 0 ? 'text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/60' : 'text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted'}>
              {t('hospital.needsAttention', 'Needs attention')}
            </p>
            <p className={unread > 0 ? 'mt-1 font-display text-[24px] leading-none text-white tabular-nums' : 'mt-1 font-display text-[24px] leading-none text-ink tabular-nums'}>
              {loadingNotes ? '—' : unread}
            </p>
            <p className={unread > 0 ? 'mt-1 text-[10.5px] text-white/70' : 'mt-1 text-[10.5px] text-muted'}>
              {unread > 0 ? t('hospital.unreadAlerts', 'unread alerts') : t('hospital.allCaughtUp', 'nothing unread')}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Mini label={t('hospital.totalPatients', 'Patients')} value={stats?.totalPatients ?? 0} loading={loadingStats} />
            <Mini label={t('hospital.totalDoctors', 'Doctors')} value={stats?.totalDoctors ?? 0} loading={loadingStats} />
          </div>

          <div className="rounded-tile border border-rule bg-tile p-3">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.totalRevenue', 'Revenue')}
            </p>
            <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-ink">
              {loadingStats ? '—' : (stats?.totalRevenue ?? 0).toLocaleString()}
              <span className="ml-1 text-[10.5px] font-normal text-muted">RWF</span>
            </p>
            <p className="mt-1 text-[10.5px] text-muted">
              {hasWeekRevenue
                ? `${weekTotal.toLocaleString()} RWF ${t('hospital.thisWeek', 'this week')}`
                : t('hospital.noRevenue', 'Nothing recorded this week.')}
            </p>
          </div>

          <div className="rounded-tile border border-rule bg-tile p-3">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.byStatus', 'Appointments by status')}
            </p>
            {statusTotal === 0 ? (
              <p className="mt-1.5 text-[11.5px] text-muted">{t('hospital.noAppointments', 'Nothing recorded yet.')}</p>
            ) : (
              <div className="mt-2 space-y-2">
                {statusRows.map((r) => (
                  <div key={r.label}>
                    <div className="flex justify-between text-[11.5px]">
                      <span className="text-ink">{r.label}</span>
                      <span className="tabular-nums text-muted">{r.value}</span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-canvas">
                      <div
                        className="h-1 rounded-full"
                        style={{ width: `${Math.round((r.value / statusTotal) * 100)}%`, background: r.tone }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col rounded-tile border border-rule bg-tile">
            <p className="border-b border-rule px-3 py-2 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.alerts', 'Alerts')}
            </p>
            {notifications.length === 0 ? (
              <p className="px-3 py-3 text-[11.5px] text-muted">{t('hospital.noAlerts', 'Nothing new.')}</p>
            ) : (
              <ul className="min-h-0 flex-1 divide-y divide-rule overflow-y-auto">
                {notifications.slice(0, 6).map((n) => (
                  <li key={n.id} className="flex items-start gap-2 px-3 py-2">
                    <span
                      className={n.isRead ? 'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rule' : 'mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent'}
                      aria-hidden
                    />
                    <div className="min-w-0">
                      <p className={n.isRead ? 'truncate text-[11.5px] text-muted' : 'truncate text-[11.5px] font-semibold text-ink'}>
                        {n.title}
                      </p>
                      <p className="text-[10px] text-muted">{when(n.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function Mini({ label, value, loading }: { label: string; value: number; loading?: boolean }) {
  return (
    <div className="rounded-tile border border-rule bg-tile p-3">
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-1 font-display text-[20px] leading-none tabular-nums text-ink">
        {loading ? '—' : value}
      </p>
    </div>
  );
}

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return (
    <th className={`px-4 py-2 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted ${right ? 'text-right' : 'text-left'}`}>
      {children}
    </th>
  );
}

function Td({ children, right, muted }: { children: React.ReactNode; right?: boolean; muted?: boolean }) {
  return (
    <td className={`px-4 py-2.5 text-[12px] ${right ? 'text-right tabular-nums' : ''} ${muted ? 'text-muted' : 'text-ink'}`}>
      {children}
    </td>
  );
}
