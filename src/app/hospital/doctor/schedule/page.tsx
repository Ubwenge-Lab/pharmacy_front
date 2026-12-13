// src/app/hospital/doctor/schedule/page.tsx
'use client';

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
import { ChevronLeftIcon, ChevronRightIcon, CalendarIcon, PlusIcon } from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { ScheduleEntry, EntryColor } from '@/types/hospital';

// ── Color map (unchanged) ─────────────────────────────────────────────────────

const COLOR_MAP: Record<EntryColor, string> = {
  blue: 'bg-wash text-action border-action/30',
  green: 'bg-wash text-action border-action/30',
  orange: 'bg-accent-wash text-accent border-accent/30',
  purple: 'bg-canvas text-muted border-rule',
  red: 'bg-accent-wash text-accent border-accent/30',
};

// ── Backend appointment type ──────────────────────────────────────────────────

interface BackendAppointment {
  id: string;
  date: string;  // ISO datetime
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
  const d  = new Date(a.date);
  const time = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  return {
  id:  a.id,
  patientName: `${a.patient?.firstName ?? ''} ${a.patient?.lastName ?? ''}`.trim(),
  date:  format(d, 'yyyy-MM-dd'),
  time,
  startTime:  time,
  type:  a.type ?? 'IN_PERSON',
  color:  toEntryColor(a.status),
  };
}

// ── Skeleton ──────────────────────────────────────────────────────────────────

function WeekSkeleton() {
  return (
  <div className="grid grid-cols-7 gap-4 animate-pulse">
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
  setError(err?.response?.data?.message ?? err?.message ?? 'Failed to load schedule.');
  } finally {
  setLoading(false);
  }
  }, [currentDate, viewMode]);

  useEffect(() => { fetchSchedule(); }, [fetchSchedule]);

  const getEntriesForDay = (day: Date) =>
  entries.filter((e) => e.date === format(day, 'yyyy-MM-dd'));

  // ── Render ────────────────────────────────────────────────────────────────

  return (
  <div className="max-w-7xl mx-auto p-4 lg:p-8 space-y-6">

  {/* Hero */}
  <div className="relative rounded-tile overflow-hidden px-8 py-12 bg-canvas  border border-action/30/50 shadow-sm">
  <div className="relative z-10">
  <h1 className="text-4xl font-extrabold text-action tracking-tight">
  {t('hospital.scheduleTitle')}
  </h1>
  <p className="text-action/80 mt-2 text-lg font-medium">
  {t('hospital.scheduleSubtitle')}
  </p>
  </div>
  <div className="absolute top-1/2 -right-8 -translate-y-1/2 opacity-10">
  <CalendarIcon className="w-64 h-64 text-action" />
  </div>
  </div>

  {/* Error banner */}
  {error && (
  <div className="rounded-control bg-accent-wash border border-accent/30 px-5 py-4 text-sm text-accent flex items-center gap-3">
  <span className="font-semibold">{t('hospital.failedLoadSchedule')}:</span> {error}
  <button onClick={fetchSchedule} className="ml-auto underline text-accent hover:text-accent text-xs font-semibold">
  {t('common.retry')}
  </button>
  </div>
  )}

  {/* Controls */}
  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-tile p-4 rounded-tile shadow-sm border border-rule">
  <div className="flex items-center gap-2 bg-canvas p-1 rounded-control border border-rule">
  <button
  onClick={() => setViewMode('WEEK')}
  className={`px-6 py-2 rounded-control text-sm font-semibold transition-all ${viewMode === 'WEEK' ? 'bg-wash text-white shadow-sm' : 'text-muted hover:text-ink'}`}
  >
  {t('hospital.weeklyOverview')}
  </button>
  <button
  onClick={() => setViewMode('MONTH')}
  className={`px-6 py-2 rounded-control text-sm font-semibold transition-all ${viewMode === 'MONTH' ? 'bg-wash text-white shadow-sm' : 'text-muted hover:text-ink'}`}
  >
  {t('hospital.monthlyView')}
  </button>
  </div>

  <div className="flex items-center gap-4">
  <div className="flex items-center gap-2">
  <button onClick={handlePrev} className="p-2 rounded-full hover:bg-canvas transition-colors border border-rule">
  <ChevronLeftIcon className="w-5 h-5 text-muted" />
  </button>
  <span className="text-base font-bold text-ink min-w-[140px] text-center">
  {viewMode === 'WEEK'
  ? `${format(weekDays[0], 'MMM d')} - ${format(weekDays[6], 'MMM d, yyyy')}`
  : format(currentDate, 'MMMM yyyy')}
  </span>
  <button onClick={handleNext} className="p-2 rounded-full hover:bg-canvas transition-colors border border-rule">
  <ChevronRightIcon className="w-5 h-5 text-muted" />
  </button>
  </div>
  <button className="flex items-center gap-2 bg-wash hover:bg-wash text-white px-5 py-2.5 rounded-control text-sm font-bold shadow-sm transition-all">
  <PlusIcon className="w-4 h-4" />
  {t('hospital.reserveTimeSlot')}
  </button>
  </div>
  </div>

  {/* Weekly View */}
  {viewMode === 'WEEK' && (
  loading ? <WeekSkeleton /> : (
  <div className="grid grid-cols-7 gap-4">
  {weekDays.map((day, idx) => {
  const dayEntries = getEntriesForDay(day);
  const isTodayDay = isToday(day);
  return (
  <div key={idx} className="flex flex-col gap-4">
  <div className={`text-center py-3 rounded-control border transition-all ${isTodayDay ? 'bg-wash border-action/30 shadow-sm' : 'bg-tile border-rule'}`}>
  <p className={`text-xs font-bold uppercase tracking-wider ${isTodayDay ? 'text-action' : 'text-muted'}`}>{format(day, 'EEE')}</p>
  <p className={`text-xl font-black mt-0.5 ${isTodayDay ? 'text-action' : 'text-ink'}`}>{format(day, 'd')}</p>
  </div>
  <div className={`flex-1 min-h-[500px] rounded-tile p-3 space-y-3 transition-colors ${isTodayDay ? 'bg-wash/30' : 'bg-canvas/50'}`}>
  {dayEntries.length > 0
  ? dayEntries.map((entry) => (
  <div key={entry.id} className={`p-3 rounded-control border shadow-sm transition-transform hover:scale-[1.02] cursor-pointer ${COLOR_MAP[entry.color]}`}>
  <p className="text-[10px] font-bold opacity-70 uppercase mb-1">{entry.time}</p>
  <p className="text-sm font-bold leading-tight">{entry.patientName}</p>
  {entry.type && <p className="text-[10px] font-medium mt-1 truncate opacity-80">{entry.type}</p>}
  </div>
  ))
  : (
  <div className="flex flex-col items-center justify-center h-full opacity-20 py-10">
  <CalendarIcon className="w-8 h-8 mb-2" />
  <p className="text-xs font-medium">{t('hospital.noShiftsScheduled')}</p>
  </div>
  )}
  </div>
  </div>
  );
  })}
  </div>
  )
  )}

  {/* Monthly View */}
  {viewMode === 'MONTH' && (
  loading ? (
  <div className="bg-tile rounded-tile border border-rule shadow-sm h-[600px] animate-pulse" />
  ) : (
  <div className="bg-tile rounded-tile border border-rule shadow-sm overflow-hidden">
  <div className="grid grid-cols-7 bg-canvas border-b border-rule">
  {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
  <div key={d} className="py-3 text-center text-xs font-bold text-muted uppercase tracking-widest">{d}</div>
  ))}
  </div>
  <div className="grid grid-cols-7">
  {Array.from({ length: (startOfWeek(monthStart, { weekStartsOn: 1 }).getDay() + 6) % 7 }).map((_, i) => (
  <div key={`pad-${i}`} className="h-32 border-b border-r border-rule opacity-20" />
  ))}
  {monthDays.map((day, idx) => {
  const dayEntries = getEntriesForDay(day);
  const isTodayDay = isToday(day);
  return (
  <div key={idx} className={`h-32 p-3 border-b border-r border-rule transition-colors relative ${isTodayDay ? 'bg-wash/50' : 'hover:bg-canvas/50'}`}>
  <span className={`text-sm font-bold ${isTodayDay ? 'text-action bg-wash w-7 h-7 flex items-center justify-center rounded-full' : 'text-ink'}`}>
  {format(day, 'd')}
  </span>
  {dayEntries.length > 0 && (
  <div className="mt-2 space-y-1">
  <div className="flex items-center gap-1 bg-wash text-white rounded-md px-2 py-1 shadow-sm">
  <span className="text-[10px] font-bold">{dayEntries.length}</span>
  <span className="text-[10px] font-medium">{t('hospital.shifts')}</span>
  </div>
  <div className="flex -space-x-1.5 overflow-hidden">
  {dayEntries.slice(0, 3).map((e) => (
  <div key={e.id} className={`w-4 h-4 rounded-full border border-white shadow-sm ${e.color === 'blue' ? 'bg-wash' : e.color === 'green' ? 'bg-wash' : e.color === 'orange' ? 'bg-accent-wash' : e.color === 'purple' ? 'bg-canvas' : 'bg-accent-wash'}`} />
  ))}
  {dayEntries.length > 3 && (
  <div className="w-4 h-4 rounded-full bg-rule border border-white text-[8px] flex items-center justify-center font-bold text-muted">+{dayEntries.length - 3}</div>
  )}
  </div>
  </div>
  )}
  </div>
  );
  })}
  </div>
  </div>
  )
  )}
  </div>
  );
}
