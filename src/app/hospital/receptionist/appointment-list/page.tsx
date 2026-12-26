'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { unwrapData } from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import { notifyError, notifySuccess } from '@/lib/notify';
import PageHeader from '@/components/shell/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Dialog } from '@/components/ui';
import BookAppointmentDrawer from '@/components/hospital/BookAppointmentDrawer';
import { Pill, btnGhost, btnPrimary, ListFooter, type PillTone } from '@/components/hospital/portalKit';
import { normalizeAppointment } from './normalizeAppointment';
import { formatDayLabel, shiftDay, kigaliDayValue } from '@/lib/receptionistDay';
import { useTranslation } from 'react-i18next';

type Row = ReturnType<typeof normalizeAppointment>;

const STATUS_TONE: Record<string, PillTone> = {
  SCHEDULED: 'amber',
  ARRIVED: 'action',
  'IN TRIAGE': 'action',
  'READY FOR DOCTOR': 'action',
  COMPLETED: 'muted',
  CANCELLED: 'accent',
};
const FILTERS = ['ALL', 'SCHEDULED', 'ARRIVED', 'CANCELLED'] as const;

export default function ReceptionistAppointmentsPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ALL');
  const [search, setSearch] = useState('');
  const [booking, setBooking] = useState(false);
  const [cancelling, setCancelling] = useState<Row | null>(null);
  const [busyId, setBusyId] = useState('');
  const today = kigaliDayValue();
  const [date, setDate] = useState(today);
  const isToday = date === today;

  const load = useCallback(() => {
    if (!hospitalId) return;
    setLoading(true);
    api.get(`/hospitals/${hospitalId}/receptionist/appointments`, { params: { date } })
      .then((res) => { setRows((unwrapData(res.data) || []).map(normalizeAppointment)); setError(''); })
      .catch(() => setError(t('hosB.appointmentsDidNotLoad', 'Appointments did not load.')))
      .finally(() => setLoading(false));
  }, [hospitalId, date]);

  useEffect(() => { load(); }, [load]);

  async function checkIn(row: Row) {
    setBusyId(row.id);
    try {
      await api.put(`/appointments/${row.id}/check-in`);
      notifySuccess(t('hosC.checkedInTriage', { defaultValue: '{{name}} checked in - sent to triage', name: row.name }));
      load();
    } catch (err) {
      notifyError(err, t('hosC.checkInFailed', 'Check-in failed'));
    } finally {
      setBusyId('');
    }
  }

  async function cancel(row: Row) {
    setBusyId(row.id);
    try {
      await api.patch(`/hospitals/${hospitalId}/receptionist/appointments/${row.id}`, { status: 'CANCELLED' });
      notifySuccess(t('hosC.apptCancelledFor', { defaultValue: 'Appointment for {{name}} cancelled', name: row.name }));
      setCancelling(null);
      load();
    } catch (err) {
      notifyError(err, t('hosC.cancelFailed', 'Cancellation failed'));
    } finally {
      setBusyId('');
    }
  }

  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const visible = useMemo(
    () =>
      rows.filter(
        (r) =>
          (filter === 'ALL' || r.status === filter) &&
          (!search.trim() || `${r.name} ${r.doctor}`.toLowerCase().includes(search.trim().toLowerCase())),
      ),
    [rows, filter, search],
  );

  const columns: Column<Row>[] = [
    { key: 'time', header: t('hosB.timeKigali', 'Time (Kigali)'), width: '96px', sortValue: (r) => r.scheduledAt ?? '', cell: (r) => <span className="font-semibold tabular-nums text-ink">{r.appointmentTime || '-'}</span> },
    {
      key: 'patient',
      header: t('hosB.patient', 'Patient'),
      sortValue: (r) => r.name,
      cell: (r) => (
        <span className="block min-w-0">
          <span className="block truncate text-[14px] font-semibold text-ink">{r.name}</span>
          <span className="block truncate text-[12px] text-muted">{r.patientPhone || t('hosB.noPhoneRecorded', 'No phone recorded')}</span>
        </span>
      ),
    },
    {
      key: 'doctor',
      header: t('hosB.doctor', 'Doctor'),
      sortValue: (r) => r.doctor,
      cell: (r) => (
        <span className="block min-w-0">
          <span className="block truncate text-ink">{r.doctor}</span>
          <span className="block truncate text-[12px] text-muted">{r.department}</span>
        </span>
      ),
    },
    { key: 'reason', header: t('hosB.reason', 'Reason'), cell: (r) => <span className="block max-w-[200px] truncate text-muted">{r.reason || t('hosB.notRecorded', 'Not recorded')}</span> },
    { key: 'status', header: t('hosB.status', 'Status'), width: '110px', sortValue: (r) => r.status, cell: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'muted'}>{r.status.charAt(0) + r.status.slice(1).toLowerCase()}</Pill> },
    {
      key: 'actions',
      header: '',
      width: '150px',
      numeric: true,
      cell: (r) =>
        r.status === 'SCHEDULED' ? (
          <span className="inline-flex gap-1.5">
            <button onClick={() => checkIn(r)} disabled={busyId === r.id} className={`${btnPrimary} !min-h-[44px] !px-2.5 sm:!min-h-7`}>{t('hosB.checkIn', 'Check in')}</button>
            <button onClick={() => setCancelling(r)} disabled={busyId === r.id} className={`${btnGhost} !min-h-[44px] !px-2.5 sm:!min-h-7`}>{t('hosB.cancel', 'Cancel')}</button>
          </span>
        ) : null,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.receptionAppointments', 'Reception - appointments')}
        title={isToday ? t('hosB.todaySAppointments', 'Today\'s appointments') : t('hosB.appointmentsFormatdaylabel', { defaultValue: 'Appointments · {{formatDayLabel}}', formatDayLabel: formatDayLabel(date) })}
        lede={t('hosB.checkPatientsInAsThey', 'Check patients in as they arrive, look at another day\'s list, or book a visit for someone at the desk.')}
        facts={[
          { label: isToday ? t('hosB.bookedToday', 'Booked today') : t('hosB.bookedThatDay', 'Booked that day'), value: loading ? '-' : String(rows.length) },
          { label: t('hosB.stillToArrive', 'Still to arrive'), value: loading ? '-' : String(count('SCHEDULED')) },
          { label: t('hosB.checkedIn', 'Checked in'), value: loading ? '-' : String(rows.length - count('SCHEDULED') - count('CANCELLED')) },
          { label: t('hosB.cancelled', 'Cancelled'), value: loading ? '-' : String(count('CANCELLED')) },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={t('hosB.previousDay', 'Previous day')}
                onClick={() => setDate((d) => shiftDay(d, -1))}
                className={`${btnGhost} !min-h-[36px] !px-2.5`}
              >
                {'<'}
              </button>
              <input
                type="date"
                aria-label={t('hosB.showAppointmentsForThisDay', 'Show appointments for this day')}
                value={date}
                onChange={(e) => { if (e.target.value) setDate(e.target.value); }}
                className="min-h-[36px] rounded-control border border-rule bg-tile px-2 text-[14px] text-ink focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30"
              />
              <button
                type="button"
                aria-label={t('hosB.nextDay', 'Next day')}
                onClick={() => setDate((d) => shiftDay(d, 1))}
                className={`${btnGhost} !min-h-[36px] !px-2.5`}
              >
                {'>'}
              </button>
            </div>
            {!isToday && (
              <button type="button" onClick={() => setDate(today)} className={`${btnGhost} !min-h-[36px] !px-2.5`}>
                {t('hosB.today', 'Today')}
              </button>
            )}
            <button onClick={() => setBooking(true)} className={btnPrimary}>{t('hosB.bookAppointment', '+ Book appointment')}</button>
          </div>
        }
      />

      {error && (
        <div role="alert" className="flex items-center justify-between rounded-tile border border-rule bg-tile px-4 py-3 text-[14px] text-ink">
          {error}
          <button onClick={load} className={btnGhost}>{t('hosB.tryAgain', 'Try again')}</button>
        </div>
      )}

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-rule px-3 py-2">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`min-h-[44px] rounded-full border px-3 text-[12px] sm:min-h-0 sm:px-2.5 sm:py-1 ${filter === f ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:text-ink'}`}
            >
              {f === 'ALL' ? t('hosB.allLength', { defaultValue: 'All {{length}}', length: rows.length }) : `${f.charAt(0) + f.slice(1).toLowerCase()} ${count(f)}`}
            </button>
          ))}
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('hosB.searchPatientOrDoctor', 'Search patient or doctor')}
            aria-label={t('hosB.searchAppointments', 'Search appointments')}
            className="ml-auto min-h-[44px] w-full rounded-control border border-rule bg-tile px-2.5 py-1.5 text-[14px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 sm:min-h-8 sm:w-[220px]"
          />
        </div>
        <div className="overflow-x-auto">
          <DataTable
            columns={columns}
            rows={visible}
            rowKey={(r) => r.id}
            loading={loading}
            emptyTitle={isToday ? t('hosB.noAppointmentsForToday', 'No appointments for today.') : t('hosB.noAppointmentsOnFormatdaylabel', { defaultValue: 'No appointments on {{formatDayLabel}}.', formatDayLabel: formatDayLabel(date) })}
            emptyBody={t('hosB.bookOneWithTheButton', 'Book one with the button above, pick another day, or register a walk-in.')}
            footer={<ListFooter noun="appointments" shown={visible.length} total={rows.length} />}
          />
        </div>
      </div>

      <BookAppointmentDrawer open={booking} onClose={() => setBooking(false)} onBooked={load} />

      <Dialog
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        title={t('hosB.cancelThisAppointment', 'Cancel this appointment?')}
        description={cancelling ? t('hosB.nameWithDoctorAtAppointmenttime', { defaultValue: '{{name}} with {{doctor}} at {{appointmentTime}}.', name: cancelling.name, doctor: cancelling.doctor, appointmentTime: cancelling.appointmentTime }) : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <button onClick={() => setCancelling(null)} className={btnGhost}>{t('hosB.keepIt', 'Keep it')}</button>
            <button onClick={() => cancelling && cancel(cancelling)} disabled={!!busyId} className={btnPrimary}>{t('hosB.cancelAppointment', 'Cancel appointment')}</button>
          </div>
        }
      />
    </div>
  );
}
