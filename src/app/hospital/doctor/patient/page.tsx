'use client';

import { appointmentInstant, formatKigaliDate } from '@/lib/time';
import PageHeader from '@/components/shell/PageHeader';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Button, EmptyState, Input, Pagination, Tag } from '@/components/ui';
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

const PAGE_SIZE = 8;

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
  ? formatKigaliDate(appointmentInstant(a))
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

  const selectCls = 'min-h-11 rounded-control border border-rule-strong bg-tile px-3 text-[14px] text-ink hover:border-muted focus:border-action focus:outline-none focus:ring-[3px] focus:ring-action/20 sm:min-h-9';
  const columns: Column<DerivedPatient>[] = [
    { key: 'name', header: t('hospital.thPatient'), sortValue: (p) => p.name, cell: (p) => <span className="font-semibold text-ink">{p.name}</span> },
    { key: 'ref', header: t('hospital.thPatientId'), cell: (p) => <span className="tabular-nums text-muted">{p.patientId}</span> },
    { key: 'age', header: t('hospital.thAge'), width: '64px', cell: (p) => <span className="text-muted">{p.age > 0 ? p.age : '—'}</span> },
    { key: 'gender', header: t('hospital.thGender'), width: '84px', cell: (p) => <span className="text-muted">{p.gender}</span> },
    { key: 'last', header: t('hospital.thLastVisit'), width: '124px', sortValue: (p) => p.lastVisitMs, cell: (p) => <span className="tabular-nums text-muted">{p.lastVisit}</span> },
    { key: 'cond', header: t('hospital.thCondition'), cell: (p) => <span className="block max-w-[240px] truncate text-muted md:max-w-[130px] xl:max-w-[240px]">{p.condition}</span> },
    {
      key: 'status',
      header: t('hospital.status'),
      width: '110px',
      cell: (p) => (
        <Tag tone={p.status === 'ACTIVE' ? 'positive' : p.status === 'CRITICAL' ? 'alert' : 'neutral'}>{t(`hospital.${p.status.toLowerCase()}`)}</Tag>
      ),
    },
    {
      key: 'open',
      header: '',
      width: '90px',
      numeric: true,
      cell: (p) => <span className="text-[14px] font-semibold text-action">{t('hosB.view', 'View →')}</span>,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.doctorPatients', 'Doctor - patients')}
        title={t('hospital.patientsTitle')}
        lede={t('hospital.patientsSubtitle')}
        facts={[
          { label: t('hospital.totalPatients'), value: String(total) },
          { label: t('hospital.activeCases'), value: String(activeCount) },
          { label: t('hospital.newPatients'), value: String(newCount) },
          { label: t('hospital.followUpsDue'), value: String(followUps) },
        ]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            aria-label={t('hospital.searchByIdShort')}
            placeholder={t('hospital.searchByIdShort')}
            value={search}
            onChange={e => applyFilter(() => setSearch(e.target.value))}
            className="pl-9"
          />
        </div>

        <select aria-label={t('hospital.status')} value={statusFilter} onChange={e => applyFilter(() => setStatus(e.target.value as PatientStatus | 'ALL'))} className={selectCls}>
          <option value="ALL">{t('hospital.allStatus')}</option>
          <option value="ACTIVE">{t('hospital.active')}</option>
          <option value="CRITICAL">{t('hospital.critical')}</option>
          <option value="INACTIVE">{t('hospital.inactive')}</option>
        </select>

        <select aria-label={t('hospital.thCondition')} value={conditionFilter} onChange={e => applyFilter(() => setCondition(e.target.value))} className={`${selectCls} max-w-[220px]`}>
          {conditions.map(c => (
            <option key={c} value={c}>{c === 'ALL' ? t('hospital.allConditions') : c}</option>
          ))}
        </select>

        <select aria-label={t('hospital.thLastVisit')} value={lastVisitFilter} onChange={e => applyFilter(() => setLastVisit(e.target.value))} className={selectCls}>
          <option value="ALL">{t('hospital.lastVisitFilter')}</option>
          <option value="7">{t('hospital.last7Days')}</option>
          <option value="30">{t('hospital.last30Days')}</option>
          <option value="90">{t('hospital.last90Days')}</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        {error ? (
          <EmptyState title={error} action={<Button variant="secondary" onClick={() => window.location.reload()}>{t('common.retry', 'Retry')}</Button>} />
        ) : (
          <DataTable
            columns={columns}
            rows={pageItems}
            rowKey={(p) => p.id}
            loading={loading}
            onRowClick={(p) => router.push(patientRecordHref(p.id))}
            emptyTitle={t('hospital.noPatientsAssigned')}
            emptyBody={t('hospital.adjustSearchFilters')}
          />
        )}
        <Pagination page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onChange={setPage} />
      </div>
    </div>
  );
}
