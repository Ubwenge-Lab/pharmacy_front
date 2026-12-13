// src/app/hospital/receptionist/checkingQueue/page.tsx
'use client';

import { useTranslation } from 'react-i18next';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { api, unwrapData } from '@/lib/api';

const BLUE = '#1E3A8A';
const lightBlue = 'var(--color-action)';

import { CalendarIcon, UsersIcon, ClockIcon, PlusIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';

export default function HospitalCheckingQueuePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const hospitalId = (user as any)?.hospitalId || '';

  const [queue, setQueue] = useState<any[]>([]);
  const [stats, setStats] = useState<any>({ appointmentsByStatus: { CONFIRMED: 0, PENDING: 0 } });
  const [loading, setLoading] = useState(true);
  const [errorProp, setErrorProp] = useState('');

  useEffect(() => {
  if (!hospitalId) {
  setLoading(false);
  setErrorProp('No hospital session found. Please log in.');
  return;
  }
  Promise.all([
  api.get(`/hospitals/${hospitalId}/receptionist/queue`),
  api.get(`/hospitals/${hospitalId}/receptionist/dashboard-stats`)
  ])
  .then(([qRes, sRes]) => {
  setQueue(unwrapData(qRes.data) || []);
  setStats(sRes.data?.data || sRes.data || { appointmentsByStatus: { CONFIRMED: 0, PENDING: 0 } });
  })
  .catch(() => setErrorProp('Failed to fetch check-in queue.'))
  .finally(() => setLoading(false));
  }, [hospitalId]);

  // Overview Cards STATS
  const overviewCards = [
  {
  title: stats?.appointmentsByStatus?.CONFIRMED + stats?.appointmentsByStatus?.PENDING || 0,
  label: t('hospital.patientsWaiting', 'Patients Waiting'),
  icon: UsersIcon,
  borderColor: '#3B82F6',
  iconColor: 'var(--color-action)',
  iconBg: '#EBF8FF',
  },
  { title: '28 min', label: t('hospital.averageWaitTime', 'Average Wait Time'), icon: ClockIcon, borderColor: 'var(--color-accent)', iconColor: 'var(--color-accent)', iconBg: '#FEF3C7' },
  { title: '45 min', label: t('hospital.longestWaitTime', 'Longest Wait Time'), icon: ClockIcon, borderColor: 'var(--color-accent)', iconColor: 'var(--color-accent)', iconBg: '#FEE2E2' },
  { title: 1, label: t('hospital.beingServed', 'Patients Being Served'), icon: CalendarIcon, borderColor: 'var(--color-action)', iconColor: 'var(--color-action)', iconBg: '#D1FAE5' },
  ];

  const [searchTerm, setSearchTerm] = useState('');
  const [department, setDepartment] = useState('ALL');
  const [doctor, setDoctor] = useState('ALL');
  const [status, setStatus] = useState('ALL');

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

  return (
  matchesSearch &&
  matchesDepartment &&
  matchesDoctor &&
  matchesStatus
  );
  });

  // Status label translator (data-driven badge values)
  const STATUS_LABEL: Record<string, string> = {
 'WAITING': 'hospital.statusWaiting',
 'CALLED': 'hospital.statusCalled',
 'IN CONSULTATION': 'hospital.statusInConsultation',
  };
  const statusLabel = (s: string) => (STATUS_LABEL[s] ? t(STATUS_LABEL[s]) : s);

  // Helper color picker
  const getStatusStyle = (status: string) => {
  switch (status) {
  case 'WAITING':
  return 'bg-canvas text-muted text-xs font-bold px-2.5 py-1 rounded-full';
  case 'CALLED':
  return 'bg-accent-wash text-accent text-xs font-bold px-2.5 py-1 rounded-full';
  case 'IN CONSULTATION':
  return 'bg-wash text-action text-xs font-bold px-2.5 py-1 rounded-full';
  default:
  return 'bg-canvas text-muted text-xs font-bold px-2.5 py-1 rounded-full';
  }
  };

  return (
  <div className="space-y-6">
  {/* Hero Header */}
  <div className="rounded-tile p-8" style={{ background: 'var(--color-wash)' }}>
  <h1 className="text-3xl font-extrabold" style={{ color: BLUE }}>{t('hospital.checkInTitle', 'Check-In & Queue Management')}</h1>
  <p className="mt-1 text-sm" style={{ color: lightBlue }}>{t('hospital.checkInSubtitle', 'Optimize patient flow, check-in schedules, and allocate active consulting doctors in real-time.')}</p>
  </div>

  {errorProp && (
  <div className="bg-accent-wash text-accent p-4 rounded-control text-sm border border-accent/30">
  {errorProp}
  </div>
  )}
  {loading && (
  <div className="p-8 text-center text-muted animate-pulse">Loading queue...</div>
  )}

  {/* Metric Cards Grid */}
  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
  {overviewCards.map((card) => {
  const Icon = card.icon;
  return (
  <div key={card.label} className="rounded-control bg-tile p-5 shadow-sm" style={{ borderLeft: `4px solid ${card.borderColor}` }}>
  <div className="flex items-center justify-between">
  <div>
  <h2 className="font-display text-[24px] tracking-[-0.02em] text-ink">{card.title}</h2>
  <p className="mt-1 text-sm text-muted">{card.label}</p>
  </div>
  <div className="flex h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: card.iconBg }}>
  <Icon className="h-6 w-6" style={{ color: card.iconColor }} />
  </div>
  </div>
  </div>
  );
  })}
  </div>

  {/* Filter Bar */}
  <div className="flex flex-col lg:flex-row lg:items-center gap-3">
  <div className="relative flex-1">
  <MagnifyingGlassIcon className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
  <input
  type="text"
  value={searchTerm}
  onChange={(e) => setSearchTerm(e.target.value)}
  placeholder={t('hospital.searchPatient', 'Search Patient...')}
  className="w-full rounded-control border border-rule-strong py-2.5 pl-10 pr-4 text-sm focus:border-action/30 focus:ring-2 focus:ring-action/30 outline-none"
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
  <div className="flex items-center gap-2 lg:ml-auto">
  <button
  onClick={() => {
  setSearchTerm('');
  setDepartment('ALL');
  setDoctor('ALL');
  setStatus('ALL');
  setSelectedPatient(null);
  }}
  className="rounded-control border border-rule-strong bg-tile px-4 py-2.5 text-sm font-medium text-muted hover:bg-canvas"
  >
  {t('hospital.reset')}
  </button>
  <button className="inline-flex items-center gap-2 rounded-control bg-wash px-4 py-2.5 text-sm font-semibold text-white hover:bg-wash">
  <PlusIcon className="h-4 w-4" />
  {t('hospital.checkInPatient', 'Check-In Patient')}
  </button>
  </div>
  </div>

  {/* split section*/}
  <div className="flex flex-col lg:flex-row gap-6 items-start">

  {/* Left Section: Queue Table */}
  <div className="flex-1 w-full overflow-hidden bg-tile rounded-tile border border-rule shadow-sm">
  <div className="overflow-x-auto">
  <table className="w-full text-left border-collapse">
  <thead>
  <tr className="border-b border-rule bg-canvas/50 text-xs font-semibold uppercase tracking-wider text-muted">
  <th className="py-4 px-6">{t('hospital.thNo')}</th>
  <th className="py-4 px-6">{t('hospital.thPatientName')}</th>
  <th className="py-4 px-6">{t('hospital.thAssignedDoctor')}</th>
  <th className="py-4 px-6">{t('hospital.department')}</th>
  <th className="py-4 px-6">{t('hospital.thWaitDuration')}</th>
  <th className="py-4 px-6">{t('hospital.status')}</th>
  </tr>
  </thead>
  <tbody className="divide-y divide-rule text-sm text-ink">
  {filteredQueue.length === 0 && (
  <tr><td colSpan={6} className="py-8 text-center text-muted">No queue data found.</td></tr>
  )}
  {filteredQueue.map((patient) => (
  <tr
  key={patient.id}
  onClick={() => setSelectedPatient(patient)}
  className={`hover:bg-canvas/80 transition-colors cursor-pointer ${selectedPatient?.id === patient.id ? 'bg-wash/40' : ''}`}
  >
  <td className="py-4 px-6 font-bold text-ink">{patient.id}</td>
  <td className="py-4 px-6 font-bold text-ink">{patient.name}</td>
  <td className="py-4 px-6 text-muted whitespace-pre-line">{patient.doctor}</td>
  <td className="py-4 px-6 text-muted">{patient.department}</td>
  <td className="py-4 px-6 text-muted">{patient.waitTime}</td>
  <td className="py-4 px-6">
  <span className={getStatusStyle(patient.status)}>
  {statusLabel(patient.status)}
  </span>
  </td>
  </tr>
  ))}
  </tbody>
  </table>
  </div>
  </div>

  {/* Right Section */}
  <div className="w-full lg:w-[380px] min-h-[350px] flex flex-col justify-center items-center bg-tile rounded-tile border border-rule/80 p-6 text-center shadow-sm sticky top-6">
  {!selectedPatient ? (
  <div className="max-w-xs">
  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-rule text-muted mb-4 text-xl font-light">
  i
  </div>
  <h3 className="text-base font-bold text-ink mb-1">{t('hospital.noPatientSelected')}</h3>
  <p className="text-xs text-muted leading-relaxed">
  {t('hospital.noPatientSelectedHint')}
  </p>
  </div>
  ) : (
  <div className="w-full text-left h-full flex flex-col justify-between">
  <div>
  <div className="flex items-center justify-between mb-4">
  <span className="text-xs font-bold text-action bg-wash px-2 py-0.5 rounded-md">{selectedPatient.id}</span>
  <span className={getStatusStyle(selectedPatient.status)}>{selectedPatient.status}</span>
  </div>
  <h3 className="text-xl font-bold text-ink mb-1">{selectedPatient.name}</h3>
  <p className="text-xs text-muted mb-4">{t('hospital.waitingFor', { time: selectedPatient.waitTime })}</p>

  <hr className="border-rule my-3" />

  <div className="space-y-3 text-xs">
  <div>
  <span className="block text-muted uppercase tracking-wider font-medium mb-0.5">{t('hospital.assignedProvider')}</span>
  <span className="text-ink font-semibold">{selectedPatient.doctor}</span>
  </div>
  <div>
  <span className="block text-muted uppercase tracking-wider font-medium mb-0.5">{t('hospital.departmentUnit')}</span>
  <span className="text-ink font-semibold">{selectedPatient.department}</span>
  </div>
  </div>
  </div>

  <button
  onClick={() => setSelectedPatient(null)}
  className="mt-8 w-full py-2 bg-canvas hover:bg-rule rounded-control text-xs font-semibold text-muted transition-colors"
  >
  {t('hospital.clearSelection')}
  </button>
  </div>
  )}
  </div>

  </div>
  </div>
  );
}