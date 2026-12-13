// src/app/hospital/doctor/patient/[patientId]/page.tsx

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { ResponsiveContainer, LineChart, Line, XAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { unwrapData } from '@/lib/api';

/**
 * Patient record — family D.
 *
 * One patient, read as a record rather than a dashboard:
 *   identity band · clinical timeline (left) · vitals and admission (right).
 *
 * The previous version carried mock vitals and mock appointments as a dev
 * fallback, which meant the page could show a patient's numbers when no data
 * existed. Those are gone: if the doctor has no appointments with this patient,
 * the page says so.
 */

interface PatientAppointment {
  id: string;
  date: string;
  status: string;
  reason?: string | null;
  diagnosisSummary?: string | null;
  doctorRecommendations?: string | null;
  patientId: string;
  hospitalId: string;
  patient?: { firstName?: string; lastName?: string; phone?: string; mrn?: string; dateOfBirth?: string; gender?: string } | null;
  hospital?: { name?: string } | null;
}

interface VitalReading {
  name: string;
  value: string;
  unit?: string;
}

interface VitalRecord {
  id: string;
  recordedAt?: string;
  nurseNotes?: string;
  readings?: VitalReading[];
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

function parseReadings(readings: VitalReading[] = []) {
  const values: Record<string, string> = {};
  readings.forEach((reading) => {
    const name = (reading.name ?? '').toLowerCase();
    if (name.includes('blood') || name.includes('pressure') || name.includes('bp')) values.bp = reading.value;
    else if (name.includes('heart') || name.includes('pulse')) values.hr = reading.value;
    else if (name.includes('temp')) values.temp = reading.value;
    else if (name.includes('oxygen') || name.includes('spo') || name.includes('o2')) values.o2 = reading.value;
    else if (name.includes('resp')) values.resp = reading.value;
    else if (name.includes('weight')) values.weight = reading.value;
  });
  return values;
}

function statusOf(key: string, value: number | null) {
  if (value === null || Number.isNaN(value)) return { label: '—', tone: 'muted' as const };
  let normal = true;
  if (key === 'bpSys') normal = value >= 90 && value <= 140;
  else if (key === 'hr') normal = value >= 60 && value <= 100;
  else if (key === 'temp') normal = value >= 36 && value <= 37.5;
  else if (key === 'o2') normal = value >= 95;
  return normal ? { label: 'normal', tone: 'ok' as const } : { label: 'check', tone: 'al' as const };
}

const TONE_CLASS: Record<string, string> = {
  ok: 'bg-wash text-action',
  al: 'bg-accent-wash text-accent',
  muted: 'bg-canvas text-muted',
};

const human = (value?: string) => (value ?? '').toLowerCase().replace(/_/g, ' ');

export default function PatientRecordPage() {
  const params = useParams();
  const router = useRouter();
  const patientId = params.patientId as string;

  const [appointments, setAppointments] = useState<PatientAppointment[]>([]);
  const [vitals, setVitals] = useState<VitalRecord[]>([]);
  const [admission, setAdmission] = useState<Admission | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const apptRes = await api.get('/appointments', { signal });
      const mine = unwrapData<PatientAppointment>(apptRes.data)
        .filter((appointment) => appointment.patientId === patientId)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

      setAppointments(mine);
      if (mine.length === 0) {
        setLoading(false);
        return;
      }

      const hospitalId = mine[0].hospitalId;
      const admissionsRes = await api
        .get(`/inpatient/admissions?hospitalId=${hospitalId}`, { signal })
        .catch(() => ({ data: [] }));
      const admissions: Admission[] = Array.isArray(admissionsRes.data)
        ? admissionsRes.data
        : Array.isArray((admissionsRes.data as { data?: Admission[] })?.data)
          ? (admissionsRes.data as { data: Admission[] }).data
          : [];

      const current = admissions.find((row) => row.patient?.id === patientId || row.patientId === patientId) ?? null;
      setAdmission(current);
      if (!current) {
        setVitals([]);
        setLoading(false);
        return;
      }

      const vitalsRes = await api.get(`/inpatient/admissions/${current.id}/vitals`, { signal }).catch(() => ({ data: [] }));
      const records: VitalRecord[] = Array.isArray(vitalsRes.data)
        ? vitalsRes.data
        : Array.isArray((vitalsRes.data as { data?: VitalRecord[] })?.data)
          ? (vitalsRes.data as { data: VitalRecord[] }).data
          : [];
      setVitals([...records].sort((a, b) => new Date(a.recordedAt ?? 0).getTime() - new Date(b.recordedAt ?? 0).getTime()));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'The record could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const patient = appointments[0]?.patient;
  const hospital = appointments[0]?.hospital;
  const latest = appointments[0];

  const name = [patient?.firstName, patient?.lastName].filter(Boolean).join(' ') || 'Patient';
  const age = patient?.dateOfBirth
    ? Math.max(0, Math.floor((Date.now() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 3600 * 1000)))
    : null;

  const latestVitals = useMemo(() => {
    const record = vitals[vitals.length - 1];
    if (!record) return null;
    const values = parseReadings(record.readings);
    const bp = values.bp?.split('/') ?? [];
    return {
      recordedAt: record.recordedAt,
      nurse: [record.nurse?.firstName, record.nurse?.lastName].filter(Boolean).join(' '),
      cards: [
        { key: 'bpSys', label: 'Blood pressure', display: values.bp ? `${values.bp} mmHg` : '—', value: bp[0] ? Number(bp[0]) : null },
        { key: 'hr', label: 'Heart rate', display: values.hr ? `${values.hr} bpm` : '—', value: values.hr ? Number(values.hr) : null },
        { key: 'temp', label: 'Temperature', display: values.temp ? `${values.temp} °C` : '—', value: values.temp ? Number(values.temp) : null },
        { key: 'o2', label: 'Oxygen', display: values.o2 ? `${values.o2}%` : '—', value: values.o2 ? Number(values.o2) : null },
      ],
    };
  }, [vitals]);

  const chart = useMemo(
    () =>
      vitals.map((record) => {
        const values = parseReadings(record.readings);
        const bp = values.bp?.split('/') ?? [];
        return {
          label: record.recordedAt
            ? new Date(record.recordedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
            : '—',
          systolic: bp[0] ? Number(bp[0]) : null,
          heart: values.hr ? Number(values.hr) : null,
        };
      }),
    [vitals],
  );

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        <div className="h-20 animate-pulse rounded-tile bg-canvas" />
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 h-[420px] animate-pulse rounded-tile bg-canvas lg:col-span-8" />
          <div className="col-span-12 h-[420px] animate-pulse rounded-tile bg-canvas lg:col-span-4" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">The record did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={() => router.back()} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Go back
        </button>
      </div>
    );
  }

  if (appointments.length === 0) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-8 text-center">
        <p className="text-[13px] font-semibold text-ink">No appointments with this patient.</p>
        <p className="mx-auto mt-1 max-w-[44ch] text-[11.5px] leading-relaxed text-muted">
          The record is built from your own consultations. A patient appears here once you have seen them or they are booked
          with you.
        </p>
        <Link href="/hospital/doctor/patient" className="mt-3 inline-block rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Back to patients
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* identity band */}
      <div className="rounded-tile border border-rule bg-tile px-5 py-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button onClick={() => router.back()} aria-label="Back" className="rounded-control border border-rule p-1.5 text-muted hover:text-ink">
              <ArrowLeftIcon className="h-4 w-4" aria-hidden />
            </button>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-wash text-[12px] font-semibold text-action">
              {(patient?.firstName?.charAt(0) ?? '?')}
              {(patient?.lastName?.charAt(0) ?? '')}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-[21px] leading-tight tracking-[-0.02em] text-ink">{name}</p>
              <p className="mt-0.5 text-[11px] text-muted">
                {[
                  patient?.mrn ? `MRN ${patient.mrn}` : `Ref ${patientId.slice(-6).toUpperCase()}`,
                  age !== null ? `${age}y` : null,
                  patient?.gender ? patient.gender.toLowerCase() : null,
                  patient?.phone ?? null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {admission ? (
              <span className="rounded-full bg-wash px-2.5 py-1 text-[10px] font-semibold text-action">
                Admitted · {admission.wardName ?? 'ward'} {admission.bedNumber ? `· bed ${admission.bedNumber}` : ''}
              </span>
            ) : (
              <span className="rounded-full bg-canvas px-2.5 py-1 text-[10px] font-semibold text-muted">Outpatient</span>
            )}
            <span className="text-[10.5px] text-muted">{hospital?.name ?? 'Hospital'}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 items-start gap-3">
        {/* timeline */}
        <section className="col-span-12 overflow-hidden rounded-tile border border-rule bg-tile lg:col-span-7">
          <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
            <div className="flex items-baseline gap-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">Clinical timeline</span>
              <span className="text-[11px] text-muted">{appointments.length} consultations</span>
            </div>
            <Link href="/hospital/doctor/consultations" className="text-[11px] font-semibold text-action">
              Open consultations
            </Link>
          </div>

          <div className="divide-y divide-rule">
            {appointments.slice(0, 10).map((appointment, index) => (
              <article key={appointment.id} className="px-4 py-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className={`h-1.5 w-1.5 rounded-full ${index === 0 ? 'bg-action' : 'bg-rule'}`} aria-hidden />
                    <p className="text-[11.5px] font-semibold text-ink">
                      {new Date(appointment.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${index === 0 ? 'bg-wash text-action' : 'bg-canvas text-muted'}`}>
                    {human(appointment.status)}
                  </span>
                </div>
                <p className="mt-1 text-[11.5px] text-ink">{appointment.reason ?? 'No reason recorded'}</p>
                {appointment.diagnosisSummary && (
                  <p className="mt-0.5 text-[11px] text-muted">
                    <b className="font-semibold text-ink">Diagnosis:</b> {appointment.diagnosisSummary}
                  </p>
                )}
                {appointment.doctorRecommendations && (
                  <p className="mt-0.5 text-[11px] text-muted">
                    <b className="font-semibold text-ink">Plan:</b> {appointment.doctorRecommendations}
                  </p>
                )}
              </article>
            ))}
          </div>

          {appointments.length > 10 && (
            <p className="border-t border-rule px-4 py-2 text-[10px] text-muted">
              Showing the 10 most recent of {appointments.length}.
            </p>
          )}
        </section>

        {/* vitals + admission */}
        <div className="col-span-12 flex flex-col gap-3 lg:col-span-5">
          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">Latest vitals</p>
              <span className="text-[10px] text-muted">
                {latestVitals?.recordedAt
                  ? new Date(latestVitals.recordedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                  : 'none recorded'}
              </span>
            </div>

            {latestVitals ? (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {latestVitals.cards.map((card) => {
                  const status = statusOf(card.key, card.value);
                  return (
                    <div key={card.key} className="rounded-control border border-rule px-2.5 py-2">
                      <p className="text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">{card.label}</p>
                      <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">{card.display}</p>
                      <span className={`mt-1 inline-block rounded-full px-1.5 py-0.5 text-[8.5px] font-semibold ${TONE_CLASS[status.tone]}`}>
                        {status.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                No vitals recorded. Readings appear here once the patient is admitted and a nurse takes them.
              </p>
            )}

            {latestVitals?.nurse && <p className="mt-2 text-[9.5px] text-muted">Recorded by {latestVitals.nurse}</p>}
          </section>

          {chart.length > 1 && (
            <section className="rounded-tile border border-rule bg-tile p-4">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">Trend</p>
              <div className="mt-2 h-[150px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chart} margin={{ top: 4, right: 6, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke="#EFEADF" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 9, fill: '#5B6670' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: '1px solid #E6E1D6' }} />
                    <Line type="monotone" dataKey="systolic" stroke="var(--color-action)" strokeWidth={1.6} dot={false} name="Systolic" />
                    <Line type="monotone" dataKey="heart" stroke="#C9B37E" strokeWidth={1.6} dot={false} name="Heart rate" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-1 text-[9px] text-muted">Systolic pressure and heart rate, oldest to newest.</p>
            </section>
          )}

          <section className="rounded-tile border border-rule bg-tile p-4">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">Admission</p>
            {admission ? (
              <div className="mt-1.5 flex flex-col gap-1">
                <Row label="Ward" value={admission.wardName ?? '—'} />
                <Row label="Bed" value={admission.bedNumber ?? '—'} />
                <Row label="Reason" value={admission.reason ?? '—'} />
                <Row
                  label="Since"
                  value={admission.admittedAt ? new Date(admission.admittedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'}
                />
                <Row label="State" value={human(admission.status)} />
              </div>
            ) : (
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted">
                Not admitted. This patient has no active admission at this hospital.
              </p>
            )}
          </section>

          <section className="rounded-tile border border-rule bg-tile p-4">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">Last consultation</p>
            <p className="mt-1 text-[11.5px] font-semibold text-ink">{latest?.reason ?? 'No reason recorded'}</p>
            <p className="mt-0.5 text-[11px] text-muted">
              {latest?.date ? new Date(latest.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}
            </p>
            <Link
              href="/hospital/doctor/consultations"
              className="mt-2 inline-block rounded-control bg-action px-3 py-1.5 text-[11px] font-semibold text-white"
            >
              Start consultation
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-[11px]">
      <span className="text-muted">{label}</span>
      <span className="text-right text-ink">{value}</span>
    </div>
  );
}
