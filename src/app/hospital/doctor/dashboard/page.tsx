// src/app/hospital/doctor/dashboard/page.tsx

'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import {
  ArrowRightIcon,
  CalendarIcon,
  BanknotesIcon,
  UsersIcon,
  UserPlusIcon,
} from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { useHospitalId, useHospitalDoctorUser, useHospitalDashboardStats } from '@/lib/hospital';

/**
 * The doctor's home, on the oversight bento.
 *
 * What changed from the previous layout, and why:
 *
 *  1. It was a hero, four equal stat cards and a table — the same shape as every
 *     other dashboard in the product, so nothing told the doctor what to do next.
 *     It is now a bento: one hero figure, small tiles for context, and a dense
 *     appointment list that carries status.
 *  2. The weekly revenue chart drew a flat line at ~20% against a 0–80% axis when
 *     the hospital had no revenue at all. A line that looks like a measurement is
 *     worse than no chart; it now says there is nothing recorded.
 *  3. The status donut is gone. Three values in a ring are unreadable; three bars
 *     with counts are not.
 *  4. The greeting addressed the seed record: "Good Evening, Doctor0 0."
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
  SCHEDULED: 'bg-wash text-action',
  IN_PROGRESS: 'bg-wash text-action',
  NO_SHOW: 'bg-accent-wash text-accent',
  PENDING: 'bg-accent-wash text-accent',
  CONFIRMED: 'bg-wash text-action',
  READY_FOR_DOCTOR: 'bg-wash text-action',
  COMPLETED: 'bg-canvas text-muted',
  CANCELLED: 'bg-accent-wash text-accent',
};

const human = (s: string) =>
  s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export default function HospitalDoctorDashboardPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const { userName: doctorName } = useHospitalDoctorUser();

  const {
    stats,
    weeklyRevenue,
    loading: loadingStats,
    error: statsError,
  } = useHospitalDashboardStats(hospitalId);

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
        (a, b) =>
          new Date(b.scheduledAt || b.date).getTime() - new Date(a.scheduledAt || a.date).getTime(),
      );
      setAppointments(sorted.slice(0, 6));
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
  const maxWeek = Math.max(...weeklyRevenue.map((w) => w.revenue ?? 0), 1);

  const when = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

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

      {/* Rail-less bento: hero, four tiles, list, side column */}
      <div className="grid flex-1 grid-cols-12 gap-2.5 lg:grid-rows-[auto_auto_1fr]">

        {/* Hero — the one figure that matters on landing */}
        <section className="col-span-12 rounded-tile border border-rule bg-tile p-4 lg:col-span-6 lg:row-span-2 lg:flex lg:flex-col lg:justify-between">
          <div>
            <h1 className="font-display text-[26px] leading-tight tracking-[-0.02em] text-ink">
              <span className="block text-[11px] font-normal text-muted">{greeting()}</span>
              {loadingStats ? 'Doctor.' : `${displayName}.`}
            </h1>
            <p className="mt-1.5 text-[12px] text-muted">
              {appointments.length > 0
                ? `${appointments.length} ${t('hospital.recentAppointments', 'recent appointments')} · ${
                    unread > 0 ? `${unread} ${t('hospital.unread', 'unread alerts')}` : t('hospital.allCaughtUp', 'nothing unread')
                  }`
                : t('hospital.noAppointmentsYet', 'No appointments on your list yet.')}
            </p>
          </div>

          <div className="mt-4">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.appointmentsThisMonth', 'Hospital appointments this month')}
            </p>
            <p className="mt-1 font-display text-[38px] leading-none tracking-[-0.02em] tabular-nums text-ink">
              {loadingStats ? '—' : (stats?.totalAppointments.thisMonth ?? 0).toLocaleString()}
            </p>
            <Link
              href="/hospital/doctor/appointments"
              className="mt-3 inline-flex items-center gap-1.5 rounded-control bg-action px-3 py-2 text-[12px] font-semibold text-white transition-colors hover:bg-action-press"
            >
              {t('hospital.viewAppointments', 'Open today’s list')}
              <ArrowRightIcon className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
        </section>

        {/* Tiles */}
        <Tile label={t('hospital.totalPatients', 'Total patients')} value={stats?.totalPatients ?? 0} loading={loadingStats} />
        <Tile label={t('hospital.totalDoctors', 'Total doctors')} value={stats?.totalDoctors ?? 0} loading={loadingStats} />
        <Tile
          label={t('hospital.totalRevenue', 'Total revenue')}
          value={stats ? `${stats.totalRevenue.toLocaleString()} RWF` : 0}
          loading={loadingStats}
        />
        <section className={unread > 0 ? 'col-span-6 rounded-tile border border-action bg-action p-3 lg:col-span-3' : 'col-span-6 rounded-tile border border-rule bg-tile p-3 lg:col-span-3'}>
          <p className={unread > 0 ? 'text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/60' : 'text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted'}>
            {t('hospital.needsAttention', 'Needs attention')}
          </p>
          <p className={unread > 0 ? 'mt-1 font-display text-[24px] leading-none text-white' : 'mt-1 font-display text-[24px] leading-none text-ink'}>
            {loadingNotes ? '—' : unread}
          </p>
          <p className={unread > 0 ? 'mt-1 text-[10.5px] text-white/70' : 'mt-1 text-[10.5px] text-muted'}>
            {unread > 0 ? t('hospital.unreadAlerts', 'unread alerts') : t('hospital.allCaughtUp', 'nothing unread')}
          </p>
        </section>

        {/* Dense appointment list */}
        <section className="col-span-12 rounded-tile border border-rule bg-tile lg:col-span-8 lg:h-full">
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.recentAppointments', 'Recent appointments')}
            </p>
            <Link href="/hospital/doctor/appointments" className="text-[11px] font-semibold text-action">
              {t('common.viewAll', 'View all')}
            </Link>
          </div>

          {loadingAppts ? (
            <div className="space-y-2 p-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-6 animate-pulse rounded bg-canvas" />
              ))}
            </div>
          ) : appointments.length === 0 ? (
            <div className="p-5 text-center">
              <p className="text-[12.5px] font-semibold text-ink">{t('hospital.noAppointmentsYet', 'No appointments on your list yet.')}</p>
              <p className="mt-0.5 text-[11px] text-muted">
                {t('hospital.noAppointmentsHint', 'Booked patients appear here as soon as reception sends them.')}
              </p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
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
                    <tr key={a.id} className="border-t border-[#F3EEE3]">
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
        </section>

        {/* Side column: status breakdown + week */}
        <section className="col-span-12 space-y-2.5 lg:col-span-4 lg:h-full">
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

          <div className="rounded-tile border border-rule bg-tile p-3">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.weeklyRevenue', 'Revenue this week')}
            </p>
            {!hasWeekRevenue ? (
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                {t('hospital.noRevenue', 'No revenue recorded this week. The chart appears once a payment clears.')}
              </p>
            ) : (
              <>
                <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-ink">
                  {weekTotal.toLocaleString()} <span className="text-[11px] font-normal text-muted">RWF</span>
                </p>
                <div className="mt-2 flex h-12 items-end gap-1">
                  {weeklyRevenue.map((w, i) => (
                    <div
                      key={i}
                      className="flex-1 rounded-t-[2px] bg-wash"
                      style={{ height: `${Math.max(6, Math.round(((w.revenue ?? 0) / maxWeek) * 100))}%` }}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="rounded-tile border border-rule bg-tile">
            <p className="border-b border-rule px-3 py-2 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.alerts', 'Alerts')}
            </p>
            {notifications.length === 0 ? (
              <p className="px-3 py-3 text-[11.5px] text-muted">{t('hospital.noAlerts', 'Nothing new.')}</p>
            ) : (
              <ul className="divide-y divide-rule">
                {notifications.slice(0, 4).map((n) => (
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
        </section>
      </div>
    </div>
  );
}

function Tile({ label, value, loading }: { label: string; value: string | number; loading?: boolean }) {
  return (
    <section className="col-span-6 rounded-tile border border-rule bg-tile p-3 lg:col-span-3">
      <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-ink">
        {loading ? '—' : value}
      </p>
    </section>
  );
}

function Th({ children, right }: { children: React.ReactNode; right?: boolean }) {
  return (
    <th
      className={`px-3 py-2 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted ${right ? 'text-right' : 'text-left'}`}
    >
      {children}
    </th>
  );
}

function Td({ children, right, muted }: { children: React.ReactNode; right?: boolean; muted?: boolean }) {
  return (
    <td
      className={`px-3 py-2 text-[12px] ${right ? 'text-right' : ''} ${muted ? 'text-muted' : 'text-ink'} ${right ? 'tabular-nums' : ''}`}
    >
      {children}
    </td>
  );
}
