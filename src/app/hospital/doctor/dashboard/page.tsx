// src/app/hospital/doctor/dashboard/page.tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import { CalendarIcon, UsersIcon, UserPlusIcon, BanknotesIcon } from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { useHospitalId, useHospitalDoctorUser, useHospitalDashboardStats } from '@/lib/hospital';

// ── Types ──────────────────────────────────────────────────────────────────────

// GET /appointments (doctor-scoped, last 5)
interface BackendAppointment {
  id: string;
  date: string;
  status: string;
  type?: string;
  reason?: string;
  patient: { firstName: string; lastName: string };
}

// GET /notifications
interface BackendNotification {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

// ── Status badge map ──────────────────────────────────────────────────────────

const STATUS_MAP: Record<string, { bg: string; color: string }> = {
  PENDING:  { bg: 'var(--color-wash)', color: 'var(--color-action)' },
  CONFIRMED:  { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)' },
  SCHEDULED:  { bg: 'var(--color-wash)', color: 'var(--color-action)' },
  READY_FOR_DOCTOR: { bg: 'var(--color-wash)', color: 'var(--color-action)' },
  COMPLETED:  { bg: 'var(--color-wash)', color: 'var(--color-action)' },
  CANCELLED:  { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)' },
  ARRIVED:  { bg: 'var(--color-wash)', color: 'var(--color-action)' },
  NO_SHOW:  { bg: 'var(--color-canvas)', color: 'var(--color-muted)' },
  UNDER_REVIEW:  { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)' },
 'UNDER REVIEW':  { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)' },
 'FOLLOW-UP':  { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)' },
};

const PRIORITY_CLASSES: Record<string, string> = {
  Low: 'bg-wash text-action',
  Medium: 'bg-accent-wash text-accent',
  High: 'bg-accent-wash text-accent',
};

const NOTE_STATUS_CLASSES: Record<string, string> = {
  New: 'bg-canvas text-muted',
  Viewed: 'bg-canvas text-ink',
};

// ── Skeletons ─────────────────────────────────────────────────────────────────

function StatSkeleton() {
  return (
  <div className="rounded-tile border border-rule p-5 bg-tile shadow-sm flex items-center justify-between animate-pulse">
  <div className="space-y-2">
  <div className="h-3 w-24 bg-rule rounded" />
  <div className="h-6 w-14 bg-rule rounded" />
  </div>
  <div className="w-12 h-12 rounded-control bg-rule" />
  </div>
  );
}

function RowSkeleton() {
  return (
  <tr className="animate-pulse">
  <td className="py-4 px-2"><div className="h-3 w-28 bg-rule rounded" /></td>
  <td className="py-4 px-2"><div className="h-3 w-20 bg-rule rounded" /></td>
  <td className="py-4 px-4 text-center"><div className="h-5 w-24 bg-rule rounded-full mx-auto" /></td>
  </tr>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function HospitalDoctorDashboardPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const { userName: doctorName } = useHospitalDoctorUser();

  // KPI cards + weekly revenue chart — shared with admin/dashboard, see
  // src/lib/hospital.ts useHospitalDashboardStats and
  // src/docs/HOSPITAL_ADMIN_DASHBOARD_STAFF_APPOINTMENTS_INTEGRATION.md (Gap D-1).
  // These are hospital-wide numbers (same as what admin/dashboard shows), not
  // this doctor's personal caseload — that's what the ticket asked for, see
  // the gap doc for the product tradeoff this implies.
  const { stats, weeklyRevenue, loading: loadingStats, error: statsError } = useHospitalDashboardStats(hospitalId);

  const [appointments,  setAppointments]  = useState<BackendAppointment[]>([]);
  const [notifications,  setNotifications]  = useState<BackendNotification[]>([]);
  const [loadingAppts,  setLoadingAppts]  = useState(true);
  const [loadingNotes,  setLoadingNotes]  = useState(true);

  const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return t('hospital.goodMorning');
  if (h < 17) return t('hospital.goodAfternoon');
  return t('hospital.goodEvening');
  };

  // ── Fetch: GET /appointments ──────────────────────────────────────────────
  // Auto-scoped to this doctor. Used only for the recent appointments table,
  // this is the doctor's own caseload, unlike the hospital-wide KPI cards above.

  const fetchAppointments = useCallback(async () => {
  setLoadingAppts(true);
  try {
  const res = await api.get<BackendAppointment[] | { data: BackendAppointment[] }>('/appointments');
  const raw = Array.isArray(res.data) ? res.data : (res.data as any)?.data ?? [];
  const sorted = [...raw].sort((a, b) => {
  const da = (b as any).scheduledAt || b.date;
  const db = (a as any).scheduledAt || a.date;
  return new Date(da).getTime() - new Date(db).getTime();
  });
  setAppointments(sorted.slice(0, 5));
  } catch {
  setAppointments([]);
  } finally {
  setLoadingAppts(false);
  }
  }, []);

  // ── Fetch: GET /notifications ─────────────────────────────────────────────

  const fetchNotifications = useCallback(async () => {
  setLoadingNotes(true);
  try {
  const res = await api.get<BackendNotification[] | { data: BackendNotification[] }>(
 '/notifications?userType=doctor'
  );
  const raw = Array.isArray(res.data) ? res.data : (res.data as any)?.data ?? [];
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

  const handleRetry = () => {
  fetchAppointments();
  fetchNotifications();
  };

  // ── Derived display values ─────────────────────────────────────────────────

  // Seed data names doctors "Doctor0 0"; strip the numeric suffix so the greeting
  // does not address a person by a database artefact.
  const displayName = (doctorName || '').replace(/[\d\s]+$/, '').trim() || 'Doctor';

  const overviewCards = [
  { title: stats?.totalAppointments.thisMonth ?? 0, label: t('hospital.totalAppointments', 'Total Appointments'), icon: CalendarIcon,  borderColor: 'var(--color-rule)', iconColor: 'var(--color-action)', iconBg: 'var(--color-wash)' },
  { title: stats?.totalPatients  ?? 0, label: t('hospital.totalPatients'),  icon: UsersIcon,  borderColor: 'var(--color-rule)', iconColor: 'var(--color-action)', iconBg: 'var(--color-wash)' },
  { title: stats?.totalDoctors  ?? 0, label: t('hospital.totalDoctors', 'Total Doctors'),  icon: UserPlusIcon,  borderColor: 'var(--color-rule)', iconColor: 'var(--color-accent)', iconBg: 'var(--color-accent-wash)' },
  { title: stats ? `${stats.totalRevenue.toLocaleString()} RWF` : 0, label: t('hospital.totalRevenue', 'Total Revenue'), icon: BanknotesIcon, borderColor: 'var(--color-rule)', iconColor: 'var(--color-accent)', iconBg: 'var(--color-accent-wash)' },
  ];

  // Weekly chart from GET /hospitals/:id/dashboard/weekly-revenue
  const maxWeekly  = Math.max(...weeklyRevenue.map((w) => w.revenue), 1);
  const weeklyCoords  = weeklyRevenue.map((item, index) => ({
  x: 20 + index * (560 / Math.max(weeklyRevenue.length - 1, 1)),
  y: 140 - (item.revenue / maxWeekly) * 100,
  }));
  const weeklyPath  = weeklyCoords.map((p) => `${p.x},${p.y}`).join(' ');

  // Donut from GET /hospitals/:id/dashboard/stats appointmentsByStatus
  // (hospital-wide status breakdown — same source admin/dashboard could use)
  const statusCounts  = stats?.appointmentsByStatus ?? { PENDING: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0 };
  const categories  = [
  { label: t('hospital.completed', 'Completed'), value: statusCounts.COMPLETED ?? 0, color: 'var(--color-action)' },
  { label: t('hospital.active', 'Active'),  value: (statusCounts.PENDING ?? 0) + (statusCounts.CONFIRMED ?? 0), color: 'var(--color-action)' },
  { label: t('hospital.cancelled', 'Cancelled'), value: statusCounts.CANCELLED ?? 0, color: 'var(--color-accent)' },
  ].filter((c) => c.value > 0);
  const catTotal  = categories.reduce((s, c) => s + c.value, 0) || 0;
  let  startPct  = 0;
  const donutBg  = catTotal > 0
  ? `conic-gradient(${categories.map((c) => { const end = startPct + (c.value / catTotal) * 100; const seg = `${c.color} ${startPct}% ${end}%`; startPct = end; return seg; }).join(', ')})`
  : 'var(--color-rule)';

  // Notifications display
  const displayNotes  = notifications.slice(0, 8).map((n) => ({
  id:  n.id,
  time:  new Date(n.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
  notification: n.title,
  priority:  (['READY_FOR_DOCTOR', 'APPOINTMENT_BOOKED'].includes(n.type) ? 'High' : n.type === 'PATIENT_ARRIVED' ? 'Medium' : 'Low') as 'High' | 'Medium' | 'Low',
  status:  n.isRead ? 'Viewed' : 'New',
  }));

  // ── Render ────────────────────────────────────────────────────────────────

  return (
  <div className="space-y-6">

  {/* Error banner */}
  {statsError && (
  <div className="rounded-control bg-accent-wash border border-accent/30 px-5 py-4 text-sm text-accent flex items-center gap-3">
  <span className="font-semibold">{t('hospital.failedLoadDashboard', 'Failed to load dashboard')}:</span> Could not load stats.
  <button onClick={handleRetry} className="ml-auto underline text-accent hover:text-accent text-xs font-semibold">
  {t('common.retry', 'Retry')}
  </button>
  </div>
  )}

  {/* Hero */}
  <div className="rounded-tile relative overflow-hidden w-full" style={{ background: 'var(--color-wash)', padding: '28px 48px' }}>
  <div className="relative z-10">
  <h1 className="font-display text-3xl leading-tight tracking-[-0.02em] text-ink sm:text-4xl">
  {getGreeting()}, {loadingStats ? 'Doctor.' : `${displayName}.`}
  </h1>
  <p className="text-lg" style={{ color: 'var(--color-action)' }}>{t('hospital.welcomeMessage')}</p>
  <Link
  href="/hospital/doctor/appointments"
  className="mt-6 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90"
  style={{ background: 'var(--color-action)', width: '140px', height: '44px', borderRadius: '16px' }}
  >
  <CalendarIcon className="w-4 h-4" />
  {t('hospital.viewSchedule')}
  </Link>
  </div>
  </div>

  {/* Stat cards */}
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
  {loadingStats
  ? Array.from({ length: 4 }).map((_, i) => <StatSkeleton key={i} />)
  : overviewCards.map((card) => {
  const Icon = card.icon;
  return (
  <div
  key={card.label}
  className="rounded-tile border p-5 bg-tile shadow-sm flex items-center justify-between transition-all duration-300 hover:shadow-md"
  style={{ borderColor: card.borderColor }}
  >
  <div>
  <p className="text-sm font-medium text-muted">{card.label}</p>
  <h3 className="mt-2 text-2xl font-bold text-ink">{card.title}</h3>
  </div>
  <div className="rounded-control p-3" style={{ backgroundColor: card.iconBg }}>
  <Icon className="w-6 h-6" style={{ color: card.iconColor }} />
  </div>
  </div>
  );
  })}
  </div>

  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

  {/* Weekly Revenue Chart */}
  <div className="lg:col-span-6 bg-tile rounded-tile border border-rule p-6 shadow-sm flex flex-col justify-between">
  <div className="text-center mb-6">
  <h3 className="text-xs font-bold tracking-wider uppercase text-ink">
  {t('hospital.weeklyRevenue', 'Weekly Revenue')}
  </h3>
  </div>
  {loadingStats ? (
  <div className="h-64 bg-canvas rounded-control animate-pulse" />
  ) : (
  <div className="relative w-full h-64 flex flex-col justify-between">
  <div className="absolute inset-0 flex flex-col justify-between text-xs text-muted pointer-events-none pb-8 pr-2">
  {['80%', '60%', '40%', '20%', '0'].map((value, index) => (
  <div key={value} className="w-full flex items-center gap-4">
  <span className="w-8 text-right">{value}</span>
  <div className={`flex-1 border-b ${index === 4 ? 'border-rule-strong' : 'border-rule'}`} />
  </div>
  ))}
  </div>
  <div className="relative flex-1 ml-12 mr-4 mt-2">
  <svg className="w-full h-full overflow-visible" viewBox="0 0 600 160" preserveAspectRatio="none">
  <polyline fill="none" stroke="var(--color-action)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" points={weeklyPath} />
  {weeklyCoords.map((pt, i) => (
  <circle key={i} cx={pt.x} cy={pt.y} r="5" fill="var(--color-tile)" stroke="var(--color-action)" strokeWidth="2" />
  ))}
  </svg>
  </div>
  <div className="flex justify-between text-[10px] font-semibold text-muted pl-12 pr-4 pt-2">
  {weeklyRevenue.map((item) => (
  <span key={item.label} className="max-w-[70px] text-left">{item.label}</span>
  ))}
  </div>
  </div>
  )}
  </div>

  {/* Recent Appointments Table (doctor-scoped) */}
  <div className="lg:col-span-6 bg-tile rounded-tile border border-rule p-6 shadow-sm overflow-hidden flex flex-col justify-between">
  <div className="overflow-x-auto">
  <table className="w-full text-left border-collapse">
  <thead>
  <tr className="border-b border-rule text-xs font-bold text-ink uppercase tracking-wider">
  <th className="pb-4 pt-2 px-2">{t('hospital.patientName')}</th>
  <th className="pb-4 pt-2 px-2">{t('hospital.condition')}</th>
  <th className="pb-4 pt-2 px-4 text-center">{t('hospital.status')}</th>
  </tr>
  </thead>
  <tbody className="divide-y divide-rule text-sm font-medium text-ink">
  {loadingAppts
  ? Array.from({ length: 5 }).map((_, i) => <RowSkeleton key={i} />)
  : appointments.length === 0
  ? <tr><td colSpan={3} className="py-8 text-center text-muted text-sm">{t('hospital.noAppointmentsFound', 'No appointments found.')}</td></tr>
  : appointments.map((row, idx) => {
  const patientName  = `${row.patient?.firstName ?? ''} ${row.patient?.lastName ?? ''}`.trim();
  const condition  = row.reason ?? row.type ?? 'N/A';
  const activeStatus = row.status ?? 'PENDING';
  const styleMeta  = STATUS_MAP[activeStatus] ?? { bg: 'var(--color-canvas)', color: 'var(--color-ink)' };
  return (
  <tr key={row.id ?? idx} className="hover:bg-canvas/60 transition-colors">
  <td className="py-4 px-2 font-semibold text-muted text-xs tracking-wide uppercase">{patientName || '—'}</td>
  <td className="py-4 px-2 text-muted text-xs tracking-wide">{condition}</td>
  <td className="py-4 px-2 text-center whitespace-nowrap">
  <span
  className="inline-block px-4 py-1 rounded-full text-[10px] font-black tracking-widest uppercase w-32 text-center"
  style={{ backgroundColor: styleMeta.bg, color: styleMeta.color }}
  >
  {activeStatus}
  </span>
  </td>
  </tr>
  );
  })}
  </tbody>
  </table>
  </div>
  </div>

  </div>

  {/* Patient Categories + Notifications */}
  <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">

  {/* Donut */}
  <div className="xl:col-span-4 bg-tile rounded-tile border border-rule p-6 shadow-sm">
  <div className="text-xs font-bold tracking-wider uppercase text-ink mb-4">
  {t('hospital.patientCategories')}
  </div>
  {loadingStats ? (
  <div className="flex justify-center"><div className="w-64 h-64 rounded-full bg-canvas animate-pulse" /></div>
  ) : (
  <>
  <div className="flex justify-center">
  <div className="relative w-64 h-64 rounded-full" style={{ background: donutBg }}>
  <div className="absolute inset-0 m-10 rounded-full bg-tile flex flex-col items-center justify-center">
  <span className="text-sm font-semibold text-muted">{t('hospital.totalPatients')}</span>
  <span className="text-3xl font-bold text-ink">{catTotal}</span>
  </div>
  </div>
  </div>
  <div className="mt-6 grid grid-cols-2 gap-3">
  {categories.map((c) => (
  <div key={c.label} className="rounded-tile bg-canvas p-3 flex items-center gap-3">
  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: c.color }} />
  <div>
  <div className="text-[10px] font-semibold uppercase tracking-wide text-muted">{c.label}</div>
  <div className="text-sm font-bold text-ink">{c.value}</div>
  </div>
  </div>
  ))}
  </div>
  </>
  )}
  </div>

  {/* Notifications */}
  <div className="xl:col-span-8 bg-tile rounded-tile border border-rule p-6 shadow-sm">
  <div className="flex items-center justify-between mb-6">
  <div>
  <h2 className="text-xl font-bold text-ink">{t('hospital.notification')}</h2>
  <p className="text-xs text-muted mt-0.5">{t('hospital.notificationsSubtitle', 'Latest hospital alerts and priorities')}</p>
  </div>
  </div>
  {loadingNotes ? (
  <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-10 bg-canvas rounded-lg animate-pulse" />)}</div>
  ) : (
  <div className="overflow-x-auto">
  <table className="w-full text-left border-collapse">
  <thead>
  <tr className="border-b border-rule text-xs font-semibold text-muted uppercase tracking-wider bg-canvas/50">
  <th className="py-3 px-4">{t('hospital.time')}</th>
  <th className="py-3 px-4">{t('hospital.notification')}</th>
  <th className="py-3 px-4">{t('hospital.priority')}</th>
  <th className="py-3 px-4">{t('hospital.status')}</th>
  </tr>
  </thead>
  <tbody className="divide-y divide-rule text-sm">
  {displayNotes.length === 0
  ? <tr><td colSpan={4} className="py-8 text-center text-muted text-sm">{t('hospital.noNotificationsYet', 'No notifications yet.')}</td></tr>
  : displayNotes.map((note) => (
  <tr key={note.id} className="hover:bg-canvas/80 transition-colors">
  <td className="py-4 px-4 font-semibold text-ink">{note.time}</td>
  <td className="py-4 px-4 text-muted">{note.notification}</td>
  <td className="py-4 px-4">
  <span className={`inline-flex px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-widest ${PRIORITY_CLASSES[note.priority]}`}>
  {note.priority}
  </span>
  </td>
  <td className="py-4 px-4">
  <span className={`inline-flex px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-widest ${NOTE_STATUS_CLASSES[note.status]}`}>
  {note.status}
  </span>
  </td>
  </tr>
  ))}
  </tbody>
  </table>
  </div>
  )}
  </div>

  </div>
  </div>
  );
}
