'use client';

import { useMemo, useState } from 'react';
import {
  Search, Filter, ChevronLeft, ChevronRight,
  Users, BedDouble, Activity, UserCheck,
} from 'lucide-react';
import type { PatientStatus } from '@/types/hospital';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import { useHospitalId, useHospitalAdmissions } from '@/lib/hospital';

const PAGE_SIZE = 3;

const STATUS_BADGE: Record<PatientStatus, string> = {
  ACTIVE: 'bg-wash text-action',
  CRITICAL: 'bg-accent-wash text-accent',
  INACTIVE: 'bg-canvas text-muted',
};

export default function NursePatientsPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const router = useRouter();
  const { patients, loading, error } = useHospitalAdmissions(hospitalId);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatus] = useState<PatientStatus | 'ALL'>('ALL');
  const [conditionFilter, setCondition] = useState('ALL');
  const [lastVisitFilter, setLastVisit] = useState('ALL');
  const [page, setPage] = useState(1);
  const [now] = useState(() => Date.now());

  const conditions = useMemo(() => ['ALL', ...Array.from(new Set(patients.map((p) => p.condition)))], [patients]);

  const filtered = patients
  .filter((p) => statusFilter === 'ALL' || p.status === statusFilter)
  .filter((p) => conditionFilter === 'ALL' || p.condition === conditionFilter)
  .filter((p) => {
  if (lastVisitFilter === 'ALL') return true;
  const visit = new Date(p.lastVisit).getTime();
  if (Number.isNaN(visit)) return true;
  const days = (now - visit) / 86_400_000;
  return days <= Number(lastVisitFilter);
  })
  .filter((p) =>
  p.name.toLowerCase().includes(search.toLowerCase()) ||
  p.patientId.toLowerCase().includes(search.toLowerCase())
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  function applyFilter(fn: () => void) {
  fn();
  setPage(1);
  }

  const totalPatients = patients.length;
  const activePatients = patients.filter((p) => p.status === 'ACTIVE').length;
  const criticalPatients = patients.filter((p) => p.status === 'CRITICAL').length;
  const dischargedPatients = patients.filter((p) => p.status === 'INACTIVE').length;

  return (
  <div className="space-y-6">
  {/* Hero */}
  <div className="rounded-tile p-8" style={{ background: 'var(--color-wash)' }}>
  <h1 className="text-3xl font-bold" style={{ color: 'var(--color-action-press)' }}>{t('hospital.patientsTitle')}</h1>
  <p className="mt-1 text-sm font-medium" style={{ color: 'var(--color-action)' }}>{t('hospital.patientsSubtitle')}</p>
  </div>

  {error && (
  <div className="rounded-control border border-accent/30 bg-accent-wash px-4 py-3 text-sm text-accent">
  {error}
  </div>
  )}

  {/* Stat cards */}
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
  <StatCard label={t('hospital.totalPatients')} value={loading ? 0 : totalPatients} icon={<Users className="w-6 h-6" />} color="red" sub={t('hospital.viewAllPatients')} />
  <StatCard label={t('hospital.admitPatients')} value={loading ? 0 : activePatients} icon={<BedDouble className="w-6 h-6" />} color="purple" sub={t('hospital.admitted')} />
  <StatCard label={t('hospital.criticalPatients')} value={loading ? 0 : criticalPatients} icon={<Activity className="w-6 h-6" />} color="blue" sub={t('hospital.immediateCare')} />
  <StatCard label={t('hospital.dischargedPatients')} value={loading ? 0 : dischargedPatients} icon={<UserCheck className="w-6 h-6" />} color="green" sub={t('hospital.today')} />
  </div>

  {/* Filter bar */}
  <div className="flex flex-wrap items-center gap-3 bg-tile rounded-control shadow-sm border border-rule px-4 py-3">
  <div className="relative flex-1 min-w-[200px] max-w-xs">
  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
  <input
  type="text"
  placeholder={t('hospital.searchPlaceholder')}
  value={search}
  onChange={e => applyFilter(() => setSearch(e.target.value))}
  className="pl-9 pr-4 py-2 text-sm border border-rule rounded-lg w-full focus:outline-none focus:ring-2 focus:ring-action/30 focus:border-transparent"
  />
  </div>
  <select value={statusFilter} onChange={e => applyFilter(() => setStatus(e.target.value as PatientStatus | 'ALL'))} className="px-3 py-2 text-sm border border-rule rounded-lg text-muted bg-tile focus:outline-none focus:ring-2 focus:ring-action/30">
  <option value="ALL">{t('hospital.allStatus')}</option>
  <option value="ACTIVE">{t('hospital.active')}</option>
  <option value="CRITICAL">{t('hospital.critical')}</option>
  <option value="INACTIVE">{t('hospital.inactive')}</option>
  </select>
  <select value={conditionFilter} onChange={e => applyFilter(() => setCondition(e.target.value))} className="px-3 py-2 text-sm border border-rule rounded-lg text-muted bg-tile focus:outline-none focus:ring-2 focus:ring-action/30">
  {conditions.map(c => <option key={c} value={c}>{c === 'ALL' ? t('hospital.allConditions') : c}</option>)}
  </select>
  <select value={lastVisitFilter} onChange={e => applyFilter(() => setLastVisit(e.target.value))} className="px-3 py-2 text-sm border border-rule rounded-lg text-muted bg-tile focus:outline-none focus:ring-2 focus:ring-action/30">
  <option value="ALL">{t('hospital.lastVisit')}</option>
  <option value="7">{t('hospital.last7Days')}</option>
  <option value="30">{t('hospital.last30Days')}</option>
  <option value="90">{t('hospital.last90Days')}</option>
  </select>
  <button className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-action border border-action/30 rounded-lg hover:bg-wash transition-colors">
  <Filter className="w-4 h-4" />
  {t('hospital.filter')}
  </button>
  </div>

  {/* Table card */}
  <div className="bg-tile rounded-control shadow-sm border border-rule">
  <div className="overflow-x-auto">
  <table className="w-full">
  <thead className="bg-canvas">
  <tr>
  {[
  t('hospital.patient'),
  t('hospital.patientId'),
  t('hospital.age'),
  t('hospital.gender'),
  t('hospital.lastVisit'),
  t('hospital.condition'),
  t('hospital.status'),
 ''
  ].map((h, i) => (
  <th key={i} className="text-left px-6 py-3 text-xs font-semibold text-muted uppercase tracking-wider">{h}</th>
  ))}
  </tr>
  </thead>
  <tbody className="divide-y divide-rule">
  {loading ? (
  Array.from({ length: 3 }).map((_, idx) => (
  <tr key={idx}>
  <td colSpan={8} className="px-6 py-4">
  <div className="h-8 animate-pulse rounded-lg bg-canvas" />
  </td>
  </tr>
  ))
  ) : pageItems.length === 0 ? (
  <tr>
  <td colSpan={8} className="px-6 py-16 text-center">
  <p className="text-muted font-medium">{t('hospital.noPatientsFound')}</p>
  <p className="text-muted text-sm mt-1">{t('hospital.adjustSearchFilters')}</p>
  </td>
  </tr>
  ) : pageItems.map(p => (
  <tr
  key={p.id}
  onClick={() => router.push(`/hospital/nurse/outpatient-triage?patientId=${p.id}`)}
  className="hover:bg-wash/40 transition-colors cursor-pointer"
  >
  <td className="px-6 py-4 text-sm font-medium text-ink">{p.name}</td>
  <td className="px-6 py-4 text-sm text-muted">{p.patientId}</td>
  <td className="px-6 py-4 text-sm text-muted">{p.age}</td>
  <td className="px-6 py-4 text-sm text-muted">{p.gender === 'Male' ? t('hospital.male') : p.gender === 'Female' ? t('hospital.female') : p.gender}</td>
  <td className="px-6 py-4 text-sm text-muted">{p.lastVisit}</td>
  <td className="px-6 py-4 text-sm text-muted uppercase">{p.condition}</td>
  <td className="px-6 py-4">
  <span className={`inline-flex px-2.5 py-1 text-xs font-semibold rounded-full ${STATUS_BADGE[p.status]}`}>{p.status === 'ACTIVE' ? t('hospital.active') : p.status === 'CRITICAL' ? t('hospital.critical') : p.status === 'INACTIVE' ? t('hospital.inactive') : p.status}</span>
  </td>
  <td className="px-6 py-4">
  <span className="text-xs font-semibold text-action bg-wash px-3 py-1 rounded-full">Start Triage</span>
  </td>
  </tr>
  ))
  }
  </tbody>
  </table>
  </div>

  {filtered.length > 0 && (
  <div className="flex items-center justify-between px-6 py-4 border-t border-rule text-sm text-muted">

  <span> {t('hospital.showingPatients', { current: pageItems.length, total: filtered.length})}</span>

  <div className="flex items-center gap-1">
  <NavButton onClick={() => setPage(p => Math.max(1, p - 1))} disabled={safePage === 1}><ChevronLeft className="w-3.5 h-3.5" /></NavButton>
  {pageNumbers(safePage, totalPages).map((n, i) =>
  n === '...'
  ? <span key={`e-${i}`} className="px-1 text-muted">...</span>
  : <PageButton key={n} label={n} active={n === safePage} onClick={() => setPage(n)} />
  )}
  <NavButton onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}><ChevronRight className="w-3.5 h-3.5" /></NavButton>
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
  for (let i = Math.max(2, current - 1); i <= Math.min(total - 1, current + 1); i++) pages.push(i);
  if (current < total - 2) pages.push('...');
  pages.push(total);
  return pages;
}

function PageButton({ label, active, onClick }: { label: number; active: boolean; onClick: () => void }) {
  return (
  <button onClick={onClick} className={`w-7 h-7 text-xs rounded flex items-center justify-center transition-colors ${active ? 'bg-wash text-white' : 'text-muted hover:bg-canvas'}`}>{label}</button>
  );
}

function NavButton({ onClick, disabled, children }: { onClick: () => void; disabled: boolean; children: React.ReactNode }) {
  return (
  <button onClick={onClick} disabled={disabled} className="w-7 h-7 flex items-center justify-center rounded transition-colors disabled:text-muted/60 disabled:cursor-default text-muted hover:bg-canvas disabled:hover:bg-transparent">{children}</button>
  );
}

function StatCard({ label, value, icon, color, sub }: {
  label: string; value: number; icon: React.ReactNode; color: 'red' | 'purple' | 'blue' | 'green'; sub: string;
}) {
  const palette = {
  red:  { bg: 'bg-accent-wash',  text: 'text-accent',  border: 'border-accent/30' },
  purple: { bg: 'bg-canvas', text: 'text-muted', border: 'border-rule' },
  blue:  { bg: 'bg-wash',  text: 'text-action',  border: 'border-action/30' },
  green:  { bg: 'bg-wash',  text: 'text-action',  border: 'border-action/30' },
  }[color];
  return (
  <div className={`bg-tile rounded-control p-5 border ${palette.border} shadow-sm`}>
  <div className="flex items-start justify-between mb-3">
  <div>
  <p className="text-sm text-muted">{label}</p>
  <p className="text-3xl font-bold text-ink mt-1">{value}</p>
  <p className="text-xs text-muted mt-1">{sub}</p>
  </div>
  <div className={`w-10 h-10 ${palette.bg} ${palette.text} rounded-lg flex items-center justify-center shrink-0`}>{icon}</div>
  </div>
  </div>
  );
}
