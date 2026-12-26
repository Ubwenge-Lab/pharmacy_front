// src/app/hospital/doctor/schedule/page.tsx
'use client';

import { appointmentInstant, formatKigaliTime, kigaliDayKey } from '@/lib/time';
import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  startOfWeek,
  addDays,
  addWeeks,
  subWeeks,
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isToday,
} from 'date-fns';
import Link from 'next/link';
import { ChevronLeftIcon, ChevronRightIcon } from '@heroicons/react/24/outline';
import PageHeader from '@/components/shell/PageHeader';
import { api } from '@/lib/api';
import { ScheduleEntry, EntryColor } from '@/types/hospital';

// ── Color map (unchanged) ─────────────────────────────────────────────────────

const COLOR_MAP: Record<EntryColor, string> = {
  blue: 'bg-wash text-action border-action/30',
  green: 'bg-wash text-action border-action/30',
  orange: 'bg-accent-wash text-alert border-accent/30',
  purple: 'bg-canvas text-muted border-rule',
  red: 'bg-accent-wash text-alert border-accent/30',
};

// ── Backend appointment type ──────────────────────────────────────────────────

interface BackendAppointment {
  id: string;
  date: string;  // as stored: Kigali wall clock labelled UTC
  startsAt?: string;
  status: string;
  type?: string;
  reason?: string;
  patient: { firstName: string; lastName: string };
}

// ── Adapter ───────────────────────────────────────────────────────────────────

function toEntryColor(status: string): EntryColor {
  switch (status) {
  case 'COMPLETED':  return 'green';
  case 'CANCELLED':  return 'red';
  case 'READY_FOR_DOCTOR': return 'purple';
  case 'PENDING':  return 'orange';
  default:  return 'blue';
  }
}

function toScheduleEntry(a: BackendAppointment): ScheduleEntry {
  const at = appointmentInstant(a);
  const time = formatKigaliTime(at);
  return {
  id:  a.id,
  patientName: `${a.patient?.firstName ?? ''} ${a.patient?.lastName ?? ''}`.trim(),
  date:  kigaliDayKey(at),
  time,
  startTime:  time,
  type:  a.type ?? 'IN_PERSON',
  color:  toEntryColor(a.status),
  };
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function WeekSkeleton() {
  return (
  <div className="grid grid-cols-1 gap-3 animate-pulse sm:grid-cols-7">
  {Array.from({ length: 7 }).map((_, i) => (
  <div key={i} className="flex flex-col gap-4">
  <div className="h-16 rounded-control bg-canvas" />
  <div className="flex-1 min-h-[500px] rounded-tile bg-canvas p-3 space-y-3">
  <div className="h-16 rounded-control bg-rule" />
  <div className="h-16 rounded-control bg-rule opacity-60" />
  </div>
  </div>
  ))}
  </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function DoctorSchedulePage() {
  const { t } = useTranslation();

  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode,  setViewMode]  = useState<'WEEK' | 'MONTH'>('WEEK');
  const [entries,  setEntries]  = useState<ScheduleEntry[]>([]);
  const [loading,  setLoading]  = useState(true);
  const [error,  setError]  = useState<string | null>(null);

  // Week / month ranges
  const weekStart  = startOfWeek(currentDate, { weekStartsOn: 1 });
  const weekDays  = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekEnd  = weekDays[6];
  const monthStart = startOfMonth(currentDate);
  const monthEnd  = endOfMonth(currentDate);
  const monthDays  = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Navigation
  const handlePrev = () => {
  if (viewMode === 'WEEK') setCurrentDate(subWeeks(currentDate, 1));
  else setCurrentDate(addDays(monthStart, -1));
  };
  const handleNext = () => {
  if (viewMode === 'WEEK') setCurrentDate(addWeeks(currentDate, 1));
  else setCurrentDate(addDays(monthEnd, 1));
  };

  // ── Fetch ─────────────────────────────────────────────────────────────────
  // GET /api/appointments?from=YYYY-MM-DD&to=YYYY-MM-DD
  // Backend now accepts from/to params for DOCTOR role (patched in this PR).
  // Re-fires whenever currentDate or viewMode changes so each navigation
  // fetches only the visible window.

  const fetchSchedule = useCallback(async () => {
  setLoading(true);
  setError(null);
  try {
  const from = viewMode === 'WEEK'
  ? format(weekDays[0], 'yyyy-MM-dd')
  : format(monthStart, 'yyyy-MM-dd');
  const to  = viewMode === 'WEEK'
  ? format(weekEnd, 'yyyy-MM-dd')
  : format(monthEnd, 'yyyy-MM-dd');

  const res = await api.get<BackendAppointment[] | { data: BackendAppointment[] }>(
  `/appointments?from=${from}&to=${to}`
  );
  const raw = Array.isArray(res.data) ? res.data : (res.data as any)?.data ?? [];
  setEntries(raw.map(toScheduleEntry));
  } catch (err: any) {
  setError(err?.response?.data?.message ?? err?.message ?? t('hosB.failedToLoadSchedule', 'Failed to load schedule.'));
  } finally {
  setLoading(false);
  }
  }, [currentDate, viewMode]);

  useEffect(() => { fetchSchedule(); }, [fetchSchedule]);

  const getEntriesForDay = (day: Date) =>
  entries.filter((e) => e.date === format(day, 'yyyy-MM-dd'));

  // ── Render ────────────────────────────────────────────────────────────────

  const totalVisible = entries.length;
  const todayCount = entries.filter((e) => e.date === kigaliDayKey()).length;
  const openDay = (day: Date) => { setCurrentDate(day); setViewMode('WEEK'); };
  const rangeLabel = viewMode === 'WEEK'
  ? `${format(weekDays[0], 'MMM d')} - ${format(weekDays[6], 'MMM d, yyyy')}`
  : format(currentDate, 'MMMM yyyy');
  const seg = (active: boolean) =>
  `min-h-[44px] rounded-control px-4 text-[14px] font-semibold transition-colors duration-100 sm:min-h-9 ${active ? 'bg-wash text-action' : 'text-muted hover:text-ink'}`;
  const nav = 'grid h-11 w-11 place-items-center rounded-control border border-rule bg-tile text-muted transition-colors duration-100 hover:bg-canvas hover:text-ink sm:h-9 sm:w-9';

  return (
  <div className="mx-auto max-w-7xl space-y-4 p-4 lg:p-6">
  <PageHeader
  eyebrow={t('hospital.scheduleEyebrow', 'Doctor - Calendar')}
  title={t('hospital.scheduleTitle', 'Schedule')}
  lede={t('hospital.scheduleSubtitle', 'Your appointments by week or month. Select one to open it.')}
  facts={[
  { label: t('hospital.scheduleRange', 'Showing'), value: rangeLabel },
  { label: t('hospital.scheduleInRange', 'Appointments in range'), value: loading ? '-' : String(totalVisible) },
  { label: t('hospital.scheduleToday', 'Today'), value: loading ? '-' : String(todayCount) },
  ]}
  />

  {error && (
  <div role="alert" className="flex items-center gap-3 rounded-control border border-accent/30 bg-accent-wash px-4 py-3 text-[14px] text-alert">
  <span><span className="font-semibold">{t('hospital.failedLoadSchedule', 'Could not load the schedule')}:</span> {error}</span>
  <button onClick={fetchSchedule} className="ml-auto min-h-[44px] px-2 text-[12px] font-semibold underline sm:min-h-0">
  {t('common.retry', 'Retry')}
  </button>
  </div>
  )}

  <div className="flex flex-wrap items-center justify-between gap-3 rounded-tile border border-rule bg-tile p-3">
  <div className="flex items-center gap-1 rounded-control border border-rule bg-canvas p-1">
  <button onClick={() => setViewMode('WEEK')} className={seg(viewMode === 'WEEK')}>{t('hospital.weeklyOverview', 'Week')}</button>
  <button onClick={() => setViewMode('MONTH')} className={seg(viewMode === 'MONTH')}>{t('hospital.monthlyView', 'Month')}</button>
  </div>
  <div className="flex items-center gap-2">
  <button onClick={handlePrev} className={nav} aria-label={t('hosB.previous', 'Previous')}><ChevronLeftIcon className="h-4 w-4" /></button>
  <span className="min-w-[150px] text-center text-[14px] font-semibold text-ink">{rangeLabel}</span>
  <button onClick={handleNext} className={nav} aria-label={t('hosB.next', 'Next')}><ChevronRightIcon className="h-4 w-4" /></button>
  </div>
  </div>

  {viewMode === 'WEEK' && (
  loading ? <WeekSkeleton /> : (
  <>
  <div className="grid grid-cols-1 gap-3 sm:grid-cols-7">
  {weekDays.map((day) => {
  const dayEntries = getEntriesForDay(day);
  const isTodayDay = isToday(day);
  return (
  <div key={day.toISOString()} className="flex min-w-0 flex-col gap-2">
  <div className={`rounded-control border py-2 text-center ${isTodayDay ? 'border-action/30 bg-wash' : 'border-rule bg-tile'}`}>
  <p className={`text-[12px] font-semibold uppercase tracking-[0.14em] ${isTodayDay ? 'text-action' : 'text-muted'}`}>{format(day, 'EEE')}</p>
  <p className={`font-display text-[19px] leading-tight ${isTodayDay ? 'text-action' : 'text-ink'}`}>{format(day, 'd')}</p>
  </div>
  <div className={`min-h-[96px] space-y-2 rounded-tile border border-rule p-2 sm:min-h-[260px] ${isTodayDay ? 'bg-wash/40' : 'bg-tile'}`}>
  {dayEntries.length > 0
  ? dayEntries.map((entry) => (
  <Link
  key={entry.id}
  href={`/hospital/doctor/appointments/${entry.id}`}
  className={`block min-h-[44px] rounded-control border p-2 transition-colors duration-100 hover:border-action focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-action/30 ${COLOR_MAP[entry.color]}`}
  >
  <p className="text-[12px] font-semibold tabular-nums">{entry.time}</p>
  <p className="truncate text-[14px] font-semibold leading-tight">{entry.patientName || t('common.unknown', 'Unknown')}</p>
  {entry.type && <p className="mt-0.5 truncate text-[12px]">{entry.type}</p>}
  </Link>
  ))
  : (
  <p className="py-4 text-center text-[12px] text-muted">{t('hospital.noAppointmentsDay', 'No appointments')}</p>
  )}
  </div>
  </div>
  );
  })}
  </div>
  <p className="text-[12px] text-muted">{t('hospital.scheduleEndWeek', 'End of week')} - {totalVisible} {t('hospital.scheduleAppointments', 'appointments')}</p>
  </>
  )
  )}

  {viewMode === 'MONTH' && (
  loading ? (
  <div className="h-[600px] animate-pulse rounded-tile border border-rule bg-tile" />
  ) : (
  <div className="overflow-hidden rounded-tile border border-rule bg-tile">
  <div className="grid grid-cols-7 border-b border-rule bg-canvas">
  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
  <div key={d} className="py-2 text-center text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">{d}</div>
  ))}
  </div>
  <div className="grid grid-cols-7">
  {Array.from({ length: (monthStart.getDay() + 6) % 7 }).map((_, i) => (
  <div key={`pad-${i}`} className="h-16 border-b border-r border-rule bg-canvas/60 sm:h-24" />
  ))}
  {monthDays.map((day) => {
  const dayEntries = getEntriesForDay(day);
  const isTodayDay = isToday(day);
  return (
  <button
  type="button"
  key={day.toISOString()}
  onClick={() => openDay(day)}
  aria-label={t('hosB.formatLengthAppointments', { defaultValue: '{{format}}, {{length}} appointments', format: format(day, 'EEEE d MMMM'), length: dayEntries.length })}
  className={`relative h-16 border-b border-r border-rule p-1.5 text-left transition-colors duration-100 hover:bg-canvas focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-action/30 sm:h-24 sm:p-2 ${isTodayDay ? 'bg-wash/60' : ''}`}
  >
  <span className={`text-[12px] font-semibold ${isTodayDay ? 'text-action' : 'text-ink'}`}>{format(day, 'd')}</span>
  {dayEntries.length > 0 && (
  <span className="mt-1 block w-fit rounded-full bg-wash px-1.5 py-0.5 text-[12px] font-semibold text-action">
  {dayEntries.length}
  </span>
  )}
  </button>
  );
  })}
  </div>
  <p className="border-t border-rule px-3 py-2 text-[12px] text-muted">
  {t('hospital.scheduleEnd', 'End of month')} - {totalVisible} {t('hospital.scheduleAppointments', 'appointments')}
  </p>
  </div>
  )
  )}
  </div>
  );
}
