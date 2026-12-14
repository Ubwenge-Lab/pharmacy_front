'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  MagnifyingGlassIcon,
  UserGroupIcon,
  UserPlusIcon,
  CalendarDaysIcon,
  FunnelIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import { api, unwrapData } from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import { buildMrnIndex, patientRecordHref, patientRef, type RosterRow } from '@/lib/doctorPatients';
import type { PatientStatus } from '@/types/hospital';

// Local type — derived from GET /appointments. Age/gender not returned by
// the appointments include; see DOCTOR_REMAINING_PAGES_API_GAPS.md.
interface DerivedPatient {
  id: string;
  patientId: string;
  name: string;
  age: number;
  gender: string;
  lastVisit: string;
  lastVisitMs: number; // raw epoch for reliable comparisons — never parse the formatted string
  condition: string;
  status: PatientStatus;
  isNew: boolean;
  followUpDue: boolean;
}

const PAGE_SIZE = 3;

const STATUS_BADGE: Record<PatientStatus, string> = {
  ACTIVE: 'bg-wash text-action',
  CRITICAL: 'bg-accent-wash  text-accent',
  INACTIVE: 'bg-canvas  text-muted',
};

export default function HospitalDoctorPatientsPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const hospitalId = useHospitalId();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatus] = useState<PatientStatus | 'ALL'>('ALL');
  const [conditionFilter, setCondition] = useState('ALL');
  const [lastVisitFilter, setLastVisit] = useState('ALL');
  const [page, setPage]  = useState(1);
  const [now]  = useState(() => Date.now());

  const [patients, setPatients] = useState<DerivedPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
  async function loadPatients() {
  try {
  setLoading(true);
  // GET /appointments is auto-scoped to the authenticated doctor via JWT.
  // We derive unique patients from the appointment list since
  // GET /hospitals/:id/patients requires a hospitalId not available
  // in the frontend without an additional round-trip.
  // Age, gender, MRN are not included — see DOCTOR_REMAINING_PAGES_API_GAPS.md.
  const res = await api.get('/appointments');
  // MRN lives on the hospital registration, keyed by patient id. Optional: the list still works without it.
  const mrnIndex = hospitalId
  ? await api.get(`/hospitals/${hospitalId}/patients`)
  .then(r => buildMrnIndex(unwrapData<RosterRow>(r.data)))
  .catch(() => new Map<string, string>())
  : new Map<string, string>();
  const raw = unwrapData<{
  patientId: string; date: string; scheduledAt?: string; reason?: string;
  patient: { firstName: string; lastName: string };
  }>(res.data);

  const map = new Map<string, DerivedPatient>();
  for (const a of raw) {
  const existing = map.get(a.patientId);
  const dateStr = a.scheduledAt || a.date;
  const aDate = dateStr ? new Date(dateStr) : null;
  const isValidDate = aDate && !isNaN(aDate.getTime());
  const aDateMs = isValidDate ? aDate.getTime() : 0;
  const formattedLastVisit = isValidDate
  ? aDate.toLocaleDateString([], { year: 'numeric', month: 'short', day: 'numeric' })
  : '—';

  if (!existing || (isValidDate && aDateMs > existing.lastVisitMs)) {
  map.set(a.patientId, {
  id:  a.patientId,
  patientId:  patientRef(a.patientId, mrnIndex.get(a.patientId)),
  name:  `${a.patient?.firstName ?? ''} ${a.patient?.lastName ?? ''}`.trim() || '—',
  age:  0,
  gender: '—',
  lastVisit:  formattedLastVisit,
  lastVisitMs: aDateMs,
  condition:  a.reason ?? '—',
  status: 'ACTIVE',
  isNew:  false,
  followUpDue: false,
  });
  }
  }
  setPatients(Array.from(map.values()));
  setError(null);
  } catch (err) {
  console.error('Failed to fetch patients:', err);
  setError(t('hospital.failedLoadPatients'));
  } finally {
  setLoading(false);
  }
  }
  loadPatients();
  }, [hospitalId]);

  const total = patients.length;
  const activeCount = patients.filter(p => p.status === 'ACTIVE').length;
  const newCount = patients.filter(p => p.isNew).length;
  const followUps = patients.filter(p => p.followUpDue).length;

  const conditions = ['ALL', ...Array.from(new Set(patients.map(p => p.condition)))];

  const filtered = patients
  .filter(p => statusFilter === 'ALL' || p.status === statusFilter)
  .filter(p => conditionFilter === 'ALL' || p.condition === conditionFilter)
  .filter(p => {
  if (lastVisitFilter === 'ALL') return true;
  if (!p.lastVisitMs) return true;
  const days = (now - p.lastVisitMs) / 86_400_000;
  return days <= Number(lastVisitFilter);
  })
  .filter(p =>
  p.name.toLowerCase().includes(search.toLowerCase()) ||
  p.patientId.toLowerCase().includes(search.toLowerCase()) ||
  p.condition.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function applyFilter(fn: () => void) {
  fn();
  setPage(1);
  }

  return (
  <div className="space-y-6">
  {/* Hero */}
  <div className="rounded-tile p-8" style={{ background: 'var(--color-wash)' }}>
  <h1 className="font-display text-[24px] tracking-[-0.02em]" style={{ color: 'var(--color-action-press)' }}>{t('hospital.patientsTitle')}</h1>
  <p className="mt-1 text-sm" style={{ color: 'var(--color-action)' }}>
  {t('hospital.patientsSubtitle')}
  </p>
  </div>

  {/* Stat cards */}
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
  <StatCard label={t('hospital.totalPatients')}  value={total}  icon={<UserGroupIcon className="w-6 h-6" />} color="blue"  trend={t('hospital.patientsTrendWeekUp')}  />
  <StatCard label={t('hospital.activeCases')}  value={activeCount} icon={<ActiveCasesIcon />}  color="green"  trend={t('hospital.patientsTrendMonthUp')} />
  <StatCard label={t('hospital.newPatients')}  value={newCount}  icon={<UserPlusIcon className="w-6 h-6" />}  color="orange" trend={t('hospital.patientsTrendNewUp')}  />
  <StatCard label={t('hospital.followUpsDue')}  value={followUps}  icon={<CalendarDaysIcon className="w-6 h-6" />} color="purple" trend={t('hospital.patientsTrendFollowDown')} />
  </div>

  {/* Filter bar — standalone card */}
  <div className="flex flex-wrap items-center gap-3 bg-tile rounded-control shadow-sm border border-rule px-4 py-3">
  <div className="relative flex-1 min-w-[200px] max-w-xs">
  <MagnifyingGlassIcon className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
  <input
  type="text"
  placeholder={t('hospital.searchByIdShort')}
  value={search}
  onChange={e => applyFilter(() => setSearch(e.target.value))}
  className="pl-9 pr-4 py-2 text-sm border border-rule rounded-control w-full focus:outline-none focus:ring-2 focus:ring-action/30 focus:border-transparent"
  />
  </div>

  <select
  value={statusFilter}
  onChange={e => applyFilter(() => setStatus(e.target.value as PatientStatus | 'ALL'))}
  className="px-3 py-2 text-sm border border-rule rounded-control text-muted focus:outline-none focus:ring-2 focus:ring-action/30 bg-tile"
  >
  <option value="ALL">{t('hospital.allStatus')}</option>
  <option value="ACTIVE">{t('hospital.active')}</option>
  <option value="CRITICAL">{t('hospital.critical')}</option>
  <option value="INACTIVE">{t('hospital.inactive')}</option>
  </select>

  <select
  value={conditionFilter}
  onChange={e => applyFilter(() => setCondition(e.target.value))}
  className="px-3 py-2 text-sm border border-rule rounded-control text-muted focus:outline-none focus:ring-2 focus:ring-action/30 bg-tile"
  >
  {conditions.map(c => (
  <option key={c} value={c}>{c === 'ALL' ? t('hospital.allConditions') : c}</option>
  ))}
  </select>

  <select
  value={lastVisitFilter}
  onChange={e => applyFilter(() => setLastVisit(e.target.value))}
  className="px-3 py-2 text-sm border border-rule rounded-control text-muted focus:outline-none focus:ring-2 focus:ring-action/30 bg-tile"
  >
  <option value="ALL">{t('hospital.lastVisitFilter')}</option>
  <option value="7">{t('hospital.last7Days')}</option>
  <option value="30">{t('hospital.last30Days')}</option>
  <option value="90">{t('hospital.last90Days')}</option>
  </select>

  <button className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-action border border-action/30 rounded-control hover:bg-wash transition-colors">
  <FunnelIcon className="w-4 h-4" />
  {t('common.filter')}
  </button>
  </div>

  {/* Table card */}
  <div className="bg-tile rounded-control shadow-sm border border-rule">
  {/* Table */}
  <div className="overflow-x-auto">
  <table className="w-full">
  <thead className="bg-canvas">
  <tr>
  {[t('hospital.thPatient'), t('hospital.thPatientId'), t('hospital.thAge'), t('hospital.thGender'), t('hospital.thLastVisit'), t('hospital.thCondition'), t('hospital.status'), ''].map((h, i) => (
  <th key={i} className="text-left px-6 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
  {h}
  </th>
  ))}
  </tr>
  </thead>
  <tbody className="divide-y divide-rule">
  {loading ? (
  Array.from({ length: 3 }).map((_, i) => (
  <tr key={i} className="animate-pulse">
  <td colSpan={8} className="px-6 py-4">
  <div className="h-6 bg-canvas rounded w-full"></div>
  </td>
  </tr>
  ))
  ) : error ? (
  <tr>
  <td colSpan={8} className="px-6 py-16 text-center">
  <p className="text-accent font-medium">{error}</p>
  </td>
  </tr>
  ) : pageItems.length === 0 ? (
  <tr>
  <td colSpan={8} className="px-6 py-16 text-center">
  <p className="text-muted font-medium">{t('hospital.noPatientsAssigned')}</p>
  <p className="text-muted text-sm mt-1">{t('hospital.adjustSearchFilters')}</p>
  </td>
  </tr>
  ) : (
  pageItems.map(p => (
  <tr
  key={p.id}
  className="hover:bg-wash/40 transition-colors cursor-pointer"
  onClick={() => router.push(patientRecordHref(p.id))}
  >
  <td className="px-6 py-4 text-sm font-medium text-ink">{p.name}</td>
  <td className="px-6 py-4 text-sm text-muted">{p.patientId}</td>
  <td className="px-6 py-4 text-sm text-muted">{p.age > 0 ? p.age : '—'}</td>
  <td className="px-6 py-4 text-sm text-muted">{p.gender}</td>
  <td className="px-6 py-4 text-sm text-muted">{p.lastVisit}</td>
  <td className="px-6 py-4 text-sm text-muted uppercase">{p.condition}</td>
  <td className="px-6 py-4">
  <span className={`inline-flex px-2.5 py-1 text-xs font-semibold rounded-full ${STATUS_BADGE[p.status]}`}>
  {t(`hospital.${p.status.toLowerCase()}`)}
  </span>
  </td>
  <td className="px-6 py-4">
  <span className="text-xs font-medium text-action hover:text-action">
  View →
  </span>
  </td>
  </tr>
  ))
  )}
  </tbody>
  </table>
  </div>

  {/* Pagination */}
  {filtered.length > 0 && (
  <div className="flex items-center justify-between px-6 py-4 border-t border-rule text-sm text-muted">
  <span>
  {t('hospital.showingRange', { from: Math.min((safePage - 1) * PAGE_SIZE + 1, filtered.length), to: Math.min(safePage * PAGE_SIZE, filtered.length), total: filtered.length })}
  </span>
  <div className="flex items-center gap-1">
  {/* Prev */}
  <NavButton onClick={() => setPage(p => Math.max(1, p - 1))} disabled={safePage === 1}>
  <ChevronLeftIcon className="w-3.5 h-3.5" />
  </NavButton>

  {/* Page numbers */}
  {pageNumbers(safePage, totalPages).map((n, i) =>
  n === '...'
  ? <span key={`ellipsis-${i}`} className="px-1 text-muted">...</span>
  : <PageButton key={n} label={n} active={n === safePage} onClick={() => setPage(n)} />
  )}

  {/* Next */}
  <NavButton onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}>
  <ChevronRightIcon className="w-3.5 h-3.5" />
  </NavButton>
  </div>
  </div>
  )}
  </div>
  </div>
  );
}

function pageNumbers(current: number, total: number): (number | '...')[] {
  if (total <= 5) return Array.from({ length: total }, (_, i) => i + 1);

  const pages: (number | '...')[] = [1];

  if (current > 3) pages.push('...');

  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) {
  pages.push(i);
  }

  if (current < total - 2) pages.push('...');

  pages.push(total);
  return pages;
}

function PageButton({ label, active, onClick }: { label: number; active: boolean; onClick: () => void }) {
  return (
  <button
  onClick={onClick}
  className={`w-7 h-7 text-xs rounded flex items-center justify-center transition-colors ${active ? 'bg-wash text-white' : 'text-muted hover:bg-canvas'
  }`}
  >
  {label}
  </button>
  );
}

function NavButton({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
  <button
  onClick={onClick}
  disabled={disabled}
  className="w-7 h-7 flex items-center justify-center rounded transition-colors disabled:text-muted/60 disabled:cursor-default text-muted hover:bg-canvas disabled:hover:bg-transparent"
  >
  {children}
  </button>
  );
}

function StatCard({ label, value, icon, color, trend }: {
  label: string; value: number; icon: React.ReactNode;
  color: 'blue' | 'green' | 'orange' | 'purple'; trend: string;
}) {
  const palette = {
  blue: { bg: 'bg-wash', text: 'text-action', border: 'border-action/30' },
  green: { bg: 'bg-wash', text: 'text-action', border: 'border-action/30' },
  orange: { bg: 'bg-accent-wash', text: 'text-accent', border: 'border-accent/30' },
  purple: { bg: 'bg-canvas', text: 'text-muted', border: 'border-rule' },
  };
  const p = palette[color];
  return (
  <div className={`bg-tile rounded-control p-5 border ${p.border} shadow-sm`}>
  <div className="flex items-start justify-between mb-3">
  <div>
  <p className="text-sm text-muted">{label}</p>
  <p className="font-display text-[24px] tracking-[-0.02em] text-ink mt-1">{value}</p>
  <p className="text-xs text-muted mt-1">{trend}</p>
  </div>
  <div className={`w-10 h-10 ${p.bg} ${p.text} rounded-control flex items-center justify-center shrink-0`}>
  {icon}
  </div>
  </div>
  </div>
  );
}

function ActiveCasesIcon() {
  return (
  <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
  <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125l3-3 3 3 3-5 3 3 3-3" />
  </svg>
  );
}
