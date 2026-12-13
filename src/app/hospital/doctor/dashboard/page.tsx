// src/app/hospital/doctor/dashboard/page.tsx

'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { ArrowRightIcon, CalendarIcon, CheckCircleIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { useHospitalId, useHospitalDoctorUser, useHospitalDashboardStats } from '@/lib/hospital';

/**
 * Doctor home — the approved dashboard layout.
 *
 * Structure, in reading order:
 *   1. Greeting card: shift eyebrow, serif greeting, one sentence, the day as chips
 *      under a hairline.
 *   2. Clinic card: the hero figure, a seven-day bar strip and three metrics.
 *   3. The work: a two-line-per-row list with status, waiting rows tinted.
 *   4. The dark card: who is next, with ref / status / date beneath the name.
 *   5. Status split, then the hospital totals.
 *
 * Two fields the reference shows are not in the API — average wait and room.
 * They are replaced with values we do have (status, date) rather than invented,
 * and the footer says so.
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

const WAITING = ['PENDING', 'CONFIRMED', 'SCHEDULED', 'READY_FOR_DOCTOR', 'IN_PROGRESS'];

const STATE_PILL: Record<string, string> = {
  WAITING: 'bg-accent-wash text-accent',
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

  const { stats, loading: loadingStats, error: statsError } = useHospitalDashboardStats(hospitalId);

  const [appointments, setAppointments] = useState<BackendAppointment[]>([]);
  const [notifications, setNotifications] = useState<BackendNotification[]>([]);
  const [loadingAppts, setLoadingAppts] = useState(true);
  const [loadingNotes, setLoadingNotes] = useState(true);

  const shift = () => {
    const h = new Date().getHours();
    if (h < 12) return t('hospital.shiftMorning', 'Morning shift');
    if (h < 17) return t('hospital.shiftAfternoon', 'Afternoon shift');
    return t('hospital.shiftEvening', 'Evening shift');
  };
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
      setAppointments(
        [...raw].sort((a, b) => new Date(b.scheduledAt || b.date).getTime() - new Date(a.scheduledAt || a.date).getTime()),
      );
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
    const waiting = appointments.filter((a) => WAITING.includes(a.status)).length;
    const completed = appointments.filter((a) => a.status === 'COMPLETED').length;
    const cancelled = appointments.filter((a) => ['CANCELLED', 'NO_SHOW'].includes(a.status)).length;
    return { total: appointments.length, waiting, completed, cancelled };
  }, [appointments]);

  // seven-day strip from the appointment dates we actually have
  const week = useMemo(() => {
    const days: { label: string; count: number }[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({
        label: d.toLocaleDateString('en-GB', { weekday: 'short' }),
        count: appointments.filter((a) => (a.scheduledAt || a.date).slice(0, 10) === key).length,
      });
    }
    return days;
  }, [appointments]);
  const weekMax = Math.max(...week.map((d) => d.count), 1);

  const nextUp = appointments.find((a) => WAITING.includes(a.status));

  const byStatus = stats?.appointmentsByStatus ?? { PENDING: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0 };
  const statusSplit = [
    { label: t('hospital.completed', 'Completed'), value: byStatus.COMPLETED ?? 0, tone: 'var(--color-action)' },
    { label: t('hospital.active', 'Waiting'), value: (byStatus.PENDING ?? 0) + (byStatus.CONFIRMED ?? 0), tone: 'var(--color-accent)' },
    { label: t('hospital.cancelled', 'Cancelled'), value: byStatus.CANCELLED ?? 0, tone: '#B9B0A0' },
  ];
  const splitTotal = statusSplit.reduce((n, s) => n + s.value, 0) || 1;

  const timeOf = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const dateOf = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

  return (
    <div className="flex flex-col gap-3">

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

      {/* ── Row 1 ─────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-12 gap-3">

        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-7">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            {shift()} · {t('hospital.clinic', 'Clinic')}
          </p>
          <h1 className="mt-2 font-display text-[30px] leading-[1.15] tracking-[-0.02em] text-ink">
            {greeting()}, <span className="italic">{displayName}.</span>
          </h1>
          <p className="mt-2 max-w-[52ch] text-[12.5px] leading-relaxed text-muted">
            {loadingAppts
              ? t('hospital.loadingDay', 'Reading your day…')
              : counts.waiting > 0
                ? `${counts.waiting} ${t('hospital.waitingSentence', 'patients are waiting to be seen, and your list has')} ${counts.total} ${t('hospital.bookings', 'bookings')}.`
                : t('hospital.dayClear', 'Nothing waiting. Your list is clear.')}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-rule pt-3">
            <Chip tone="ok">{counts.waiting} {t('hospital.waiting', 'waiting')}</Chip>
            <Chip tone={unread > 0 ? 'al' : 'wt'}>{unread} {t('hospital.unread', 'unread')}</Chip>
            <Chip tone="wt">{counts.completed} {t('hospital.seen', 'seen')}</Chip>
            <Chip tone="wt">{counts.cancelled} {t('hospital.cancelled', 'cancelled')}</Chip>
          </div>
        </section>

        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-5">
          <div className="flex items-start justify-between">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('hospital.todaysClinic', "Today's clinic")}
            </p>
            <span className="rounded-full bg-wash px-2 py-0.5 text-[10px] font-semibold text-action">
              {t('hospital.live', 'live')}
            </span>
          </div>

          <div className="mt-2 flex items-end justify-between gap-4">
            <div>
              <p className="font-display text-[40px] leading-none tracking-[-0.02em] tabular-nums text-ink">
                {loadingAppts ? '—' : counts.total}
              </p>
              <p className="mt-1 text-[11px] text-muted">{t('hospital.totalBookings', 'total bookings')}</p>
            </div>
            <div className="flex h-14 flex-1 items-end justify-end gap-1.5">
              {week.map((d, i) => (
                <div
                  key={d.label}
                  title={`${d.label}: ${d.count}`}
                  className="w-full max-w-[18px] rounded-t-[2px]"
                  style={{
                    height: `${Math.max(8, Math.round((d.count / weekMax) * 100))}%`,
                    background: i === week.length - 1 ? 'var(--color-action)' : 'var(--color-wash)',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-rule pt-3">
            <Metric label={t('hospital.seen', 'Seen')} value={counts.completed} />
            <Metric label={t('hospital.waiting', 'Waiting')} value={counts.waiting} />
            <Metric label={t('hospital.cancelled', 'Cancelled')} value={counts.cancelled} />
          </div>
        </section>
      </div>

      {/* ── Row 2 ─────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-12 items-start gap-3">

        <section className="col-span-12 overflow-hidden rounded-tile border border-rule bg-tile lg:col-span-7">
          <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
            <div className="flex items-baseline gap-2">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('hospital.toBeSeen', 'To be seen')}
              </p>
              <span className="text-[11px] text-muted">
                {counts.total} {t('hospital.booked', 'booked')} · {counts.waiting} {t('hospital.waiting', 'waiting')} ·{' '}
                {t('hospital.yourList', 'your list')}
              </span>
            </div>
            <Link href="/hospital/doctor/appointments" className="flex items-center gap-1 text-[11.5px] font-semibold text-action">
              {t('hospital.viewAll', 'View all')} <ArrowRightIcon className="h-3 w-3" aria-hidden />
            </Link>
          </div>

          {loadingAppts ? (
            <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-9 animate-pulse rounded bg-canvas" />)}</div>
          ) : appointments.length === 0 ? (
            <div className="p-8 text-center">
              <CalendarIcon className="mx-auto h-7 w-7 text-muted/60" aria-hidden />
              <p className="mt-2 text-[13px] font-semibold text-ink">{t('hospital.noAppointmentsYet', 'No appointments on your list yet.')}</p>
              <p className="mx-auto mt-1 max-w-[38ch] text-[11.5px] leading-relaxed text-muted">
                {t('hospital.noAppointmentsHint', 'Booked patients appear here as soon as reception sends them.')}
              </p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr>
                  <Th w="78px">{t('hospital.ref', 'Ref')}</Th>
                  <Th>{t('hospital.patientReason', 'Patient & reason')}</Th>
                  <Th w="76px">{t('hospital.time', 'Time')}</Th>
                  <Th right w="94px">{t('hospital.state', 'State')}</Th>
                </tr>
              </thead>
              <tbody>
                {appointments.slice(0, 8).map((a) => {
                  const name = [a.patient?.firstName, a.patient?.lastName].filter(Boolean).join(' ') || '—';
                  const isWaiting = WAITING.includes(a.status);
                  return (
                    <tr key={a.id} className={isWaiting ? 'bg-wash/40' : ''}>
                      <Td>
                        <span className="font-display text-[12px] text-muted">
                          #{a.id.slice(-4).toUpperCase()}
                        </span>
                      </Td>
                      <Td>
                        <span className="block text-[12px] font-semibold text-ink">{name}</span>
                        <span className="block text-[10.5px] text-muted">{a.reason || a.type || '—'}</span>
                      </Td>
                      <Td muted>{timeOf(a.scheduledAt || a.date)}</Td>
                      <Td right>
                        <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATE_PILL[a.status] ?? 'bg-canvas text-muted'}`}>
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

        <div className="col-span-12 flex flex-col gap-3 lg:col-span-5">
          {/* dark next-up card */}
          <section className="rounded-tile border border-action bg-action p-4 text-white">
            <div className="flex items-center justify-between">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/55">
                {t('hospital.nextUp', 'Next up')}
              </p>
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/55">
                {counts.waiting} {t('hospital.pending', 'pending')}
              </p>
            </div>

            {nextUp ? (
              <>
                <p className="mt-2 font-display text-[22px] leading-tight">
                  {[nextUp.patient?.firstName, nextUp.patient?.lastName].filter(Boolean).join(' ') || '—'}
                </p>
                <p className="mt-0.5 text-[11.5px] text-white/75">
                  {timeOf(nextUp.scheduledAt || nextUp.date)} · {nextUp.reason || nextUp.type || t('hospital.noReason', 'No reason recorded')}
                </p>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
                  <Cell label={t('hospital.ref', 'Ref')} value={`#${nextUp.id.slice(-4).toUpperCase()}`} />
                  <Cell label={t('hospital.state', 'State')} value={human(nextUp.status)} />
                  <Cell label={t('hospital.date', 'Date')} value={dateOf(nextUp.scheduledAt || nextUp.date)} />
                </div>

                <Link
                  href="/hospital/doctor/appointments"
                  className="mt-3 block rounded-control bg-white px-3 py-2 text-center text-[12px] font-semibold text-action"
                >
                  {t('hospital.openRecord', 'Open record')}
                </Link>
              </>
            ) : (
              <p className="mt-3 text-[12.5px] leading-relaxed text-white/80">
                {t('hospital.nothingWaiting', 'Nothing waiting. The next booking will appear here.')}
              </p>
            )}
          </section>

          {/* status split */}
          <section className="rounded-tile border border-rule bg-tile p-4">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('hospital.byStatus', 'By status')} · {t('hospital.hospitalWide', 'hospital-wide')}
            </p>
            <div className="mt-2.5 flex h-2 overflow-hidden rounded-full">
              {statusSplit.map((s) => (
                <div key={s.label} style={{ width: `${(s.value / splitTotal) * 100}%`, background: s.tone }} />
              ))}
            </div>
            <div className="mt-2.5 flex flex-wrap justify-between gap-2 text-[11px]">
              {statusSplit.map((s) => (
                <span key={s.label} className="flex items-center gap-1.5 text-muted">
                  <span className="h-2 w-2 rounded-full" style={{ background: s.tone }} />
                  <b className="font-semibold text-ink tabular-nums">{s.value}</b> {s.label}
                </span>
              ))}
            </div>

            <p className="mt-2 text-[10px] leading-snug text-muted">
              {t('hospital.splitScope', 'Counts every appointment in the hospital, not only yours.')}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-rule pt-3">
              <Cell label={t('hospital.patients', 'Patients')} value={loadingStats ? '—' : (stats?.totalPatients ?? 0)} />
              <Cell label={t('hospital.doctors', 'Doctors')} value={loadingStats ? '—' : (stats?.totalDoctors ?? 0)} />
            </div>
          </section>

          {/* alerts */}
          <section className="overflow-hidden rounded-tile border border-rule bg-tile">
            <p className="border-b border-rule px-4 py-2.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('hospital.alerts', 'Alerts')}
            </p>
            {loadingNotes ? (
              <div className="space-y-2 p-3">{[0, 1].map((i) => <div key={i} className="h-5 animate-pulse rounded bg-canvas" />)}</div>
            ) : notifications.length === 0 ? (
              <p className="px-4 py-4 text-[11.5px] text-muted">{t('hospital.noAlerts', 'Nothing new.')}</p>
            ) : (
              <ul className="divide-y divide-rule">
                {notifications.slice(0, 4).map((n) => (
                  <li key={n.id} className="flex items-start gap-2 px-4 py-2.5">
                    {n.isRead
                      ? <CheckCircleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted/50" aria-hidden />
                      : <ExclamationTriangleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" aria-hidden />}
                    <div className="min-w-0">
                      <p className={n.isRead ? 'truncate text-[11.5px] text-muted' : 'truncate text-[11.5px] font-semibold text-ink'}>{n.title}</p>
                      <p className="text-[10px] text-muted">{dateOf(n.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <p className="text-[10px] text-muted">
        {t(
          'hospital.missingFields',
          'Average wait and room are not returned by the API; the card shows status and date instead.',
        )}
      </p>
    </div>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone: 'ok' | 'al' | 'wt' }) {
  const map = { ok: 'bg-wash text-action', al: 'bg-accent-wash text-accent', wt: 'bg-canvas text-muted' };
  return <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${map[tone]}`}>{children}</span>;
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="font-display text-[17px] leading-none tabular-nums text-ink">{value}</p>
      <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-[9px] font-semibold uppercase tracking-[0.1em] opacity-60">{label}</p>
      <p className="mt-0.5 text-[12px] font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Th({ children, right, w }: { children: React.ReactNode; right?: boolean; w?: string }) {
  return (
    <th
      style={{ width: w }}
      className={`bg-[#FAF6EE] px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted ${right ? 'text-right' : 'text-left'}`}
    >
      {children}
    </th>
  );
}

function Td({ children, right, muted }: { children: React.ReactNode; right?: boolean; muted?: boolean }) {
  return (
    <td className={`border-t border-[#F3EEE3] px-4 py-2.5 ${right ? 'text-right' : ''} ${muted ? 'text-[12px] text-muted' : ''}`}>
      {children}
    </td>
  );
}
