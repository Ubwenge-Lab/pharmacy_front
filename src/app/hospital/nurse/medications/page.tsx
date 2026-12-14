'use client';

import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  Search,
  Filter,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  RotateCcw,
  Pill,
} from 'lucide-react';
import { MedicationStatus } from '@/types/hospital';
import api from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';

interface MarRecordPayload {
  id: string;
  medicationName?: string;
  dose?: string;
  route?: string;
  scheduledAt?: string;
  administeredAt?: string;
  notes?: string;
  nurse?: { firstName?: string; lastName?: string };
  admission?: { patient?: { firstName?: string; lastName?: string } };
}

// Local type — admissionId is needed to POST new MAR entries. Route is kept as
// a plain string here because the backend can return free-form values that don't
// match the MedicationRoute union ('—' fallback included).
interface MarRow {
  id: string;
  admissionId: string;
  patientName: string;
  medicationName: string;
  dosage: string;
  route: string;
  scheduledTime: string;
  status: MedicationStatus;
  assignedNurse: string;
}

interface MedicationStatsSummary {
  missedDoses: number;
  dueToday: number;
  upcomingMedications: number;
  administeredToday: number;
}

const EMPTY_STATS: MedicationStatsSummary = {
  missedDoses: 0,
  dueToday: 0,
  upcomingMedications: 0,
  administeredToday: 0,
};

function formatTime(value?: string) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function deriveMedicationStatus(item: MarRecordPayload): MedicationStatus {
  if (item.administeredAt) return 'ADMINISTERED';

  const scheduled = item.scheduledAt ? new Date(item.scheduledAt) : null;
  if (!scheduled || Number.isNaN(scheduled.getTime())) return 'UPCOMING';

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);

  if (scheduled >= startOfToday && scheduled < endOfToday) return 'DUE';
  if (scheduled < now) return 'OVERDUE';
  return 'UPCOMING';
}

function buildStats(rows: { status: MedicationStatus }[]): MedicationStatsSummary {
  const counts = rows.reduce((acc, row) => {
  if (row.status === 'ADMINISTERED') acc.administeredToday += 1;
  if (row.status === 'DUE') acc.dueToday += 1;
  if (row.status === 'OVERDUE' || row.status === 'MISSED') acc.missedDoses += 1;
  if (row.status === 'UPCOMING') acc.upcomingMedications += 1;
  return acc;
  }, { ...EMPTY_STATS });

  return counts;
}

export default function MedicationAdministrationPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();

  const [searchTerm, setSearchTerm] = useState('');
  const [medicationSearch, setMedicationSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(t('hospital.allStatus'));
  const [selectedDate, setSelectedDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [medications, setMedications] = useState<MarRow[]>([]);
  const [stats, setStats] = useState<MedicationStatsSummary>(EMPTY_STATS);
  const [recordingId, setRecordingId] = useState<string | null>(null);

  useEffect(() => {
  let cancelled = false;

  if (!hospitalId) {
  setMedications([]);
  setStats(EMPTY_STATS);
  setError(null);
  setLoading(false);
  return () => {
  cancelled = true;
  };
  }

  const loadMar = async () => {
  setLoading(true);
  setError(null);

  try {
  const admissionsResponse = await api.get(`/inpatient/admissions?hospitalId=${hospitalId}`);
  const admissionPayload = admissionsResponse.data;
  const admissionList = Array.isArray(admissionPayload)
  ? admissionPayload
  : Array.isArray(admissionPayload?.data)
  ? admissionPayload.data
  : [];

  const results = await Promise.allSettled(
  admissionList.map((admission: any) =>
  api.get(`/inpatient/admissions/${admission.id}/mar`).then(res => ({ admissionId: admission.id as string, res }))
  )
  );

  const rows = results.flatMap((result) => {
  if (result.status !== 'fulfilled') return [];
  const { admissionId, res } = result.value;
  const payload = res.data;
  const marList = Array.isArray(payload)
  ? payload
  : Array.isArray(payload?.data)
  ? payload.data
  : [];

  return marList.map((item: MarRecordPayload): MarRow => {
  const patientName = [item.admission?.patient?.firstName ?? '', item.admission?.patient?.lastName ?? '']
  .filter(Boolean)
  .join(' ') || 'Unknown patient';

  return {
  id: item.id,
  admissionId,
  patientName,
  medicationName: item.medicationName || 'Medication',
  dosage: item.dose || '—',
  route: (item.route || '—') as MarRow['route'],
  scheduledTime: formatTime(item.scheduledAt || item.administeredAt),
  status: deriveMedicationStatus(item),
  assignedNurse: [item.nurse?.firstName ?? '', item.nurse?.lastName ?? '']
  .filter(Boolean)
  .join(' ') || 'Nurse',
  };
  });
  });

  if (!cancelled) {
  setMedications(rows);
  setStats(buildStats(rows));
  }
  } catch {
  if (!cancelled) {
  setError('Unable to load medication records right now.');
  setMedications([]);
  setStats(EMPTY_STATS);
  }
  } finally {
  if (!cancelled) setLoading(false);
  }
  };

  loadMar();

  return () => {
  cancelled = true;
  };
  }, [hospitalId]);

  const handleRecord = useCallback(async (med: MarRow) => {
  setRecordingId(med.id);
  try {
  await api.post(`/inpatient/admissions/${med.admissionId}/mar`, {
  medicationName: med.medicationName,
  dose: med.dosage,
  route: med.route !== '—' ? med.route : undefined,
  administeredAt: new Date().toISOString(),
  });
  setMedications(prev => prev.map(m => m.id === med.id ? { ...m, status: 'ADMINISTERED' as const } : m));
  setStats(prev => ({ ...prev, administeredToday: prev.administeredToday + 1, dueToday: Math.max(0, prev.dueToday - 1) }));
  toast.success(`${med.medicationName} recorded as administered.`);
  } catch (err: any) {
  toast.error(err?.response?.data?.message ?? 'Failed to record administration — please try again.');
  } finally {
  setRecordingId(null);
  }
  }, []);

  const handleMarkMissed = useCallback(async (med: MarRow) => {
  setRecordingId(med.id);
  try {
  await api.post(`/inpatient/admissions/${med.admissionId}/mar`, {
  medicationName: med.medicationName,
  dose: med.dosage,
  route: med.route !== '—' ? med.route : undefined,
  administeredAt: new Date().toISOString(),
  notes: 'DOSE NOT ADMINISTERED — marked as missed by nurse',
  });
  setMedications(prev => prev.map(m => m.id === med.id ? { ...m, status: 'MISSED' as const } : m));
  setStats(prev => ({ ...prev, missedDoses: prev.missedDoses + 1, dueToday: Math.max(0, prev.dueToday - 1) }));
  toast.success(`${med.medicationName} marked as missed.`);
  } catch (err: any) {
  toast.error(err?.response?.data?.message ?? 'Failed to mark dose as missed — please try again.');
  } finally {
  setRecordingId(null);
  }
  }, []);

  const filteredMedications = useMemo(() => medications.filter((med) => {
  const matchesPatient = med.patientName.toLowerCase().includes(searchTerm.toLowerCase());
  const matchesMed = med.medicationName.toLowerCase().includes(medicationSearch.toLowerCase());
  const matchesStatus = statusFilter === t('hospital.allStatus') || med.status === statusFilter;
  const matchesDate = !selectedDate || med.scheduledTime.includes(selectedDate);
  return matchesPatient && matchesMed && matchesStatus && matchesDate;
  }), [medications, medicationSearch, searchTerm, selectedDate, statusFilter, t]);

  const getStatusStyle = (status: MedicationStatus) => {
  switch (status) {
  case 'ADMINISTERED':
  return 'bg-[var(--color-wash)] text-[var(--color-action)] border-[#DCFCE7]';
  case 'DUE':
  return 'bg-[var(--color-accent-wash)] text-[var(--color-accent)] border-[#FEF3C7]';
  case 'OVERDUE':
  case 'MISSED':
  return 'bg-[var(--color-accent-wash)] text-[var(--color-accent)] border-[#FEE2E2]';
  case 'UPCOMING':
  return 'bg-[var(--color-wash)] text-[var(--color-action)] border-[var(--color-wash)]';
  default:
  return 'bg-canvas text-muted border-rule';
  }
  };

  return (
  <div className="p-6 lg:p-8 space-y-8">
  {/* Header */}
  <div className="rounded-tile p-8 shadow-sm relative overflow-hidden" style={{ background: 'var(--color-wash)' }}>
  <div className="relative z-10">
  <h1 className="font-display text-[24px] tracking-[-0.02em] text-[var(--color-action-press)]">{t('hospital.medicationsTitle')}</h1>
  <p className="mt-2 max-w-2xl font-medium" style={{ color: 'var(--color-action)' }}>
  {t('hospital.medicationsSubtitle')}
  </p>
  </div>
  <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-action)] opacity-5 rounded-full -mr-20 -mt-20 blur-3xl" />
  </div>

  {error && (
  <div className="rounded-control border border-accent/30 bg-accent-wash px-4 py-3 text-sm text-accent">
  {error}
  </div>
  )}

  {/* Stats Cards */}
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
  <StatCard
  label={t('hospital.missedDoses')}
  value={loading ? 0 : stats.missedDoses}
  icon={<XCircle className="w-6 h-6 text-[var(--color-accent)]" />}
  bgColor="bg-[var(--color-accent-wash)]"
  borderColor="border-[#FEE2E2]"
  />
  <StatCard
  label={t('hospital.dueToday')}
  value={loading ? 0 : stats.dueToday}
  icon={<Clock className="w-6 h-6 text-[var(--color-action)]" />}
  bgColor="bg-[#F0F9FF]"
  borderColor="border-[#E0F2FE]"
  />
  <StatCard
  label={t('hospital.upcomingMedications')}
  value={loading ? 0 : stats.upcomingMedications}
  icon={<AlertCircle className="w-6 h-6 text-[var(--color-accent)]" />}
  bgColor="bg-[var(--color-accent-wash)]"
  borderColor="border-[#FEF3C7]"
  />
  <StatCard
  label={t('hospital.administeredToday')}
  value={loading ? 0 : stats.administeredToday}
  icon={<CheckCircle2 className="w-6 h-6 text-[var(--color-action)]" />}
  bgColor="bg-[var(--color-wash)]"
  borderColor="border-[#DCFCE7]"
  />
  </div>

  {/* Filters Section */}
  <div className="bg-tile rounded-tile p-5 border border-[var(--color-rule)] shadow-sm flex flex-wrap items-center gap-4">
  <div className="relative flex-1 min-w-[200px]">
  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] w-4 h-4" />
  <input
  type="text"
  placeholder={t('hospital.searchPlaceholder')}
  value={searchTerm}
  onChange={(e) => setSearchTerm(e.target.value)}
  className="w-full pl-10 pr-4 py-2.5 bg-[var(--color-canvas)] border border-[var(--color-rule)] rounded-control text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-action)] transition-all"
  />
  </div>
  <div className="relative flex-1 min-w-[200px]">
  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] w-4 h-4" />
  <input
  type="text"
  placeholder={t('hospital.searchMedications')}
  value={medicationSearch}
  onChange={(e) => setMedicationSearch(e.target.value)}
  className="w-full pl-10 pr-4 py-2.5 bg-[var(--color-canvas)] border border-[var(--color-rule)] rounded-control text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-action)] transition-all"
  />
  </div>
  <div className="relative min-w-[160px]">
  <select
  value={statusFilter}
  onChange={(e) => setStatusFilter(e.target.value)}
  className="w-full pl-4 pr-10 py-2.5 bg-[var(--color-canvas)] border border-[var(--color-rule)] rounded-control text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-action)] appearance-none cursor-pointer"
  >
  <option>{t('hospital.allStatus')}</option>
  <option value="ADMINISTERED">{t('hospital.administered')}</option>
  <option value="DUE">{t('hospital.due')}</option>
  <option value="UPCOMING">{t('hospital.upcoming')}</option>
  <option value="MISSED">{t('hospital.missed')}</option>
  <option value="OVERDUE">{t('hospital.overdue')}</option>
  </select>
  <Filter className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] w-4 h-4 pointer-events-none" />
  </div>
  <div className="relative min-w-[160px]">
  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] w-4 h-4" />
  <input
  type="date"
  value={selectedDate}
  onChange={(e) => setSelectedDate(e.target.value)}
  className="w-full pl-10 pr-4 py-2.5 bg-[var(--color-canvas)] border border-[var(--color-rule)] rounded-control text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-action)]"
  />
  </div>
  <button
  onClick={() => {
  setSearchTerm('');
  setMedicationSearch('');
  setStatusFilter(t('hospital.allStatus'));
  setSelectedDate('');
  }}
  className="px-6 py-2.5 border border-[var(--color-rule)] text-[var(--color-muted)] text-sm font-bold rounded-control hover:bg-canvas transition-all flex items-center gap-2"
  >
  <RotateCcw className="w-4 h-4" />
  {t('hospital.resetFilters')}
  </button>
  </div>

  {/* Table Section */}
  <div className="bg-tile rounded-tile border border-[var(--color-rule)] shadow-sm overflow-hidden">
  <div className="overflow-x-auto">
  <table className="w-full text-left">
  <thead>
  <tr className="bg-[var(--color-canvas)] border-b border-[var(--color-rule)]">
  <th className="px-6 py-5 text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider">{t('hospital.patientName')}</th>
  <th className="px-6 py-5 text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider">{t('hospital.medicationsTitle')}</th>
  <th className="px-6 py-5 text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider">{t('hospital.dosage')}</th>
  <th className="px-6 py-5 text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider">{t('hospital.route')}</th>
  <th className="px-6 py-5 text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider">{t('hospital.scheduledTime')}</th>
  <th className="px-6 py-5 text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider">{t('hospital.status')}</th>
  <th className="px-6 py-5 text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider">{t('hospital.assignedNurse')}</th>
  <th className="px-6 py-5 text-[11px] font-bold text-[var(--color-muted)] uppercase tracking-wider">{t('hospital.actions')}</th>
  </tr>
  </thead>
  <tbody className="divide-y divide-[var(--color-rule)]">
  {loading ? (
  Array.from({ length: 4 }).map((_, idx) => (
  <tr key={idx}>
  <td colSpan={8} className="px-6 py-8">
  <div className="h-8 animate-pulse rounded-control bg-canvas" />
  </td>
  </tr>
  ))
  ) : filteredMedications.length === 0 ? (
  <tr>
  <td colSpan={8} className="px-6 py-16 text-center">
  <div className="w-16 h-16 bg-canvas rounded-full flex items-center justify-center mx-auto mb-4">
  <Search className="w-8 h-8 text-muted/60" />
  </div>
  <h3 className="text-[var(--color-action-press)] font-bold">{t('hospital.noMedications')}</h3>
  <p className="text-[var(--color-muted)] text-sm mt-1">{t('hospital.tryAdjustingFilters')}</p>
  </td>
  </tr>
  ) : filteredMedications.map((med) => (
  <tr key={med.id} className="hover:bg-canvas/50 transition-colors group">
  <td className="px-6 py-5">
  <span className="text-sm font-bold text-[var(--color-action-press)]">{med.patientName}</span>
  </td>
  <td className="px-6 py-5">
  <div className="flex items-center gap-3">
  <div className="w-8 h-8 rounded-control bg-wash flex items-center justify-center">
  <Pill className="w-4 h-4 text-[var(--color-action)]" />
  </div>
  <span className="text-sm font-medium text-[var(--color-action-press)]">{med.medicationName}</span>
  </div>
  </td>
  <td className="px-6 py-5">
  <span className="text-sm text-[var(--color-muted)]">{med.dosage}</span>
  </td>
  <td className="px-6 py-5">
  <span className="text-sm text-[var(--color-muted)]">{med.route}</span>
  </td>
  <td className="px-6 py-5">
  <span className="text-sm font-bold text-[var(--color-action-press)]">{med.scheduledTime}</span>
  </td>
  <td className="px-6 py-5">
  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${getStatusStyle(med.status)}`}>
  {med.status === 'ADMINISTERED' ? t('hospital.administered') : med.status === 'DUE' ? t('hospital.due') : med.status === 'OVERDUE' ? t('hospital.overdue') : med.status === 'MISSED' ? t('hospital.missed') : med.status === 'UPCOMING' ? t('hospital.upcoming') : med.status}
  </span>
  </td>
  <td className="px-6 py-5">
  <span className="text-sm text-[var(--color-muted)]">{med.assignedNurse}</span>
  </td>
  <td className="px-6 py-5">
  <div className="flex items-center gap-2">
  {med.status === 'DUE' || med.status === 'OVERDUE' ? (
  <>
  <button
  onClick={() => handleRecord(med)}
  disabled={recordingId === med.id}
  className="px-4 py-2 bg-[var(--color-action)] text-white rounded-control text-xs font-bold hover:bg-[var(--color-action-press)] transition-all shadow-sm disabled:opacity-50"
  >
  {recordingId === med.id ? '…' : t('hospital.record')}
  </button>
  <button
  onClick={() => handleMarkMissed(med)}
  disabled={recordingId === med.id}
  className="px-3 py-2 text-[var(--color-muted)] hover:text-[var(--color-accent)] rounded-control text-xs font-bold transition-all disabled:opacity-50"
  >
  {t('hospital.missed')}
  </button>
  </>
  ) : (
  <>
  <button className="px-4 py-2 bg-canvas text-[var(--color-action-press)] rounded-control text-xs font-bold hover:bg-rule transition-all">
  {t('hospital.details')}
  </button>
  <button className="px-3 py-2 text-[var(--color-action)] hover:text-[var(--color-action-press)] rounded-control text-xs font-bold transition-all">
  {t('hospital.history')}
  </button>
  </>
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

function StatCard({ label, value, icon, bgColor, borderColor }: { label: string; value: number; icon: React.ReactNode; bgColor: string; borderColor: string }) {
  return (
  <div className={`p-6 rounded-tile bg-tile border ${borderColor} shadow-sm flex items-center gap-5 hover:shadow-sm transition-all group`}>
  <div className={`w-14 h-14 rounded-tile ${bgColor} flex items-center justify-center group-hover:scale-110 transition-transform`}>
  {icon}
  </div>
  <div>
  <p className="text-2xl font-black text-[var(--color-action-press)]">{value}</p>
  <p className="text-xs font-bold text-[var(--color-muted)] uppercase tracking-wide mt-0.5">{label}</p>
  </div>
  </div>
  );
}
