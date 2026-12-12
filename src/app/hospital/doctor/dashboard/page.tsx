// src/app/hospital/doctor/dashboard/page.tsx

'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { ArrowRightIcon, CalendarIcon, CheckCircleIcon, ClockIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { useHospitalId, useHospitalDoctorUser, useHospitalDashboardStats } from '@/lib/hospital';

/**
 * Doctor home — editorial bento.
 *
 * The reference is the dense layout we settled on before the frontend was
 * constrained by the API: a greeting card with the day in four chips, a large
 * figure card with a seven-day series and three sub-metrics, a dark card for what
 * must not be missed, and lists that carry status and money rather than plain rows.
 *
 * Cards whose data the API does not return are marked in the footer rather than
 * filled with invented numbers: average wait time and a thirty-day series.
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

const TONE: Record<string, string> = {
  PENDING: 'bg-accent-wash text-accent',
  CONFIRMED: 'bg-wash text-action',
  SCHEDULED: 'bg-wash text-action',
  READY_FOR_DOCTOR: 'bg-action text-white',
  IN_PROGRESS: 'bg-action text-white',
  COMPLETED: 'bg-canvas text-muted',
  CANCELLED: 'bg-accent-wash text-accent',
  NO_SHOW: 'bg-accent-wash text-accent',
};

const human = (s: string) => s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export default function HospitalDoctorDashboardPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const { userName: doctorName } = useHospitalDoctorUser();

  const { stats, weeklyRevenue, loading: loadingStats, error: statsError } = useHospitalDashboardStats(hospitalId);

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
      setAppointments(sorted.slice(0, 30));
    } catch {
      setAppointments([]);
    } finally {
      setLoadingAppts(false);
    }
  }, []);

  const fetchNotifications = useCallback(async () => {
    setLoadingNotes(true);
    try {
      const res = await api.get<BackendNotification[] | { data: BackendNotification[] }>('/notifications?userType=doctor');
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

  const counts = useMemo(() => {
    const by = (s: string) => appointments.filter((a) => a.status === s).length;
    return {
      total: appointments.length,
      completed: by('COMPLETED'),
      waiting: appointments.filter((a) => ['PENDING', 'CONFIRMED', 'SCHEDULED', 'READY_FOR_DOCTOR'].includes(a.status)).length,
      cancelled: by('CANCELLED') + by('NO_SHOW'),
    };
  }, [appointments]);

  const patients = useMemo(() => {
    const seen = new Map<string, { name: string; visits: number; last: string }>();
    for (const a of appointments) {
      const name = [a.patient?.firstName, a.patient?.lastName].filter(Boolean).join(' ') || '—';
      const cur = seen.get(name);
      const when = a.scheduledAt || a.date;
      if (cur) cur.visits += 1;
      else seen.set(name, { name, visits: 1, last: when });
    }
    return [...seen.values()].sort((a, b) => b.visits - a.visits).slice(0, 5);
  }, [appointments]);

  const byStatus = stats?.appointmentsByStatus ?? { PENDING: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0 };
  const statusRows = [
    { label: t('hospital.completed', 'Completed'), value: byStatus.COMPLETED ?? 0, tone: 'var(--color-action)' },
    { label: t('hospital.active', 'Active'), value: (byStatus.PENDING ?? 0) + (byStatus.CONFIRMED ?? 0), tone: '#8FA79A' },
    { label: t('hospital.cancelled', 'Cancelled'), value: byStatus.CANCELLED ?? 0, tone: 'var(--color-accent)' },
  ];
  const statusTotal = statusRows.reduce((n, r) => n + r.value, 0) || 1;

  const weekTotal = weeklyRevenue.reduce((n, w) => n + (w.revenue ?? 0), 0);
  const weekMax = Math.max(...weeklyRevenue.map((w) => w.revenue ?? 0), 1);

  const nextUp = appointments.find((a) =>
    ['PENDING', 'CONFIRMED', 'SCHEDULED', 'READY_FOR_DOCTOR', 'IN_PROGRESS'].includes(a.status),
  );

  const when = (iso: string) =>
    new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  return (
    <div className="flex min-h-[calc(100vh-6.5rem)] flex-col gap-2.5">

      {statsError && (
        <div className="flex items-center justify-between gap-3 rounded-control border border-accent/30 bg-accent-wash px-3 py-2">
          <p className="text-[12px] text-accent">{t('hospital.statsFailed', 'The hospital figures did not load.')}</p>
          <button
            onClick={() => { fetchAppointments(); fetchNotifications(); }}
            className="shrink-0 rounded-control border border-accent/40 px-2.5 py-1 text-[11.5px] font-semibold text-accent"
          >
            {t('common.retry', 'Retry')}
          </button>
        </div>
      )}

      <div className="grid flex-1 grid-cols-12 gap-2.5 lg:grid-rows-[auto_1fr]">

        {/* 01 · Greeting, with the day summarised as chips */}
        <section className="col-span-12 self-start rounded-tile border border-rule bg-tile p-4 lg:col-span-5">
          <p className="text-[11px] text-muted">{greeting()},</p>
          <h1 className="font-display text-[26px] leading-tight tracking-[-0.02em] text-ink">{displayName}.</h1>
          <p className="mt-1.5 max-w-[42ch] text-[12px] leading-relaxed text-muted">
            {loadingAppts
              ? t('hospital.loadingDay', 'Reading your day…')
              : counts.waiting > 0
                ? `${counts.waiting} ${t('hospital.waitingNow', 'waiting to be seen')}, ${counts.completed} ${t('hospital.seenToday', 'seen')}.`
                : t('hospital.dayClear', 'Nothing waiting. Your list is clear.')}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Chip tone="action">{counts.waiting} {t('hospital.toSee', 'to see')}</Chip>
            <Chip tone={unread > 0 ? 'accent' : 'muted'}>{unread} {t('hospital.unread', 'unread')}</Chip>
            <Chip tone="muted">{counts.completed} {t('hospital.completedShort', 'done')}</Chip>
            <Chip tone="muted">{counts.cancelled} {t('hospital.cancelledShort', 'cancelled')}</Chip>
          </div>
        </section>

        {/* 02 · The figure card */}
        <section className="col-span-12 rounded-tile border border-rule bg-tile p-4 lg:col-span-4">
          <div className="flex items-start justify-between">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.appointmentsThisMonth', 'This month')}
            </p>
            <p className="text-[10.5px] text-muted">{t('hospital.hospitalWide', 'hospital wide')}</p>
          </div>
          <p className="mt-1 font-display text-[34px] leading-none tracking-[-0.02em] tabular-nums text-ink">
            {loadingStats ? '—' : (stats?.totalAppointments.thisMonth ?? 0).toLocaleString()}
          </p>

          <div className="mt-3 flex h-14 items-end gap-1.5">
            {weeklyRevenue.length === 0
              ? <p className="text-[11px] text-muted">{t('hospital.noSeries', 'No daily series returned.')}</p>
              : weeklyRevenue.map((w, i) => (
                  <div key={i} className="flex-1 rounded-t-[2px]"
                       style={{ height: `${Math.max(8, Math.round(((w.revenue ?? 0) / weekMax) * 100))}%`,
                                background: i === weeklyRevenue.length - 1 ? 'var(--color-action)' : 'var(--color-wash)' }} />
                ))}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-rule pt-2.5">
            <Stat label={t('hospital.patients', 'Patients')} value={stats?.totalPatients ?? 0} loading={loadingStats} />
            <Stat label={t('hospital.doctors', 'Doctors')} value={stats?.totalDoctors ?? 0} loading={loadingStats} />
            <Stat
              label={t('hospital.revenue', 'Revenue · hospital')}
              value={stats ? `${Math.round((stats.totalRevenue ?? 0) / 1000)}k` : 0}
              loading={loadingStats}
            />
          </div>
        </section>

        {/* 03 · The card that must not be missed */}
        <section className="col-span-12 rounded-tile border border-action bg-action p-4 text-white lg:col-span-3">
          <div className="flex items-center justify-between">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/60">
              {t('hospital.nextUp', 'Next up')}
            </p>
            <ClockIcon className="h-4 w-4 text-white/60" aria-hidden />
          </div>
          {nextUp ? (
            <>
              <p className="mt-2 font-display text-[19px] leading-tight">
                {[nextUp.patient?.firstName, nextUp.patient?.lastName].filter(Boolean).join(' ') || '—'}
              </p>
              <p className="mt-0.5 text-[11.5px] text-white/70">
                {when(nextUp.scheduledAt || nextUp.date)} · {human(nextUp.status)}
              </p>
              <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-white/80">
                {nextUp.reason || nextUp.type || t('hospital.noReason', 'No reason recorded')}
              </p>
              <Link href="/hospital/doctor/appointments"
                    className="mt-3 inline-flex items-center gap-1.5 rounded-control bg-white/12 px-2.5 py-1.5 text-[11.5px] font-semibold text-white hover:bg-white/20">
                {t('hospital.openList', 'Open list')} <ArrowRightIcon className="h-3 w-3" aria-hidden />
              </Link>
            </>
          ) : (
            <p className="mt-3 text-[12px] leading-relaxed text-white/75">
              {t('hospital.nothingWaiting', 'Nothing waiting. The next booking will appear here.')}
            </p>
          )}
        </section>

        {/* 04 · The list — carries status, not just names */}
        <section className="col-span-12 flex min-h-0 flex-col rounded-tile border border-rule bg-tile lg:col-span-8">
          <div className="flex items-baseline justify-between border-b border-rule px-4 py-2.5">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.recentAppointments', 'Recent appointments')}
            </p>
            <p className="text-[10.5px] text-muted">
              {counts.total} {t('hospital.records', 'records')}
            </p>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {loadingAppts ? (
              <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-7 animate-pulse rounded bg-canvas" />)}</div>
            ) : appointments.length === 0 ? (
              <div className="grid h-full place-items-center p-8 text-center">
                <div>
                  <CalendarIcon className="mx-auto h-7 w-7 text-muted/60" aria-hidden />
                  <p className="mt-2 text-[13px] font-semibold text-ink">{t('hospital.noAppointmentsYet', 'No appointments on your list yet.')}</p>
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
                          <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONE[a.status] ?? 'bg-canvas text-muted'}`}>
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

          <div className="flex items-center justify-between border-t border-rule px-4 py-2 text-[10.5px] text-muted">
            <span>{t('hospital.avgWaitUnknown', 'Average wait not recorded')}</span>
            <span className={counts.cancelled > 0 ? 'text-accent' : ''}>
              {counts.cancelled > 0
                ? `${counts.cancelled} ${t('hospital.notSeen', 'not seen')}`
                : t('hospital.allSeen', 'everyone seen')}
            </span>
          </div>
        </section>

        {/* 05 · Supporting column */}
        <aside className="col-span-12 flex flex-col gap-2.5 lg:col-span-4">

          <div className="rounded-tile border border-rule bg-tile p-3">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.byStatus', 'Appointments by status')}
            </p>
            <div className="mt-2 flex h-2 overflow-hidden rounded-full">
              {statusRows.map((r) => (
                <div key={r.label} style={{ width: `${(r.value / statusTotal) * 100}%`, background: r.tone }} />
              ))}
            </div>
            <div className="mt-2 space-y-1">
              {statusRows.map((r) => (
                <div key={r.label} className="flex items-center justify-between text-[11.5px]">
                  <span className="flex items-center gap-1.5 text-muted">
                    <span className="h-2 w-2 rounded-full" style={{ background: r.tone }} />
                    {r.label}
                  </span>
                  <span className="tabular-nums text-ink">{r.value}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-tile border border-rule bg-tile">
            <p className="border-b border-rule px-3 py-2 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-muted">
              {t('hospital.patients', 'Patients')}
            </p>
            {patients.length === 0 ? (
              <p className="px-3 py-3 text-[11.5px] text-muted">{t('hospital.noPatients', 'No patients yet.')}</p>
            ) : (
              <ul className="divide-y divide-rule">
                {patients.map((p) => (
                  <li key={p.name} className="flex items-center justify-between px-3 py-2">
                    <span className="truncate text-[11.5px] text-ink">{p.name}</span>
                    <span className="shrink-0 text-[10.5px] tabular-nums text-muted">
                      {p.visits} {p.visits === 1 ? t('hospital.visit', 'visit') : t('hospital.visits', 'visits')}
                    </span>
                  </li>
                ))}
              </ul>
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
                {notifications.slice(0, 5).map((n) => (
                  <li key={n.id} className="flex items-start gap-2 px-3 py-2">
                    {n.isRead
                      ? <CheckCircleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted/50" aria-hidden />
                      : <ExclamationTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />}
                    <div className="min-w-0">
                      <p className={n.isRead ? 'truncate text-[11.5px] text-muted' : 'truncate text-[11.5px] font-semibold text-ink'}>{n.title}</p>
                      <p className="text-[10px] text-muted">{when(n.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      <p className="text-[10px] text-muted">
        {t('hospital.missingFields',
          'Not shown because the API does not return them: average wait time, a thirty-day series, payment mix.',
        )}
      </p>
    </div>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone: 'action' | 'accent' | 'muted' }) {
  const map = {
    action: 'bg-wash text-action',
    accent: 'bg-accent text-white',
    muted: 'bg-canvas text-muted',
  };
  return <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${map[tone]}`}>{children}</span>;
}

function Stat({ label, value, loading }: { label: string; value: string | number; loading?: boolean }) {
  return (
    <div>
      <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 font-display text-[15px] leading-none tabular-nums text-ink">{loading ? '—' : value}</p>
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
