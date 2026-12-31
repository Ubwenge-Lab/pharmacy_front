// src/app/hospital/doctor/patient/[patientId]/page.tsx

'use client';

import { appointmentInstant, formatKigaliDate } from '@/lib/time';
import { intlLocale } from '@/lib/tr';
import { parseVitals } from '@/lib/vitalReadings';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { api, unwrapData } from '@/lib/api';
import { buildMrnIndex, patientRef, type RosterRow } from '@/lib/doctorPatients';
import { useTranslation } from 'react-i18next';
import { statusLabel, visitTypeLabel } from '@/lib/statusLabels';
import { reportFailure } from '@/lib/reportFailure';

/**
 * Patient record — family D.
 *
 * The layout follows the same pattern as the dashboards and the E screens:
 *   identity band with a facts strip · the record down the left · a rail of
 *   small cards on the right that ends with a meta block pinned to the bottom.
 *
 * The rails are full height and each list closes with a footer ("End of
 * clinical history · 1 of 1 shown") so empty space reads as structure rather
 * than as a gap. Nothing on this page is mocked: no appointment, no admission
 * and no vitals are all stated as such, with the action that would change them.
 */

interface Appointment {
  id: string;
  date: string;
  status: string;
  type?: string;
  reason?: string | null;
  diagnosisSummary?: string | null;
  doctorRecommendations?: string | null;
  patientId: string;
  hospitalId: string;
  patient?: { firstName?: string; lastName?: string; phone?: string; mrn?: string; gender?: string; dateOfBirth?: string } | null;
  doctor?: { firstName?: string; lastName?: string; specialization?: string } | null;
  hospital?: { name?: string } | null;
}

interface Prescription {
  id: string;
  status: string;
  createdAt?: string;
  notes?: string | null;
}


interface VitalRecord {
  id: string;
  recordedAt?: string;
  /** Contract: a list; older records carry an object. See lib/vitalReadings. */
  readings?: unknown;
  nurse?: { firstName?: string; lastName?: string } | null;
}

interface Admission {
  id: string;
  wardName?: string | null;
  bedNumber?: string | null;
  reason?: string;
  admittedAt?: string;
  status?: string;
  patientId?: string;
  patient?: { id?: string };
}

const human = (value?: string) => (value ?? '').toLowerCase().replace(/_/g, ' ');

const monthYear = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'long', year: 'numeric' }) : '—';


export default function PatientRecordPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const patientId = params.patientId as string;
  const [mrn, setMrn] = useState<string | null>(null);

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [vitals, setVitals] = useState<VitalRecord[]>([]);
  const [admission, setAdmission] = useState<Admission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'consultations' | 'prescriptions'>('all');

  const load = useCallback(
    async (signal: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const appointmentsRes = await api.get('/appointments', { signal });
        const mine = unwrapData<Appointment>(appointmentsRes.data)
          .filter((appointment) => appointment.patientId === patientId)
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        setAppointments(mine);

        // Unknown id or no shared appointments: stop here so we never probe
        // /prescriptions/for-patient with an id the backend will 404.
        if (mine.length === 0) {
          setLoading(false);
          return;
        }

        const prescriptionsRes = await api
          .get(`/prescriptions/for-patient/${patientId}`, { signal })
          .catch((e) => {
            reportFailure('clinical', 'patient-prescriptions', e);
            return { data: [] };
          });
        setPrescriptions(unwrapData<Prescription>(prescriptionsRes.data));

        const hospitalId = mine[0].hospitalId;
        // The MRN is on the hospital registration, not on the appointment's patient row.
        const rosterRes = await api.get(`/hospitals/${hospitalId}/patients`, { signal }).catch(() => ({ data: [] }));
        setMrn(buildMrnIndex(unwrapData<RosterRow>(rosterRes.data)).get(patientId) ?? null);
        const admissionsRes = await api
          .get(`/inpatient/admissions?hospitalId=${hospitalId}`, { signal })
          .catch((e) => {
            reportFailure('clinical', 'patient-admissions', e);
            return { data: [] };
          });
        const admissions: Admission[] = Array.isArray(admissionsRes.data)
          ? admissionsRes.data
          : Array.isArray((admissionsRes.data as { data?: Admission[] })?.data)
            ? (admissionsRes.data as { data: Admission[] }).data
            : [];

        const current = admissions.find((row) => row.patient?.id === patientId || row.patientId === patientId) ?? null;
        setAdmission(current);

        if (current) {
          const vitalsRes = await api.get(`/inpatient/admissions/${current.id}/vitals`, { signal }).catch((e) => {
            reportFailure('clinical', 'patient-vitals', e);
            return { data: [] };
          });
          const records: VitalRecord[] = Array.isArray(vitalsRes.data)
            ? vitalsRes.data
            : Array.isArray((vitalsRes.data as { data?: VitalRecord[] })?.data)
              ? (vitalsRes.data as { data: VitalRecord[] }).data
              : [];
          setVitals([...records].sort((a, b) => new Date(a.recordedAt ?? 0).getTime() - new Date(b.recordedAt ?? 0).getTime()));
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : t('hosB.theRecordCouldNotBe', 'The record could not be loaded.'));
      } finally {
        setLoading(false);
      }
    },
    [patientId],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const patient = appointments[0]?.patient;
  const latest = appointments[0];
  const name = [patient?.firstName, patient?.lastName].filter(Boolean).join(' ') || t('hosB.patient', 'Patient');
  const age = patient?.dateOfBirth
    ? Math.max(0, Math.floor((Date.now() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 3600 * 1000)))
    : null;

  const latestVitals = useMemo(() => {
    const record = vitals[vitals.length - 1];
    if (!record) return null;
    const values = parseVitals(record.readings);
    return {
      recordedAt: record.recordedAt,
      cards: [
        { label: t('hosB.bp', 'BP'), value: values.bp ? `${values.bp}` : '—' },
        { label: t('hosB.heart', 'Heart'), value: values.hr ? `${values.hr}` : '—' },
        { label: t('hosB.temp', 'Temp'), value: values.temp ? `${values.temp}°` : '—' },
        { label: t('hosB.spo', 'SpO₂'), value: values.o2 ? `${values.o2}%` : '—' },
      ],
    };
  }, [vitals]);

  const visible = useMemo(() => {
    if (filter === 'all') return appointments;
    if (filter === 'consultations') return appointments;
    return [];
  }, [appointments, filter]);

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        <div className="h-[132px] animate-pulse rounded-tile bg-canvas" />
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 h-[460px] animate-pulse rounded-tile bg-canvas lg:col-span-8" />
          <div className="col-span-12 h-[460px] animate-pulse rounded-tile bg-canvas lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('hosB.theRecordDidNotLoad', 'The record did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <button onClick={() => router.back()} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[14px] font-semibold text-action">
          {t('hosB.goBack', 'Go back')}
        </button>
      </div>
    );
  }

  if (appointments.length === 0) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-8 text-center">
        <p className="text-[14px] font-semibold text-ink">{t('hosB.noAppointmentsWithThisPatient', 'No appointments with this patient.')}</p>
        <p className="mx-auto mt-1 max-w-[46ch] text-[14px] leading-relaxed text-muted">
          {t('hosB.theRecordIsBuiltFrom', 'The record is built from your own consultations. A patient appears here once they are booked with you or you have seen them.')}
        </p>
        <Link href="/hospital/doctor/patient" className="mt-3 inline-block rounded-control border border-rule px-3 py-1.5 text-[14px] font-semibold text-action">
          {t('hosB.backToPatients', 'Back to patients')}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* identity band + facts strip */}
      <section className="rounded-tile border border-rule bg-tile p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => router.back()} aria-label={t('hosB.back', 'Back')} className="rounded-control border border-rule p-2 text-muted hover:text-ink">
              <ArrowLeftIcon className="h-4 w-4" aria-hidden />
            </button>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-wash text-[14px] font-semibold text-action">
              {patient?.firstName?.charAt(0) ?? '?'}
              {patient?.lastName?.charAt(0) ?? ''}
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-display text-[25px] leading-tight tracking-[-0.02em] text-ink">{name}</h1>
              <p className="mt-0.5 text-[12px] text-muted">
                {mrn ?? patient?.mrn ? '' : t('hosB.ref', 'Ref ')}{patientRef(patientId, mrn ?? patient?.mrn)}
                {patient?.phone ? ` · ${patient.phone}` : ''}
                {age !== null ? ` · ${age}y` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${admission ? 'bg-action text-white' : 'bg-wash text-action'}`}>
              {admission ? t('hosB.admitted', 'Admitted') : t('hosB.outpatient', 'Outpatient')}
            </span>
            <span className="rounded-control border border-rule px-2.5 py-1 text-[12px] text-muted">
              {latest?.hospital?.name ?? t('hosB.hospital', 'Hospital')}
            </span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-rule pt-3 md:grid-cols-4">
          <Fact label={t('hosB.totalVisits', 'Total visits')} value={String(appointments.length)} />
          <Fact label={t('hosB.lastVisit', 'Last visit')} value={latest?.date ? formatKigaliDate(appointmentInstant(latest)) : '—'} />
          <Fact label={t('hosB.allergies', 'Allergies')} value="Not recorded" muted />
          <Fact label={t('hosB.activeRx', 'Active Rx')} value={`${prescriptions.length} active`} />
        </div>
      </section>

      <div className="grid grid-cols-12 items-stretch gap-3 lg:min-h-[calc(100vh-300px)]">
        {/* record */}
        <section className="col-span-12 flex min-h-[420px] flex-col rounded-tile border border-rule bg-tile lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2 border-b border-rule px-4 py-2.5">
            <p className="font-display text-[14.5px] text-ink">{t('hosB.clinicalTimeline', 'Clinical timeline')}</p>
            <span className="text-[12px] text-muted">
              {t('hosC.consultationsCount', { count: appointments.length, defaultValue_one: '{{count}} consultation', defaultValue_other: '{{count}} consultations' })}
            </span>
            <div className="ml-2 flex items-center gap-1">
              {([
                ['all', `All ${appointments.length}`],
                ['consultations', `${t('hosB.consultations', 'Consultations')} ${appointments.length}`],
                ['prescriptions', `${t('medications.prescriptions', 'Prescriptions')} ${prescriptions.length}`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`rounded-full border px-2.5 py-1 text-[12px] ${
                    filter === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Link href="/hospital/doctor/consultations" className="ml-auto text-[12px] font-semibold text-action">
              {t('hosB.openConsultations', 'Open consultations →')}
            </Link>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-3">
            {filter === 'prescriptions' ? (
              prescriptions.length === 0 ? (
                <p className="py-8 text-center text-[14px] leading-relaxed text-muted">
                  {t('hosB.noPrescriptionsRecordedForThis', 'No prescriptions recorded for this patient.')}
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {prescriptions.map((prescription) => (
                    <div key={prescription.id} className="rounded-control border border-rule px-3 py-2">
                      <div className="flex items-baseline justify-between">
                        <p className="text-[14px] font-semibold text-ink">#{prescription.id.slice(-6).toUpperCase()}</p>
                        <span className="rounded-full bg-canvas px-2 py-0.5 text-[12px] font-semibold text-muted">
                          {statusLabel(t, prescription.status)}
                        </span>
                      </div>
                      <p className="text-[12px] text-muted">{monthYear(prescription.createdAt)}</p>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="flex flex-col gap-2.5">
                {visible.map((appointment) => (
                  <article key={appointment.id} className="rounded-control border border-rule px-3.5 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="text-[12px] font-semibold text-ink">
                          {formatKigaliDate(appointmentInstant(appointment))}
                        </span>
                        <span className="text-[12px] text-muted">{appointment.doctor?.specialization ?? t('hosB.general', 'General')}</span>
                      </div>
                      <span className="rounded-full bg-wash px-2 py-0.5 text-[12px] font-semibold text-action">
                        {statusLabel(t, appointment.status)}
                      </span>
                    </div>

                    <p className="mt-1 text-[14px] font-semibold text-ink">{appointment.reason ?? t('hosB.consultation', 'Consultation')}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                      {appointment.diagnosisSummary ??
                        t('hosB.noDiagnosisWasRecordedFor', 'No diagnosis was recorded for this visit. The clinician’s note is the source of record.')}
                      {appointment.doctorRecommendations ? ` ${appointment.doctorRecommendations}` : ''}
                    </p>

                    <div className="mt-2 flex items-center justify-between border-t border-rule pt-2">
                      <span className="text-[12px] text-muted">
                        {t('hosB.clinicianDrVHuman', { defaultValue: 'Clinician: Dr. {{v}} · {{human}}', v: [appointment.doctor?.firstName, appointment.doctor?.lastName].filter(Boolean).join(' ') || t('hosC.notRecordedLc', 'not recorded'), human: visitTypeLabel(t, appointment.type ?? 'IN_PERSON') })}
                      </span>
                      <Link href="/hospital/doctor/consultations" className="text-[12px] font-semibold text-action">
                        {t('hosB.viewNote', 'View note')}
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          <footer className="flex items-center justify-between border-t border-rule px-4 py-2 text-[12px] text-muted">
            <span>{t('hosB.endOfClinicalHistoryNew', 'End of clinical history · new visits appear chronologically above')}</span>
            <span>
              {t('hosB.vOfV2Shown', { defaultValue: '{{v}} of {{v2}} shown', v: filter === 'prescriptions' ? prescriptions.length : visible.length, v2: filter === 'prescriptions' ? prescriptions.length : appointments.length })}
            </span>
          </footer>
        </section>

        {/* rail */}
        <aside className="col-span-12 flex min-h-[420px] flex-col gap-3 lg:col-span-4">
          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosB.latestVitals', 'Latest vitals')}</p>
              <span className="text-[12px] text-muted">{latestVitals ? monthYear(latestVitals.recordedAt) : t('hosB.noneRecorded', 'None recorded')}</span>
            </div>

            {latestVitals ? (
              <>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {latestVitals.cards.map((card) => (
                    <div key={card.label} className="rounded-control border border-rule px-2.5 py-1.5">
                      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{card.label}</p>
                      <p className="text-[14px] font-semibold tabular-nums text-ink">{card.value}</p>
                    </div>
                  ))}
                </div>
                <Link href="/hospital/nurse/vitals" className="mt-2 inline-block text-[12px] font-semibold text-action">
                  {t('hosB.recordTriageVitals', 'Record triage vitals →')}
                </Link>
              </>
            ) : (
              <>
                <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                  {t('hosB.noVitalsRecordedYetReadings', 'No vitals recorded yet. Readings appear here once the patient is triaged or admitted and a nurse logs them.')}
                </p>
                <Link href="/hospital/nurse/vitals" className="mt-2 inline-block text-[12px] font-semibold text-action">
                  {t('hosB.recordTriageVitals', 'Record triage vitals →')}
                </Link>
              </>
            )}
          </section>

          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosB.admission', 'Admission')}</p>
              <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${admission ? 'bg-wash text-action' : 'bg-canvas text-muted'}`}>
                {admission ? statusLabel(t, admission.status ?? 'ADMITTED') : t('hosB.notAdmitted', 'Not admitted')}
              </span>
            </div>
            {admission ? (
              <div className="mt-1.5 flex flex-col gap-1 text-[12px]">
                <Row label={t('hosB.ward', 'Ward')} value={admission.wardName ?? '—'} />
                <Row label={t('hosB.bed', 'Bed')} value={admission.bedNumber ?? '—'} />
                <Row label={t('hosB.reason', 'Reason')} value={admission.reason ?? '—'} />
                <Row label={t('hosB.since', 'Since')} value={monthYear(admission.admittedAt)} />
              </div>
            ) : (
              <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
                {t('hosB.thisPatientHasNoActive', { defaultValue: 'This patient has no active inpatient admission at {{v}}.', v: latest?.hospital?.name ?? t('hosA.thisHospital', 'this hospital') })}
              </p>
            )}
          </section>

          <section className="rounded-tile border border-rule bg-tile p-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosB.lastConsultation', 'Last consultation')}</p>
            <p className="mt-1 text-[14px] font-semibold text-ink">{latest?.reason ?? t('hosB.noReasonRecorded', 'No reason recorded')}</p>
            <p className="mt-0.5 text-[12px] text-muted">
              {t('hosB.monthyearDrV', { defaultValue: '{{monthYear}} · Dr. {{v}}', monthYear: monthYear(latest?.date), v: [latest?.doctor?.firstName, latest?.doctor?.lastName].filter(Boolean).join(' ') || t('hosC.notRecordedLc', 'not recorded') })}
            </p>
            <Link
              href="/hospital/doctor/consultations"
              className="mt-2 block rounded-control bg-action px-3 py-1.5 text-center text-[14px] font-semibold text-white"
            >
              {t('hosB.startConsultation', 'Start consultation')}
            </Link>
          </section>

          <div className="mt-auto border-t border-rule pt-3">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosB.careCoordination', 'Care coordination')}</p>
            <div className="mt-1.5 flex flex-col gap-1 text-[12px]">
              <Row label={t('hosB.primaryUnit', 'Primary unit')} value={latest?.doctor?.specialization ?? t('hosB.general', 'General')} />
              <Row
                label={t('hosB.attending', 'Attending')}
                value={t('hosC.drV', { defaultValue: 'Dr. {{v}}', v: [latest?.doctor?.firstName, latest?.doctor?.lastName].filter(Boolean).join(' ') || t('hosC.notAssignedLc', 'not assigned') })}
              />
              <Row label={t('hosB.hospital', 'Hospital')} value={latest?.hospital?.name ?? '—'} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Fact({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className={`mt-0.5 truncate text-[14px] font-semibold ${muted ? 'text-muted' : 'text-ink'}`}>{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <span className="text-muted">{label}</span>
      <span className="truncate text-right text-ink">{value}</span>
    </div>
  );
}
