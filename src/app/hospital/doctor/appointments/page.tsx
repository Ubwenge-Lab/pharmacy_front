// src/app/hospital/doctor/appointments/page.tsx

'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import PageHeader from '@/components/shell/PageHeader';
import { api, unwrapData } from '@/lib/api';
import { MagnifyingGlassIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { useKigaliTime } from '@/hooks/useKigaliTime';
import { appointmentInstant, kigaliDayKey } from '@/lib/time';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Button, Input, Pagination, Tag, type TagTone } from '@/components/ui';

interface BackendAppointment {
  id: string;
  date: string;
  startsAt?: string;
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

const STATUS_TONE: Record<string, TagTone> = {
  SCHEDULED: 'brass',
  CONFIRMED: 'brass',
  PENDING: 'neutral',
  ARRIVED: 'caution',
  IN_TRIAGE: 'caution',
  READY_FOR_DOCTOR: 'positive',
  COMPLETED: 'positive',
  CANCELLED: 'alert',
  NO_SHOW: 'neutral',
};

function patientName(a: BackendAppointment) {
  return `${a.patient?.firstName ?? ''} ${a.patient?.lastName ?? ''}`.trim() || '—';
}

function getAptDate(a: BackendAppointment): string {
  return a.scheduledAt || a.date;
}

/** Real start instant (ms): the API's startsAt, else the stored Kigali wall clock minus 2 h. */
const aptMs = (a: BackendAppointment) => appointmentInstant(a)?.getTime() ?? NaN;

/** Today in Kigali, whatever the browser's zone. */
function isToday(a: BackendAppointment) {
  const at = appointmentInstant(a);
  return !!at && kigaliDayKey(at) === kigaliDayKey();
}

export default function HospitalDoctorAppointmentsPage() {
  const { t } = useTranslation();
  const kt = useKigaliTime();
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
  setAppointments(raw.sort((a, b) => (aptMs(b) || 0) - (aptMs(a) || 0)));
  } catch (err: any) {
  setError(err?.response?.data?.message ?? err?.message ?? t('hosB.failedToLoadAppointments', 'Failed to load appointments.'));
  } finally {
  setLoading(false);
  }
  }, []);

  useEffect(() => { fetchAppointments(); }, [fetchAppointments]);

  const todayCount = appointments.filter(a => isToday(a)).length;
  // CONFIRMED doesn't exist on the real enum. SCHEDULED is the closest ? see Gap A-1.
  const upcomingCount  = appointments.filter(a => a.status === 'SCHEDULED').length;
  const completedCount = appointments.filter(a => a.status === 'COMPLETED').length;
  const cancelledCount = appointments.filter(a => a.status === 'CANCELLED').length;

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

  const formatTime = (a: BackendAppointment) => kt.time(appointmentInstant(a)) || '—';

  const columns: Column<BackendAppointment>[] = [
    { key: 'patient', header: t('hospital.thPatient', 'Patient'), cell: (apt) => <span className="font-semibold text-ink">{patientName(apt)}</span> },
    { key: 'time', header: `${t('hospital.thTime', 'Time')} (Kigali)`, width: '100px', cell: (apt) => <span className="tabular-nums text-muted">{formatTime(apt)}</span> },
    { key: 'type', header: t('hospital.thType', 'Type'), width: '130px', cell: (apt) => <Tag>{(apt.type || t('hospital.general', 'General')).replaceAll('_', ' ')}</Tag> },
    { key: 'reason', header: t('hospital.thNotes', 'Reason'), cell: (apt) => <span className="block max-w-[260px] truncate text-muted md:max-w-[140px] xl:max-w-[260px]">{apt.reason ?? '—'}</span> },
    {
      key: 'status',
      header: t('hospital.thStatus', 'Status'),
      width: '150px',
      cell: (apt) => (
        <Tag tone={STATUS_TONE[apt.status] ?? 'neutral'}>
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
          {apt.status.replaceAll('_', ' ')}
        </Tag>
      ),
    },
    {
      key: 'open',
      header: '',
      width: '96px',
      numeric: true,
      cell: (apt) => (
        <Link
          href={`/hospital/doctor/appointments/${apt.id}`}
          aria-label={`${t('hospital.openAppointment', 'Open')}: ${patientName(apt)}`}
          className="inline-flex min-h-11 items-center justify-center rounded-control border border-rule-strong bg-tile px-3 text-[14px] font-semibold text-action transition-colors hover:border-action hover:bg-wash"
        >
          {t('hospital.openAppointment', 'Open')}
        </Link>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PageHeader
        eyebrow={t('hosB.doctorSchedule', 'Doctor · schedule')}
        title={t('hospital.doctorAppointmentsTitle', 'Appointments')}
        lede={t('hospital.doctorAppointmentsSubtitle', 'Manage and track patient appointments')}
        facts={[
          { label: t('hosB.all', 'All'), value: loading ? '-' : String(appointments.length) },
          { label: t('hosB.upcoming', 'Upcoming'), value: loading ? '-' : String(upcomingCount) },
          { label: t('hosB.completed', 'Completed'), value: loading ? '-' : String(completedCount) },
          { label: t('hosB.cancelled', 'Cancelled'), value: loading ? '-' : String(cancelledCount) },
        ]}
      />

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-tile border border-alert/30 bg-accent-wash px-4 py-3">
          <p className="text-[14px] text-alert">{error}</p>
          <Button variant="secondary" size="sm" onClick={fetchAppointments}>
            <ArrowPathIcon className="h-4 w-4" aria-hidden /> {t('common.retry', 'Retry')}
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="space-y-2.5 border-b border-rule p-3">
          <div className="relative max-w-md">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              type="search"
              aria-label={t('hospital.searchPlaceholder', 'Search by patient name or reason...')}
              placeholder={t('hospital.searchPlaceholder', 'Search by patient name or reason...')}
              value={searchTerm}
              onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
              className="pl-10"
            />
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('hospital.statusFilter', 'Status')}>
            {filterTabs.map(tab => {
              const count = tab.id === 'ALL' ? appointments.length : appointments.filter(a => a.status === tab.id).length;
              const on = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => { setActiveTab(tab.id); setPage(1); }}
                  className={`min-h-11 rounded-full border px-3 text-[14px] transition-colors sm:min-h-9 ${on ? 'border-transparent bg-wash font-semibold text-action-press' : 'border-rule text-muted hover:border-rule-strong hover:text-ink'}`}
                >
                  {tab.label} <span className="tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={pageItems}
          rowKey={(apt) => apt.id}
          loading={loading}
          emptyTitle={t('hospital.noAppointmentsFound', 'No appointments found matching the selected criteria.')}
          emptyBody={appointments.length === 0 ? t('hosB.bookedPatientsAppearHere', 'Booked patients appear here.') : t('hosB.clearTheSearchOrPick', 'Clear the search or pick another status to see the rest.')}
          emptyAction={(searchTerm || activeTab !== 'ALL') ? <Button variant="secondary" size="sm" onClick={() => { setSearchTerm(''); setActiveTab('ALL'); setPage(1); }}>{t('hosB.showAllAppointments', 'Show all appointments')}</Button> : undefined}
        />
        <Pagination page={safePage} pageSize={PAGE_SIZE} total={filtered.length} onChange={setPage} />
      </div>
    </div>
  );
}
