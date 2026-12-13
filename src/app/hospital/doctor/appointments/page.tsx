// src/app/hospital/doctor/appointments/page.tsx

'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import PageHeader from '@/components/shell/PageHeader';
import { api, unwrapData } from '@/lib/api';
import {
  CalendarIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EllipsisVerticalIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';

interface BackendAppointment {
  id: string;
  date: string;
  scheduledAt?: string;
  status: string;
  type?: string;
  reason?: string;
  diagnosisSummary?: string;
  patientId: string;
  hospitalId: string;
  patient: { firstName: string; lastName: string; phone?: string };
  hospital: { id: string; name: string };
}

const PAGE_SIZE = 8;

const statusMap: Record<string, { bg: string; color: string; dot: string }> = {
  PENDING:  { bg: 'var(--color-wash)', color: 'var(--color-action)', dot: '#3B82F6' },
  SCHEDULED:  { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)', dot: 'var(--color-accent)' },
  CONFIRMED:  { bg: 'var(--color-wash)', color: 'var(--color-action)', dot: '#3B82F6' },
  ARRIVED:  { bg: 'var(--color-wash)', color: 'var(--color-action)', dot: '#22C55E' },
  IN_TRIAGE:  { bg: 'var(--color-accent-wash)', color: '#C2410C', dot: '#FB923C' },
  READY_FOR_DOCTOR: { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)', dot: '#F97316' },
  COMPLETED:  { bg: 'var(--color-wash)', color: 'var(--color-action)', dot: 'var(--color-action)' },
  CANCELLED:  { bg: 'var(--color-accent-wash)', color: 'var(--color-accent)', dot: 'var(--color-accent)' },
  NO_SHOW:  { bg: 'var(--color-canvas)', color: 'var(--color-muted)', dot: 'var(--color-muted)' },
};

function patientName(a: BackendAppointment) {
  return `${a.patient?.firstName ?? ''} ${a.patient?.lastName ?? ''}`.trim() || '—';
}

function getAptDate(a: BackendAppointment): string {
  return a.scheduledAt || a.date;
}

function isToday(dateStr: string) {
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return false;
  const now = new Date();
  return d.getFullYear() === now.getFullYear() &&
  d.getMonth() === now.getMonth() &&
  d.getDate() === now.getDate();
}

export default function HospitalDoctorAppointmentsPage() {
  const { t } = useTranslation();
  const [appointments, setAppointments] = useState<BackendAppointment[]>([]);
  const [loading, setLoading]  = useState(true);
  const [error, setError]  = useState<string | null>(null);
  const [searchTerm, setSearchTerm]  = useState('');
  const [activeTab, setActiveTab]  = useState<string>('ALL');
  const [page, setPage]  = useState(1);

  const fetchAppointments = useCallback(async () => {
  setLoading(true);
  setError(null);
  try {
  const res = await api.get('/appointments');
  const raw = unwrapData<BackendAppointment>(res.data);
  setAppointments(raw.sort((a, b) => new Date(getAptDate(b)).getTime() - new Date(getAptDate(a)).getTime()));
  } catch (err: any) {
  setError(err?.response?.data?.message ?? err?.message ?? 'Failed to load appointments.');
  } finally {
  setLoading(false);
  }
  }, []);

  useEffect(() => { fetchAppointments(); }, [fetchAppointments]);

  const todayCount = appointments.filter(a => isToday(getAptDate(a))).length;
  // CONFIRMED doesn't exist on the real enum. SCHEDULED is the closest ? see Gap A-1.
  const upcomingCount  = appointments.filter(a => a.status === 'SCHEDULED').length;
  const completedCount = appointments.filter(a => a.status === 'COMPLETED').length;
  const cancelledCount = appointments.filter(a => a.status === 'CANCELLED').length;

  const statCards = [
  { label: t('hospital.today', 'Today'), value: todayCount, icon: CalendarIcon, iconColor: '#7C3AED', bgColor: '#F3E8FF' },
  { label: t('hospital.upcoming', 'Upcoming'), value: upcomingCount, icon: ClockIcon, iconColor: 'var(--color-action)', bgColor: '#E0F2FE' },
  { label: t('hospital.completed', 'Completed'), value: completedCount, icon: CheckCircleIcon, iconColor: 'var(--color-action)', bgColor: '#DCFCE7' },
  { label: t('hospital.cancelled', 'Cancelled'), value: cancelledCount, icon: XCircleIcon, iconColor: 'var(--color-accent)', bgColor: '#FEE2E2' },
  ];

  const filterTabs = [
  { id: 'ALL', label: t('hospital.allTabs', 'All') },
  { id: 'SCHEDULED', label: t('hospital.scheduled', 'Scheduled') },
  { id: 'ARRIVED', label: t('hospital.arrived', 'Arrived') },
  { id: 'IN_TRIAGE', label: t('hospital.inTriage', 'In Triage') },
  { id: 'READY_FOR_DOCTOR', label: t('hospital.readyForDoctor', 'Ready for Doctor') },
  { id: 'COMPLETED', label: t('hospital.completed', 'Completed') },
  { id: 'CANCELLED', label: t('hospital.cancelled', 'Cancelled') },
  { id: 'NO_SHOW', label: t('hospital.noShow', 'No Show') },
  ];

  const filtered = appointments.filter(apt => {
  const matchesTab  = activeTab === 'ALL' || apt.status === activeTab;
  const name  = patientName(apt).toLowerCase();
  const matchesSearch = name.includes(searchTerm.toLowerCase()) ||
  (apt.reason ?? '').toLowerCase().includes(searchTerm.toLowerCase());
  return matchesTab && matchesSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage  = Math.min(page, totalPages);
  const pageItems  = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const formatTime = (d: string) => {
  if (!d) return '—';
  const parsed = new Date(d);
  return isNaN(parsed.getTime()) ? '—' : parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
  <div className="space-y-6">
  {/* Hero */}
  <PageHeader
  eyebrow="Doctor · schedule"
  title={t('hospital.doctorAppointmentsTitle', 'Appointments')}
  lede={t('hospital.doctorAppointmentsSubtitle', 'Manage and track patient appointments')}
  facts={[
  { label: 'All', value: String(appointments.length) },
  { label: 'Upcoming', value: String(appointments.filter(a => a.status === 'SCHEDULED').length) },
  { label: 'Completed', value: String(appointments.filter(a => a.status === 'COMPLETED').length) },
  { label: 'Cancelled', value: String(appointments.filter(a => a.status === 'CANCELLED').length) },
  ]}
  />

  {/* Error banner */}
  {error && (
  <div className="flex items-center justify-between bg-accent-wash border border-accent/30 rounded-tile px-5 py-4">
  <p className="text-sm text-accent">{error}</p>
  <button onClick={fetchAppointments} className="flex items-center gap-1.5 text-xs font-semibold text-accent hover:text-accent">
  <ArrowPathIcon className="w-4 h-4" /> {t('common.retry', 'Retry')}
  </button>
  </div>
  )}

  {/* Stat cards */}
  <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
  {statCards.map(stat => {
  const Icon = stat.icon;
  return (
  <div key={stat.label} className="bg-tile rounded-tile border border-rule p-5 shadow-sm">
  <div className="flex items-start justify-between">
  <div>
  <h3 className="text-sm font-semibold text-ink">{stat.label}</h3>
  {loading
  ? <div className="mt-2 h-7 w-14 bg-rule rounded animate-pulse" />
  : <p className="mt-2 font-display text-[24px] tracking-[-0.02em] text-ink">{stat.value}</p>
  }
  <p className="text-xs text-muted mt-0.5">{t('hospital.appointmentsWord', 'Appointments')}</p>
  </div>
  <div className="rounded-control p-2.5 shrink-0" style={{ backgroundColor: stat.bgColor }}>
  <Icon className="w-5 h-5" style={{ color: stat.iconColor }} />
  </div>
  </div>
  </div>
  );
  })}
  </div>

  {/* Filters */}
  <div className="bg-tile rounded-tile border border-rule p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
  <div className="relative flex-1 max-w-md">
  <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
  <input
  type="text"
  placeholder={t('hospital.searchPlaceholder', 'Search by patient name or reason...')}
  value={searchTerm}
  onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
  className="w-full pl-10 pr-4 py-2 border border-rule-strong rounded-control text-sm focus:ring-2 focus:ring-action/30 focus:border-transparent outline-none"
  />
  </div>
  <div className="flex flex-wrap gap-2 items-center">
  <span className="text-xs font-bold text-muted uppercase tracking-wider hidden lg:inline">{t('hospital.statusFilter', 'Status')}:</span>
  <div className="flex flex-wrap gap-1">
  {filterTabs.map(tab => {
  const count = tab.id === 'ALL' ? appointments.length : appointments.filter(a => a.status === tab.id).length;
  return (
  <button
  key={tab.id}
  onClick={() => { setActiveTab(tab.id); setPage(1); }}
  className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 ${
  activeTab === tab.id ? 'bg-wash text-white shadow-sm' : 'bg-canvas border border-rule text-muted hover:border-rule-strong'
  }`}
  >
  {tab.label}
  <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${activeTab === tab.id ? 'bg-wash text-white' : 'bg-rule text-ink'}`}>{count}</span>
  </button>
  );
  })}
  </div>
  <button className="p-2 border border-rule rounded-control hover:bg-canvas text-muted">
  <FunnelIcon className="w-5 h-5" />
  </button>
  </div>
  </div>

  {/* Table */}
  <div className="bg-tile rounded-tile border border-rule overflow-hidden shadow-sm">
  <div className="overflow-x-auto">
  <table className="w-full text-left border-collapse">
  <thead>
  <tr className="bg-canvas border-b border-rule text-xs font-bold text-muted uppercase tracking-wider">
  <th className="px-6 py-4">{t('hospital.thPatient', 'Patient')}</th>
  <th className="px-6 py-4">{t('hospital.thTime', 'Time')}</th>
  <th className="px-6 py-4">{t('hospital.thType', 'Type')}</th>
  <th className="px-6 py-4">{t('hospital.thNotes', 'Reason')}</th>
  <th className="px-6 py-4">{t('hospital.thStatus', 'Status')}</th>
  <th className="px-6 py-4 text-right" />
  </tr>
  </thead>
  <tbody className="divide-y divide-rule text-sm">
  {loading ? (
  Array.from({ length: 5 }).map((_, i) => (
  <tr key={i} className="animate-pulse">
  <td className="px-6 py-4"><div className="h-3 w-32 bg-rule rounded" /></td>
  <td className="px-6 py-4"><div className="h-3 w-16 bg-rule rounded" /></td>
  <td className="px-6 py-4"><div className="h-5 w-20 bg-rule rounded-full" /></td>
  <td className="px-6 py-4"><div className="h-3 w-40 bg-rule rounded" /></td>
  <td className="px-6 py-4"><div className="h-5 w-24 bg-rule rounded-full" /></td>
  <td className="px-6 py-4" />
  </tr>
  ))
  ) : pageItems.length === 0 ? (
  <tr>
  <td colSpan={6} className="text-center py-12 text-muted font-medium">
  {t('hospital.noAppointmentsFound', 'No appointments found matching the selected criteria.')}
  </td>
  </tr>
  ) : (
  pageItems.map(apt => {
  const st = statusMap[apt.status] ?? { bg: 'var(--color-canvas)', color: 'var(--color-muted)', dot: 'var(--color-muted)' };
  return (
  <tr key={apt.id} className="hover:bg-canvas/70 transition-colors">
  <td className="px-6 py-4 font-semibold text-ink">{patientName(apt)}</td>
  <td className="px-6 py-4 text-muted">{formatTime(getAptDate(apt))}</td>
  <td className="px-6 py-4">
  <span className="px-2 py-1 bg-canvas text-ink rounded-md text-xs font-medium">
  {apt.type || t('hospital.general', 'General')}
  </span>
  </td>
  <td className="px-6 py-4 text-muted max-w-[220px] truncate">{apt.reason ?? '—'}</td>
  <td className="px-6 py-4">
  <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
  style={{ backgroundColor: st.bg, color: st.color }}>
  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: st.dot }} />
  {apt.status.replaceAll('_', ' ')}
  </span>
  </td>
  <td className="px-6 py-4 text-right">
  <Link
  href={`/hospital/doctor/appointments/${apt.id}`}
  className="inline-flex items-center justify-center w-8 h-8 rounded-control text-muted hover:text-muted hover:bg-canvas transition-colors"
  >
  <EllipsisVerticalIcon className="w-5 h-5" />
  </Link>
  </td>
  </tr>
  );
  })
  )}
  </tbody>
  </table>
  </div>
  <div className="flex items-center justify-between px-6 py-4 bg-canvas border-t border-rule text-xs text-muted">
  <span>
  {t('hospital.showingCount', 'Showing {{count}} of {{total}} Appointments', { count: pageItems.length, total: filtered.length })}
  </span>
  <div className="flex items-center gap-1">
  <AptNavButton onClick={() => setPage(p => Math.max(1, p - 1))} disabled={safePage === 1}>
  <ChevronLeftIcon className="w-3.5 h-3.5" />
  </AptNavButton>
  {aptPageNumbers(safePage, totalPages).map((n, i) =>
  n === '...'
  ? <span key={`e-${i}`} className="px-1 text-muted">...</span>
  : <AptPageButton key={n} label={n} active={n === safePage} onClick={() => setPage(n)} />
  )}
  <AptNavButton onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}>
  <ChevronRightIcon className="w-3.5 h-3.5" />
  </AptNavButton>
  </div>
  </div>
  </div>
  </div>
  );
}

function aptPageNumbers(current: number, total: number): (number | '...')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | '...')[] = [1];
  if (current > 3) pages.push('...');
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push('...');
  pages.push(total);
  return pages;
}

function AptPageButton({ label, active, onClick }: { label: number; active: boolean; onClick: () => void }) {
  return (
  <button onClick={onClick} className={`w-7 h-7 text-xs rounded flex items-center justify-center transition-colors ${active ? 'bg-wash text-white' : 'text-muted hover:bg-canvas'}`}>
  {label}
  </button>
  );
}

function AptNavButton({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
  <button onClick={onClick} disabled={disabled} className="w-7 h-7 flex items-center justify-center rounded transition-colors disabled:text-muted/60 disabled:cursor-default text-muted hover:bg-canvas disabled:hover:bg-transparent">
  {children}
  </button>
  );
}
