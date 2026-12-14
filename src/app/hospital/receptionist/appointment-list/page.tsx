//src/app/hospital/receptionist/appointment-list/page.tsx

'use client';

import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import { CalendarIcon, CheckCircleIcon, ClockIcon, PlusIcon, MagnifyingGlassIcon, XCircleIcon } from '@heroicons/react/24/outline';

import { useAuth } from '@/context/AuthContext';
import { api, unwrapData } from '@/lib/api';
import { normalizeAppointment } from './normalizeAppointment';

const BLUE = '#1E3A8A';
const lightBlue = 'var(--color-action)';

export default function HospitalReceptionistAppointmentListPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const hospitalId = (user as any)?.hospitalId || '';

  const [queue, setQueue] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ totalBookings: 8, confirmedToday: 4, checkedIn: 3, cancelled: 1 });
  const [loading, setLoading] = useState(true);
  const [errorProp, setErrorProp] = useState('');

  useEffect(() => {
  if (!hospitalId) {
  setLoading(false);
  setErrorProp('No hospital session found. Please log in.');
  return;
  }
  api.get(`/hospitals/${hospitalId}/receptionist/appointments`)
  .then((res) => {
  setQueue((unwrapData(res.data) || []).map(normalizeAppointment));
  // Assume the API might send some stats in metadata or just fallback
  })
  .catch(() => setErrorProp('Failed to fetch appointments.'))
  .finally(() => setLoading(false));
  }, [hospitalId]);

  // Overview Cards STATS
  const overviewCards = [
  {
  title: 8,
  label: t('hospital.totalBookings', 'Total Bookings'),
  icon: CalendarIcon,
  borderColor: '#3B82F6',
  iconColor: 'var(--color-action)',
  iconBg: '#EBF8FF',
  },
  { title: '4', label: t('hospital.confirmedToday', 'Confirmed Today'), icon: CheckCircleIcon, borderColor: 'var(--color-action)', iconColor: 'var(--color-action)', iconBg: '#D1FAE5' },
  { title: '3', label: t('hospital.checkedIn', 'Checked In'), icon: ClockIcon, borderColor: 'var(--color-accent)', iconColor: 'var(--color-accent)', iconBg: '#FEF3C7' },
  { title: 1, label: t('hospital.cancelled', 'Cancelled'), icon: XCircleIcon, borderColor: 'var(--color-accent)', iconColor: 'var(--color-accent)', iconBg: '#FEE2E2' },
  ];

  const [searchTerm, setSearchTerm] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [doctor, setDoctor] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');

  const [selectedPatient, setSelectedPatient] = useState<any | null>(null);

  const departments = ['ALL', ...new Set(queue.map((p) => p.department)),];
  const doctors = ['ALL', ...new Set(queue.map((p) => p.doctor)),];
  const statuses = ['ALL', ...new Set(queue.map((p) => p.status)),];

  const filteredQueue = queue.filter((patient) => {
  const matchesSearch =
  patient.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
  patient.id.toLowerCase().includes(searchTerm.toLowerCase());

  const matchesDepartment = department === 'ALL' || patient.department === department;
  const matchesDoctor = doctor === 'ALL' || patient.doctor === doctor;
  const matchesStatus = status === 'ALL' || patient.status === status;
  const matchesDate = !dateFilter || patient.date === dateFilter;

  return (
  matchesSearch &&
  matchesDepartment &&
  matchesDoctor &&
  matchesStatus &&
  matchesDate
  );
  });

  // Status label translator (data-driven badge values)
  const STATUS_LABEL: Record<string, string> = {
 'SCHEDULED': 'hospital.scheduled',
 'CHECKED IN': 'hospital.checkedIn',
 'CANCELLED': 'hospital.cancelled',
 'WAITING': 'hospital.statusWaiting',
  };
  const statusLabel = (s: string) => (STATUS_LABEL[s] ? t(STATUS_LABEL[s]) : s);

  // Helper color picker
  const getStatusStyle = (status: string) => {
  switch (status) {
  case 'SCHEDULED':
  return 'inline-flex items-center px-3 py-1 text-xs font-semibold rounded-full bg-wash text-action';
  case 'CHECKED IN':
  return 'inline-flex items-center px-3 py-1 text-xs font-semibold rounded-full bg-wash text-action';
  case 'CANCELLED':
  return 'inline-flex items-center px-3 py-1 text-xs font-semibold rounded-full bg-canvas text-muted';
  case 'WAITING':
  return 'inline-flex items-center px-3 py-1 text-xs font-semibold rounded-full bg-canvas text-muted';
  default:
  return 'inline-flex items-center px-3 py-1 text-xs font-semibold rounded-full bg-canvas text-muted';
  }
  };

  return (
  <div className="space-y-6">
  {/* Hero Header */}
  <div className="rounded-tile p-8" style={{ background: 'var(--color-wash)' }}>
  <h1 className="text-3xl font-extrabold" style={{ color: BLUE }}>{t('hospital.appointmentsTitle', 'Scheduled Appointment Bookings')}</h1>
  <p className="mt-1 text-sm" style={{ color: lightBlue }}>{t('hospital.appointmentsSubtitle', 'Review, search, filters, reschedule or check-in upcoming patient visits.')}</p>
  </div>

  {errorProp && (
  <div className="bg-accent-wash text-accent p-4 rounded-control text-sm border border-accent/30">
  {errorProp}
  </div>
  )}
  {loading && (
  <div className="p-8 text-center text-muted animate-pulse">Loading appointments...</div>
  )}

  {/* Metric Cards Grid */}
  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
  {overviewCards.map((card) => {
  const Icon = card.icon;
  return (
  <div key={card.label} className="rounded-control bg-tile p-5 shadow-sm" style={{ borderLeft: `4px solid ${card.borderColor}` }}>
  <div className="flex items-center justify-between">
  <div className="flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: card.iconBg }}>
  <Icon className="h-6 w-6" style={{ color: card.iconColor }} />
  </div>
  <div>
  <h2 className="font-display text-[24px] tracking-[-0.02em] text-ink">{card.title}</h2>
  <p className="mt-1 text-sm text-muted">{card.label}</p>
  </div>
  </div>
  </div>
  );
  })}
  </div>

  {/* Filter Bar */}
  <div className="bg-tile rounded-tile border border-rule p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">  <div className="relative w-64">
  <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
  <input
  type="text"
  value={searchTerm}
  onChange={(e) => setSearchTerm(e.target.value)}
  placeholder={t('hospital.searchPatient', 'Search Patient...')}
  className="w-full rounded-control border border-rule-strong py-2 pl-9 pr-3 text-xs focus:border-action/30 focus:ring-1 focus:ring-action/30 outline-none"
  />
  </div>
  <select
  value={department}
  onChange={(e) => setDepartment(e.target.value)}
  className="rounded-control border border-rule-strong px-4 py-2.5 text-sm">
  {departments.map((dept) => (<option key={dept} value={dept}> {dept === 'ALL' ? t('hospital.allDepartments') : dept}</option>))}
  </select>

  <select
  value={doctor}
  onChange={(e) => setDoctor(e.target.value)}
  className="rounded-control border border-rule-strong px-4 py-2.5 text-sm">
  {doctors.map((doc) => (<option key={doc} value={doc}>{doc === 'ALL' ? t('hospital.allDoctors') : doc}</option>))}
  </select>

  <select
  value={status}
  onChange={(e) => setStatus(e.target.value)}
  className="rounded-control border border-rule-strong px-4 py-2.5 text-sm" >
  {statuses.map((s) => (<option key={s} value={s}>{s === 'ALL' ? t('hospital.allStatuses') : statusLabel(s)} </option>))}
  </select>

  <input
  type="date"
  value={dateFilter}
  onChange={(e) => setDateFilter(e.target.value)}
  className="rounded-control border border-rule-strong px-4 py-2.5 text-sm" />

  <div className="flex items-center gap-2 ">
  <button
  onClick={() => {
  setSearchTerm('');
  setDepartment('ALL');
  setDoctor('ALL');
  setStatus('ALL');
  setDateFilter('');
  setSelectedPatient(null);
  }}
  className="rounded-control border border-rule-strong bg-tile px-4 py-2.5 text-sm font-medium text-muted hover:bg-canvas"
  >
  {t('hospital.resetFilter')}
  </button>
  </div>
  </div>

  {/* Table*/}
  <div className="flex-1 w-full overflow-hidden bg-tile rounded-tile border border-rule shadow-sm">
  <div className="overflow-x-auto">
  <table className="w-full text-left border-collapse">
  <thead>
  <tr className="border-b border-rule bg-canvas/50 text-xs font-semibold uppercase tracking-wider text-muted">
  <th className="py-4 px-6">{t('hospital.thApptId')}</th>
  <th className="py-4 px-6">{t('hospital.thPatientName')}</th>
  <th className="py-4 px-6">{t('hospital.thAssignedDoctor')}</th>
  <th className="py-4 px-6">{t('hospital.thDepartment')}</th>
  <th className="py-4 px-6">{t('hospital.thAppointmentTime')}</th>
  <th className="py-4 px-6">{t('hospital.status')}</th>
  <th className="py-4 px-6 text-right">{t('hospital.actions')}</th>
  </tr>
  </thead>
  <tbody className="divide-y divide-rule text-sm text-ink">
  {filteredQueue.length === 0 && (
  <tr><td colSpan={7} className="py-8 text-center text-muted">No appointments found.</td></tr>
  )}
  {filteredQueue.map((patient) => (
  <tr
  key={patient.id}
  onClick={() => setSelectedPatient(patient)}
  className={`hover:bg-canvas/80 transition-colors cursor-pointer ${selectedPatient?.id === patient.id ? 'bg-wash/40' : ''}`}
  >
  <td className="py-4 px-6 font-bold text-ink w-28">{patient.id}</td>
  <td className="py-4 px-6 font-medium text-ink">{patient.name}</td>
  <td className="py-4 px-6 text-muted whitespace-pre-line">{patient.doctor}</td>
  <td className="py-4 px-6 text-muted">{patient.department}</td>
  <td className="py-4 px-6 font-semibold text-ink">{patient.appointmentTime}</td>
  <td className="py-4 px-6">
  <span className={getStatusStyle(patient.status)}>
  {statusLabel(patient.status)}
  </span>
  </td>
  <td className="py-4 px-6 text-right">
  <div className="inline-flex items-center gap-2">
  {patient.status === 'SCHEDULED' && (
  <button
  onClick={(e) => { e.stopPropagation(); }}
  className="inline-flex items-center px-3 py-1.5 rounded-control text-sm font-medium bg-wash text-white hover:bg-wash"
  >
  {t('hospital.checkIn')}
  </button>
  )}
  <button
  onClick={(e) => { e.stopPropagation(); setSelectedPatient(patient); }}
  className="inline-flex items-center px-3 py-1.5 rounded-control text-sm font-medium border border-rule bg-tile text-ink hover:bg-canvas"
  >
  {t('hospital.details')}
  </button>

  {patient.status !== 'CANCELLED' && (
  <button
  onClick={(e) => { e.stopPropagation(); }}
  className="inline-flex items-center px-3 py-1.5 rounded-control text-sm font-medium border border-rule bg-tile text-ink hover:bg-canvas"
  >
  {t('hospital.reschedule')}
  </button>
  )}

  {patient.status !== 'CANCELLED' && (
  <button
  onClick={(e) => { e.stopPropagation(); }}
  className="inline-flex items-center px-3 py-1.5 rounded-control text-sm font-medium bg-accent-wash text-white hover:bg-accent-wash"
  >
  {t('common.cancel')}
  </button>
  )}
  </div>
  </td>
  </tr>
  ))}
  </tbody>
  </table>
  </div>
  </div>
  </div>
  );
}