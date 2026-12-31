'use client';

import { useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import { useTranslation } from 'react-i18next';
import { appointmentInstant, formatKigaliDateTime, kigaliDayKey } from '@/lib/time';
import { notifyError, notifySuccess } from '@/lib/notify';
import PageHeader from '@/components/shell/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Pill, btnGhost, field, label, ListFooter, type PillTone } from '@/components/hospital/portalKit';
import type { AppointmentStatus } from '@/types/hospital';
import { tr } from '@/lib/tr';

// GET /appointments (HOSPITAL_ADMIN-scoped, see appointmentInclude in
// back-end appointments.service.ts) — shape is richer than the old mock
// Appointment type (nested patient/doctor/hospital objects, not flat
// patientName/doctorName strings), so this is its own local type rather
// than reusing src/types/hospital.ts Appointment.
interface BackendAppointment {
  id: string;
  date: string;
  startsAt?: string;
  status: AppointmentStatus;
  reason?: string;
  type?: string;
  patient: { firstName: string; lastName: string; phone?: string };
  doctor: { firstName: string | null; lastName: string | null; specialization: string } | null;
}

// Real backend enum (back-end src/prisma/schema.prisma AppointmentStatus) —
// no PENDING/CONFIRMED, see the note in src/types/hospital.ts and the gap
// doc (Gap A-1) for why the old mock-driven UI's Approve/Reject buttons
// don't map cleanly onto these values.
const ALL_STATUSES: AppointmentStatus[] = [
 'SCHEDULED', 'ARRIVED', 'IN_TRIAGE', 'READY_FOR_DOCTOR', 'COMPLETED', 'CANCELLED', 'NO_SHOW',
];

// i18n-fallback: English defaults, translated through t() where rendered.
const STATUS_STYLE: Record<AppointmentStatus, { tone: PillTone; label: string; key: string }> = {
  SCHEDULED: { tone: 'amber', label: 'Scheduled', key: 'status.scheduled' },
  ARRIVED: { tone: 'action', label: 'Arrived', key: 'status.arrived' },
  IN_TRIAGE: { tone: 'action', label: 'In triage', key: 'status.inTriage' },
  READY_FOR_DOCTOR: { tone: 'action', label: 'Ready for doctor', key: 'status.readyForDoctor' },
  COMPLETED: { tone: 'muted', label: 'Completed', key: 'status.apptCompleted' },
  CANCELLED: { tone: 'accent', label: 'Cancelled', key: 'status.apptCancelled' },
  NO_SHOW: { tone: 'accent', label: 'No show', key: 'status.noShow' },
};

const TERMINAL: AppointmentStatus[] = ['COMPLETED', 'CANCELLED'];

function formatDateTime(a: { date: string; startsAt?: string; scheduledAt?: string }, lang: string) {
  return formatKigaliDateTime(appointmentInstant(a), lang, { weekday: false, year: true }) || '—';
}

function doctorName(doc: BackendAppointment['doctor']) {
  if (!doc) return '—';
  const name = [doc.firstName, doc.lastName].filter(Boolean).join(' ');
  return name ? tr('hosC.drV', 'Dr. {{v}}', { v: name }) : '—';
}

export default function HospitalAdminAppointmentsPage() {
  const { t } = useTranslation();
  const { i18n } = useTranslation();
  const [appointments, setAppointments] = useState<BackendAppointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [doctor, setDoctor] = useState('');
  const [department, setDepartment] = useState('');
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
  api.get<BackendAppointment[]>('/appointments')
  .then(res => setAppointments(Array.isArray(res.data) ? res.data : []))
  .catch(() => setError(true))
  .finally(() => setLoading(false));
  }, [reloadKey]);

  const doctors = useMemo(
  () => [...new Set(appointments.map(a => doctorName(a.doctor)).filter(n => n !== '—'))].sort(),
  [appointments]
  );
  const departments = useMemo(
  () => [...new Set(appointments.map(a => a.doctor?.specialization).filter(Boolean))].sort() as string[],
  [appointments]
  );

  // Status filter dropdown is client-side, per the ticket — GET /appointments
  // has no status query param, so we just filter the already-fetched list.
  const filtered = appointments.filter((a) => {
  const patientName = `${a.patient?.firstName ?? ''} ${a.patient?.lastName ?? ''}`.trim();
  const q = search.trim().toLowerCase();
  if (q && !(patientName.toLowerCase().includes(q) || doctorName(a.doctor).toLowerCase().includes(q))) return false;
  if (doctor && doctorName(a.doctor) !== doctor) return false;
  if (department && a.doctor?.specialization !== department) return false;
  if (date && kigaliDayKey(appointmentInstant(a)) !== date) return false;
  if (status && a.status !== status) return false;
  return true;
  });

  const reset = () => { setSearch(''); setDoctor(''); setDepartment(''); setDate(''); setStatus(''); };

  async function handleStatusChange(appointmentId: string, newStatus: AppointmentStatus) {
  setUpdatingId(appointmentId);
  try {
  const res = await api.patch(`/appointments/${appointmentId}/status`, { status: newStatus });
  setAppointments(prev => prev.map(a => (a.id === appointmentId ? { ...a, status: res.data?.status ?? newStatus } : a)));
  notifySuccess(t('hosC.apptStatusUpdated', 'Appointment status updated.'));
  } catch {
  notifyError(undefined, t('hosC.apptStatusNotUpdated', 'Appointment status did not update. Try again.'));
  } finally {
  setUpdatingId(null);
  }
  }

  const columns: Column<BackendAppointment>[] = [
    {
      key: 'patient',
      header: t('hosA.patient', 'Patient'),
      sortValue: (a) => `${a.patient?.firstName ?? ''} ${a.patient?.lastName ?? ''}`,
      cell: (a) => {
        const n = `${a.patient?.firstName ?? ''} ${a.patient?.lastName ?? ''}`.trim();
        return <span className="block truncate text-[14px] font-semibold text-ink">{n || t('hosA.notRecorded', 'Not recorded')}</span>;
      },
    },
    {
      key: 'doctor',
      header: t('hosA.doctor', 'Doctor'),
      sortValue: (a) => doctorName(a.doctor),
      cell: (a) => (
        <span className="block min-w-0">
          <span className="block truncate text-ink">{doctorName(a.doctor)}</span>
          <span className="block truncate text-[12px] text-muted">{a.doctor?.specialization || t('hosA.noDepartmentRecorded', 'No department recorded')}</span>
        </span>
      ),
    },
    { key: 'time', header: t('hosA.timeKigali', 'Time (Kigali)'), sortValue: (a) => appointmentInstant(a)?.getTime() ?? 0, cell: (a) => <span className="tabular-nums text-muted">{formatDateTime(a, i18n?.language ?? 'en')}</span> },
    {
      key: 'status',
      header: t('hosA.status', 'Status'),
      width: '120px',
      sortValue: (a) => a.status,
      cell: (a) => {
        const st = STATUS_STYLE[a.status] ?? { tone: 'muted' as PillTone, label: a.status };
        return <Pill tone={st.tone}>{t(st.key, st.label)}</Pill>;
      },
    },
    {
      key: 'actions',
      header: '',
      width: '150px',
      cell: (a) =>
        TERMINAL.includes(a.status) ? (
          <span className="text-[12px] text-muted">{t('hosA.noActions', 'No actions')}</span>
        ) : (
          <select
            aria-label={t('hosA.changeAppointmentStatus', 'Change appointment status')}
            disabled={updatingId === a.id}
            value=""
            onChange={(e) => e.target.value && handleStatusChange(a.id, e.target.value as AppointmentStatus)}
            className="min-h-[44px] rounded-control border border-rule bg-tile px-2 text-[12px] text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 disabled:opacity-50 sm:min-h-8"
          >
            <option value="">{updatingId === a.id ? t('hosA.updating', 'Updating...') : t('hosA.changeTo', 'Change to...')}</option>
            {ALL_STATUSES.filter((s) => s !== a.status).map((s) => (
              <option key={s} value={s}>{t(STATUS_STYLE[s].key, STATUS_STYLE[s].label)}</option>
            ))}
          </select>
        ),
    },
  ];

  const count = (s: AppointmentStatus) => appointments.filter((a) => a.status === s).length;

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosA.hospitalAdminAppointments', 'Hospital admin - appointments')}
        title={t('hosA.appointments', 'Appointments')}
        lede={t('hosA.everyBookingAcrossTheHospital', 'Every booking across the hospital. Filter by doctor, department, date or status, and move a visit to its next status.')}
        facts={[
          { label: t('hosA.total', 'Total'), value: loading ? '-' : String(appointments.length) },
          { label: t('hosA.scheduled', 'Scheduled'), value: loading ? '-' : String(count('SCHEDULED')) },
          { label: t('hosA.completed', 'Completed'), value: loading ? '-' : String(count('COMPLETED')) },
          { label: t('hosA.cancelled', 'Cancelled'), value: loading ? '-' : String(count('CANCELLED')) },
        ]}
      />

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-tile border border-rule bg-tile px-4 py-3 text-[14px] text-ink">
          {t('hosA.appointmentsDidNotLoad', 'Appointments did not load.')}
          <button onClick={() => { setError(false); setLoading(true); setReloadKey((k) => k + 1); }} className={btnGhost}>{t('hosA.tryAgain', 'Try again')}</button>
        </div>
      )}

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="grid grid-cols-1 gap-3 border-b border-rule p-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
          <div className="lg:col-span-2 xl:col-span-2">
            <label htmlFor="appt-search" className={label}>{t('hosA.search', 'Search')}</label>
            <input id="appt-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('hosA.patientOrDoctor', 'Patient or doctor')} className={field} />
          </div>
          <div>
            <label htmlFor="appt-doctor" className={label}>{t('hosA.doctor', 'Doctor')}</label>
            <select id="appt-doctor" value={doctor} onChange={(e) => setDoctor(e.target.value)} className={field}>
              <option value="">{t('hosA.allDoctors', 'All doctors')}</option>
              {doctors.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="appt-dept" className={label}>{t('hosA.department', 'Department')}</label>
            <select id="appt-dept" value={department} onChange={(e) => setDepartment(e.target.value)} className={field}>
              <option value="">{t('hosA.allDepartments', 'All departments')}</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="appt-status" className={label}>{t('hosA.status', 'Status')}</label>
            <select id="appt-status" value={status} onChange={(e) => setStatus(e.target.value)} className={field}>
              <option value="">{t('hosA.allStatuses', 'All statuses')}</option>
              {ALL_STATUSES.map((s) => <option key={s} value={s}>{t(STATUS_STYLE[s].key, STATUS_STYLE[s].label)}</option>)}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <div className="min-w-0 flex-1">
              <label htmlFor="appt-date" className={label}>{t('hosA.date', 'Date')}</label>
              <input id="appt-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={field} />
            </div>
            <button onClick={reset} className={btnGhost}>{t('hosA.reset', 'Reset')}</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <DataTable
            columns={columns}
            rows={filtered}
            rowKey={(a) => a.id}
            loading={loading}
            emptyTitle={t('hosA.noAppointmentsMatch', 'No appointments match.')}
            emptyBody={t('hosA.clearTheFiltersOrWait', 'Clear the filters, or wait for a booking to be made.')}
            footer={<ListFooter noun="appointments" shown={filtered.length} total={appointments.length} />}
          />
        </div>
      </div>
    </div>
  );
}
