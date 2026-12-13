// src/app/hospital/nurse/patients/page.tsx

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { useHospitalId } from '@/lib/hospital';

/**
 * Ward — the nurse's admitted patients, list plus one record.
 *
 * The record is built from /inpatient/admissions and its vitals. Where the
 * database has no reading the page says so; nothing is synthesised.
 */

interface Admission {
  id: string;
  patientId: string;
  wardName?: string | null;
  bedNumber?: string | null;
  reason?: string;
  status?: string;
  admittedAt?: string;
  notes?: string | null;
  patient?: { id?: string; firstName?: string; lastName?: string; phone?: string; mrn?: string; gender?: string; dateOfBirth?: string } | null;
  doctor?: { firstName?: string; lastName?: string; specialization?: string } | null;
}

interface Vitals {
  id: string;
  recordedAt?: string;
  readings?: { name: string; value: string }[];
  nurseNotes?: string | null;
  nurse?: { firstName?: string; lastName?: string } | null;
}

const human = (value?: string) => (value ?? '').toLowerCase().replace(/_/g, ' ');
const nameOf = (admission: Admission) =>
  [admission.patient?.firstName, admission.patient?.lastName].filter(Boolean).join(' ') || 'Unnamed patient';

const daysSince = (iso?: string) => (iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)) : null);

const reading = (vitals: Vitals | undefined, needles: string[]) =>
  vitals?.readings?.find((row) => needles.some((needle) => (row.name ?? '').toLowerCase().includes(needle)))?.value;

export default function WardPage() {
  const hospitalId = useHospitalId();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [vitals, setVitals] = useState<Vitals[]>([]);
  const [vitalsLoading, setVitalsLoading] = useState(false);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const res = await api.get(`/inpatient/admissions?hospitalId=${hospitalId}&status=ACTIVE`, { signal });
      const rows: Admission[] = Array.isArray(res.data) ? res.data : ((res.data as { data?: Admission[] })?.data ?? []);
      return { admissions: rows };
    },
    [hospitalId],
  );

  const { data, loading, error, refetch } = useFetch(load, []);
  const admissions = useMemo(() => data?.admissions ?? [], [data]);

  useEffect(() => {
    if (!selected && admissions.length > 0) setSelected(admissions[0].id);
  }, [admissions, selected]);

  const active = admissions.find((admission) => admission.id === selected) ?? null;

  useEffect(() => {
    if (!active) {
      setVitals([]);
      return;
    }
    const controller = new AbortController();
    setVitalsLoading(true);
    api
      .get(`/inpatient/admissions/${active.id}/vitals`, { signal: controller.signal })
      .then((res) => {
        const rows: Vitals[] = Array.isArray(res.data) ? res.data : ((res.data as { data?: Vitals[] })?.data ?? []);
        setVitals([...rows].sort((a, b) => new Date(b.recordedAt ?? 0).getTime() - new Date(a.recordedAt ?? 0).getTime()));
      })
      .catch(() => setVitals([]))
      .finally(() => setVitalsLoading(false));
    return () => controller.abort();
  }, [active]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return admissions;
    return admissions.filter((admission) =>
      [nameOf(admission), admission.wardName, admission.bedNumber, admission.patient?.mrn]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [admissions, search]);

  const latest = vitals[0];
  const notes = vitals.filter((row) => row.nurseNotes);

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">The ward did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">Ward</h1>
          <span className="text-[11px] text-muted">
            {admissions.length} admitted · {new Set(admissions.map((a) => a.wardName ?? 'Unassigned')).size} wards
          </span>
        </div>
        <div className="flex items-center gap-2">
          <label className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Patient, bed or ward…"
              className="w-[190px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
            />
          </label>
          <Link href="/hospital/nurse/vitals" className="rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white">
            Record vitals
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-12 items-stretch gap-3 lg:min-h-[calc(100vh-236px)]">
        {/* list */}
        <section className="col-span-12 flex flex-col rounded-tile border border-rule bg-tile lg:col-span-4">
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2.5">
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Admitted patients</p>
            <span className="text-[10px] text-muted">{visible.length}</span>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex flex-col gap-2 p-3">
                {[0, 1, 2, 3].map((key) => (
                  <div key={key} className="h-14 animate-pulse rounded-control bg-canvas" />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <div className="p-4">
                <p className="text-[11.5px] font-semibold text-ink">No patients on the ward.</p>
                <p className="mt-1 text-[10.5px] leading-relaxed text-muted">
                  Admissions appear here once a clinician admits a patient at this hospital.
                </p>
              </div>
            ) : (
              visible.map((admission) => {
                const isActive = admission.id === active?.id;
                return (
                  <button
                    key={admission.id}
                    onClick={() => setSelected(admission.id)}
                    className={`flex w-full items-start gap-2 border-b border-rule px-3 py-2 text-left last:border-b-0 ${
                      isActive ? 'bg-wash' : 'hover:bg-canvas'
                    }`}
                  >
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-control bg-tile text-[8px] font-semibold text-action ring-1 ring-rule">
                      {admission.bedNumber ?? '—'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-semibold text-ink">{nameOf(admission)}</span>
                      <span className="block truncate text-[9.5px] text-muted">
                        {admission.wardName ?? 'Unassigned'} · day {daysSince(admission.admittedAt) ?? 0}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>

          <footer className="flex items-center justify-between border-t border-rule px-3 py-2 text-[10px] text-muted">
            <span>Active admissions only</span>
            <span>{visible.length} of {admissions.length}</span>
          </footer>
        </section>

        {/* record */}
        <section className="col-span-12 flex flex-col rounded-tile border border-rule bg-tile lg:col-span-8">
          {active ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-rule px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-display text-[18px] leading-tight text-ink">{nameOf(active)}</p>
                  <p className="text-[10.5px] text-muted">
                    {[
                      active.patient?.mrn ? `MRN ${active.patient.mrn}` : `Ref ${active.id.slice(-6).toUpperCase()}`,
                      active.wardName ?? 'Unassigned ward',
                      active.bedNumber ? `bed ${active.bedNumber}` : null,
                      active.patient?.phone ?? null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-wash px-2 py-0.5 text-[9px] font-semibold text-action">{human(active.status ?? 'active')}</span>
                  <Link href={`/hospital/doctor/patient/${active.patientId}`} className="text-[10.5px] font-semibold text-action">
                    Full record →
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-b border-rule px-4 py-3 md:grid-cols-4">
                <Fact label="Admitted" value={active.admittedAt ? new Date(active.admittedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'} />
                <Fact label="Day" value={String((daysSince(active.admittedAt) ?? 0) + 1)} />
                <Fact
                  label="Attending"
                  value={
                    active.doctor?.firstName
                      ? `Dr. ${[active.doctor.firstName, active.doctor.lastName].filter(Boolean).join(' ')}`
                      : 'Not assigned'
                  }
                />
                <Fact label="Reason" value={active.reason ?? '—'} />
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-3">
                <div className="flex items-baseline justify-between">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Latest vitals</p>
                  <span className="text-[10px] text-muted">
                    {latest?.recordedAt
                      ? new Date(latest.recordedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                      : 'none recorded'}
                  </span>
                </div>

                {latest ? (
                  <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
                    <VitalCard label="Blood pressure" value={reading(latest, ['blood', 'pressure', 'bp']) ?? '—'} unit="mmHg" />
                    <VitalCard label="Heart rate" value={reading(latest, ['heart', 'pulse']) ?? '—'} unit="bpm" />
                    <VitalCard label="Temperature" value={reading(latest, ['temp']) ?? '—'} unit="°C" />
                    <VitalCard label="Oxygen" value={reading(latest, ['oxygen', 'spo', 'o2']) ?? '—'} unit="%" />
                  </div>
                ) : (
                  <p className="mt-2 rounded-control border border-dashed border-rule px-3 py-3 text-[11px] leading-relaxed text-muted">
                    No vitals recorded for this admission yet. Record a reading and it appears here with its time and nurse.
                  </p>
                )}

                <div className="mt-4">
                  <div className="flex items-baseline justify-between">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Vitals history</p>
                    <span className="text-[10px] text-muted">{vitals.length} readings</span>
                  </div>

                  {vitalsLoading ? (
                    <div className="mt-2 h-16 animate-pulse rounded-control bg-canvas" />
                  ) : vitals.length === 0 ? (
                    <p className="mt-2 text-[11px] text-muted">Nothing recorded yet.</p>
                  ) : (
                    <div className="mt-2 overflow-hidden rounded-control border border-rule">
                      <table className="w-full">
                        <thead>
                          <tr className="bg-canvas text-left text-[8.5px] uppercase tracking-[0.12em] text-muted">
                            <th className="px-2.5 py-1.5 font-semibold">Taken</th>
                            <th className="px-2.5 py-1.5 font-semibold">Readings</th>
                            <th className="px-2.5 py-1.5 font-semibold">Nurse</th>
                          </tr>
                        </thead>
                        <tbody>
                          {vitals.map((row) => (
                            <tr key={row.id} className="border-t border-rule text-[10.5px]">
                              <td className="whitespace-nowrap px-2.5 py-1.5 text-muted">
                                {row.recordedAt
                                  ? new Date(row.recordedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                                  : '—'}
                              </td>
                              <td className="px-2.5 py-1.5 text-ink">
                                {(row.readings ?? []).map((item) => `${item.value}`).join(' · ') || '—'}
                              </td>
                              <td className="px-2.5 py-1.5 text-muted">
                                {[row.nurse?.firstName, row.nurse?.lastName].filter(Boolean).join(' ') || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="mt-4">
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Nursing notes</p>
                  {notes.length === 0 ? (
                    <p className="mt-1 text-[11px] text-muted">No notes were left with the readings.</p>
                  ) : (
                    <ul className="mt-1.5 flex flex-col gap-1.5">
                      {notes.map((row) => (
                        <li key={row.id} className="rounded-control border border-rule px-2.5 py-1.5">
                          <p className="text-[11px] leading-relaxed text-ink">{row.nurseNotes}</p>
                          <p className="mt-0.5 text-[9px] text-muted">
                            {[
                              row.recordedAt
                                ? new Date(row.recordedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                                : null,
                              [row.nurse?.firstName, row.nurse?.lastName].filter(Boolean).join(' ') || null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {active.notes && (
                  <div className="mt-4">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Admission notes</p>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-ink">{active.notes}</p>
                  </div>
                )}
              </div>

              <footer className="flex items-center justify-between border-t border-rule px-4 py-2 text-[10px] text-muted">
                <span>Newest reading first · taken by ward nursing staff</span>
                <Link href="/hospital/nurse/vitals" className="font-semibold text-action">
                  Record a reading →
                </Link>
              </footer>
            </>
          ) : (
            <div className="grid flex-1 place-items-center p-8">
              <p className="max-w-[46ch] text-center text-[11.5px] leading-relaxed text-muted">
                Select an admitted patient to see their bed, attending clinician and vitals history.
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
      <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[11.5px] font-semibold text-ink">{value}</p>
    </div>
  );
}

function VitalCard({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-control border border-rule px-2.5 py-2">
      <p className="text-[8px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-ink">
        {value}
        {value !== '—' && <span className="ml-0.5 text-[9px] font-normal text-muted">{unit}</span>}
      </p>
    </div>
  );
}
