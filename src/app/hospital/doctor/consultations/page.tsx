// src/app/hospital/doctor/consultations/page.tsx

'use client';

import { useKigaliTime } from '@/hooks/useKigaliTime';
import { tr } from '@/lib/tr';
import { appointmentInstant } from '@/lib/time';
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { api, unwrapData } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { useTranslation } from 'react-i18next';
import { statusLabel, visitTypeLabel } from '@/lib/statusLabels';

/**
 * Consultations — the doctor's own visits, read as a list plus one record.
 *
 * Same shape as the patient record: full-height rails, a closing footer, and
 * empty states that name what is missing instead of showing a blank.
 */

interface Appointment {
  id: string;
  patientId: string;
  date: string;
  startsAt?: string;
  status: string;
  type?: string;
  reason?: string | null;
  notes?: string | null;
  diagnosisSummary?: string | null;
  doctorRecommendations?: string | null;
  patient?: { firstName?: string; lastName?: string; phone?: string; mrn?: string; gender?: string; dateOfBirth?: string } | null;
  doctor?: { firstName?: string; lastName?: string; specialization?: string } | null;
  hospital?: { name?: string } | null;
}

const human = (value?: string) => (value ?? '').toLowerCase().replace(/_/g, ' ');
const nameOf = (appointment: Appointment) =>
  [appointment.patient?.firstName, appointment.patient?.lastName].filter(Boolean).join(' ') || tr('hosB.unnamedPatient', 'Unnamed patient');
const initials = (appointment: Appointment) =>
  `${appointment.patient?.firstName?.charAt(0) ?? '?'}${appointment.patient?.lastName?.charAt(0) ?? ''}`;

const STATUS_TONE: Record<string, string> = {
  completed: 'bg-wash text-action',
  scheduled: 'bg-canvas text-ink',
  cancelled: 'bg-accent-wash text-alert',
  'no show': 'bg-accent-wash text-alert',
};

export default function ConsultationsPage() {
  const { t } = useTranslation();
  const kt = useKigaliTime();
  const params = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'all' | 'scheduled' | 'completed'>('all');
  const [selected, setSelected] = useState<string | null>(params.get('appt'));

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get('/appointments', { signal });
    return {
      appointments: unwrapData<Appointment>(res.data).sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
      ),
    };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);
  const appointments = data?.appointments ?? [];

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return appointments
      .filter((appointment) => (status === 'all' ? true : human(appointment.status) === status))
      .filter((appointment) =>
        query
          ? [nameOf(appointment), appointment.reason, appointment.patient?.mrn]
              .filter(Boolean)
              .some((value) => String(value).toLowerCase().includes(query))
          : true,
      );
  }, [appointments, status, search]);

  const active = appointments.find((appointment) => appointment.id === selected) ?? visible[0] ?? null;
  const others = active
    ? appointments.filter((appointment) => appointment.patientId === active.patientId && appointment.id !== active.id).slice(0, 5)
    : [];

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('hosB.consultationsDidNotLoad', 'Consultations did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[14px] font-semibold text-action">
          {t('hosB.tryAgain', 'Try again')}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">{t('hosB.consultations', 'Consultations')}</h1>
          <span className="text-[12px] text-muted">
            {t('hosB.lengthRecordsLength2Scheduled', { defaultValue: '{{length}} records · {{length2}} scheduled', length: appointments.length, length2: appointments.filter((a) => human(a.status) === 'scheduled').length })}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'scheduled', 'completed'] as const).map((key) => (
            <button
              key={key}
              onClick={() => setStatus(key)}
              className={`rounded-full border px-2.5 py-1 text-[12px] capitalize ${
                status === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted'
              }`}
            >
              {key}
            </button>
          ))}
          <label className="relative w-full sm:w-auto">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('hosB.searchPatient', 'Search patient…')}
              className="w-full rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[14px] text-ink placeholder:text-muted sm:w-[180px]"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-12 items-stretch gap-3 lg:min-h-[calc(100vh-236px)]">
        {/* list */}
        <section className="col-span-12 flex flex-col rounded-tile border border-rule bg-tile lg:col-span-4">
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2.5">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosB.visitList', 'Visit list')}</p>
            <span className="text-[12px] text-muted">{visible.length}</span>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex flex-col gap-2 p-3">
                {[0, 1, 2, 3].map((key) => (
                  <div key={key} className="h-12 animate-pulse rounded-control bg-canvas" />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <p className="p-4 text-[12px] leading-relaxed text-muted">{t('hosB.noConsultationsMatchThisFilter', 'No consultations match this filter.')}</p>
            ) : (
              visible.map((appointment) => {
                const isActive = active?.id === appointment.id;
                return (
                  <button
                    key={appointment.id}
                    onClick={() => setSelected(appointment.id)}
                    className={`flex w-full items-center gap-2 border-b border-rule px-3 py-2 text-left last:border-b-0 ${
                      isActive ? 'bg-wash' : 'hover:bg-canvas'
                    }`}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-tile text-[12px] font-semibold text-action ring-1 ring-rule">
                      {initials(appointment)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-ink">{nameOf(appointment)}</span>
                      <span className="block truncate text-[12px] text-muted">
                        {kt.date(appointmentInstant(appointment), { year: false })} ·{' '}
                        {appointment.reason ?? t('hosB.consultation', 'Consultation')}
                      </span>
                    </span>
                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 text-[12px] font-semibold ${STATUS_TONE[human(appointment.status)] ?? 'bg-canvas text-muted'}`}>
                      {statusLabel(t, appointment.status)}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <footer className="flex items-center justify-between border-t border-rule px-3 py-2 text-[12px] text-muted">
            <span>{t('hosB.allVisitsNewestFirst', 'All visits, newest first')}</span>
            <span>{t('hosB.lengthOfLength2', { defaultValue: '{{length}} of {{length2}}', length: visible.length, length2: appointments.length })}</span>
          </footer>
        </section>

        {/* record */}
        <section className="col-span-12 flex flex-col rounded-tile border border-rule bg-tile lg:col-span-8">
          {active ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rule px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-wash text-[12px] font-semibold text-action">
                    {initials(active)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-[17px] leading-tight text-ink">{nameOf(active)}</p>
                    <p className="text-[12px] text-muted">
                      {[
                        active.patient?.mrn ? `MRN ${active.patient.mrn}` : `Ref ${active.id.slice(-6).toUpperCase()}`,
                        active.patient?.phone ?? null,
                        visitTypeLabel(t, active.type),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${STATUS_TONE[human(active.status)] ?? 'bg-canvas text-muted'}`}>
                    {statusLabel(t, active.status)}
                  </span>
                  {!['completed', 'cancelled'].includes(human(active.status)) && (
                    <Link
                      href={`/hospital/consultation/${active.id}`}
                      className="inline-flex min-h-8 items-center rounded-control bg-action px-3 text-[12px] font-semibold text-white hover:bg-action-press"
                    >
                      {t('hosB.openRoomAndComplete', 'Open room and complete')}
                    </Link>
                  )}
                  <Link href={`/hospital/doctor/patient/${active.patientId}`} className="text-[12px] font-semibold text-action">
                    {t('hosB.openPatientRecord', 'Open patient record →')}
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-b border-rule px-4 py-3 md:grid-cols-4">
                <Fact label={t('hosB.dateAndTime', 'Date and time')} value={`${kt.date(appointmentInstant(active))}, ${kt.time(appointmentInstant(active))} (${kt.label})`} />
                <Fact label={t('hosB.type', 'Type')} value={visitTypeLabel(t, active.type) || '—'} />
                <Fact label={t('hosB.clinician', 'Clinician')} value={t('hosC.drV', { defaultValue: 'Dr. {{v}}', v: [active.doctor?.firstName, active.doctor?.lastName].filter(Boolean).join(' ') || t('hosC.notRecordedLc', 'not recorded') })} />
                <Fact label={t('hosB.hospital', 'Hospital')} value={active.hospital?.name ?? '—'} />
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-3">
                <div className="flex flex-col gap-3">
                  <Block label={t('hosB.reasonForVisit', 'Reason for visit')} value={active.reason} fallback={t('hosC.noReasonBooked', 'No reason was recorded when this appointment was booked.')} />
                  <Block
                    label={t('hosB.diagnosis', 'Diagnosis')}
                    value={active.diagnosisSummary}
                    fallback={t('hosC.noDiagnosisYet', 'No diagnosis recorded. It is written when the clinician closes the consultation.')}
                  />
                  <Block
                    label={t('hosB.planRecommendations', 'Plan / recommendations')}
                    value={active.doctorRecommendations}
                    fallback={t('hosC.noPlanVisit', 'No plan recorded for this visit.')}
                  />
                  <Block label={t('hosB.clinicalNotes', 'Clinical notes')} value={active.notes} fallback={t('hosC.noFreeNotes', 'No free-text notes on this appointment.')} />

                  <div className="border-t border-rule pt-3">
                    <div className="flex items-baseline justify-between">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosB.otherVisitsWithThisPatient', 'Other visits with this patient')}</p>
                      <span className="text-[12px] text-muted">{others.length}</span>
                    </div>
                    {others.length === 0 ? (
                      <p className="mt-1 text-[12px] text-muted">{t('hosB.thisIsTheOnlyVisit', 'This is the only visit on record with this patient.')}</p>
                    ) : (
                      <div className="mt-1.5 flex flex-col">
                        {others.map((visit) => (
                          <button
                            key={visit.id}
                            onClick={() => setSelected(visit.id)}
                            className="flex items-baseline justify-between gap-2 border-b border-rule py-1.5 text-left last:border-b-0"
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-[12px] text-ink">{visit.reason ?? t('hosB.consultation', 'Consultation')}</span>
                              <span className="block text-[12px] text-muted">
                                {kt.date(appointmentInstant(visit))}
                              </span>
                            </span>
                            <span className="shrink-0 text-[12px] text-muted">{statusLabel(t, visit.status)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <footer className="flex items-center justify-between border-t border-rule px-4 py-2 text-[12px] text-muted">
                <span>{t('hosB.recordedByDrV', { defaultValue: 'Recorded by Dr. {{v}}', v: [active.doctor?.firstName, active.doctor?.lastName].filter(Boolean).join(' ') || t('hosC.notRecordedLc', 'not recorded') })}</span>
                <span>{t('hosB.refV', { defaultValue: 'Ref {{v}}', v: active.id.slice(-8).toUpperCase() })}</span>
              </footer>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-8">
              <p className="max-w-[46ch] text-center text-[14px] leading-relaxed text-muted">
                {t('hosB.selectAVisitOnThe', 'Select a visit on the left to read its reason, diagnosis and plan. Consultations are written by the clinician who closes them.')}
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">{value}</p>
    </div>
  );
}

function Block({ label, value, fallback }: { label: string; value?: string | null; fallback: string }) {
  return (
    <section>
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className={`mt-1 text-[14px] leading-relaxed ${value ? 'text-ink' : 'text-muted italic'}`}>{value ?? fallback}</p>
    </section>
  );
}
