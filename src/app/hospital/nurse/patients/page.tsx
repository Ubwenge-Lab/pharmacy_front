// src/app/hospital/nurse/patients/page.tsx

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, unwrapData } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { useHospitalId } from '@/lib/hospital';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';
import { Pill, btnGhost, btnPrimary, field, label, ListFooter } from '@/components/hospital/portalKit';

/**
 * Ward: the nurse's admitted patients. The admissions endpoint returns a plain
 * array (all statuses); vitals readings are an array of { name, value, unit }.
 * Every shape is guarded so an unexpected payload shows an empty state, not a crash.
 */

interface Reading { name?: string; value?: unknown; unit?: string }

interface Admission {
  id: string;
  patientId?: string;
  wardName?: string | null;
  bedNumber?: string | null;
  reason?: string;
  status?: string;
  admittedAt?: string;
  notes?: string | null;
  patient?: { id?: string; firstName?: string; lastName?: string } | null;
}

interface Vitals {
  id: string;
  recordedAt?: string;
  readings?: unknown;
  nurseNotes?: string | null;
  nurse?: { firstName?: string; lastName?: string } | null;
}

const nameOf = (a: Admission) =>
  [a.patient?.firstName, a.patient?.lastName].filter(Boolean).join(' ') || 'Unnamed patient';

const daysSince = (iso?: string) => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / 86_400_000));
};

const when = (iso?: string) => {
  if (!iso) return 'Not recorded';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? 'Not recorded'
    : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const readingsOf = (v?: Vitals): Reading[] =>
  Array.isArray(v?.readings) ? (v!.readings as Reading[]).filter((r) => r && typeof r === 'object') : [];

const reading = (v: Vitals | undefined, needles: string[]) => {
  const hit = readingsOf(v).find((r) => needles.some((n) => String(r.name ?? '').toLowerCase().includes(n)));
  return hit?.value != null && hit.value !== '' ? String(hit.value) : undefined;
};

const nurseName = (v: Vitals) => [v.nurse?.firstName, v.nurse?.lastName].filter(Boolean).join(' ') || 'Not recorded';

export default function WardPage() {
  const hospitalId = useHospitalId();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [vitals, setVitals] = useState<Vitals[]>([]);
  const [vitalsLoading, setVitalsLoading] = useState(false);
  const [vitalsError, setVitalsError] = useState(false);

  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!hospitalId) return [] as Admission[];
      const res = await api.get(`/inpatient/admissions?hospitalId=${hospitalId}`, { signal });
      return unwrapData<Admission>(res.data).filter((a) => a && a.id && (a.status ?? 'ACTIVE') === 'ACTIVE');
    },
    [hospitalId],
  );

  const { data, loading, error, refetch } = useFetch<Admission[]>(load, [hospitalId]);
  const admissions = useMemo(() => data ?? [], [data]);

  const active = admissions.find((a) => a.id === selected) ?? null;
  const activeId = active?.id;

  useEffect(() => {
    if (!activeId) {
      setVitals([]);
      return;
    }
    const controller = new AbortController();
    setVitalsLoading(true);
    setVitalsError(false);
    api
      .get(`/inpatient/admissions/${activeId}/vitals`, { signal: controller.signal })
      .then((res) => {
        const rows = unwrapData<Vitals>(res.data);
        setVitals([...rows].sort((a, b) => new Date(b.recordedAt ?? 0).getTime() - new Date(a.recordedAt ?? 0).getTime()));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setVitals([]);
        setVitalsError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setVitalsLoading(false);
      });
    return () => controller.abort();
  }, [activeId]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return admissions;
    return admissions.filter((a) =>
      [nameOf(a), a.wardName, a.bedNumber].filter(Boolean).some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [admissions, search]);

  const wards = new Set(admissions.map((a) => a.wardName || 'Unassigned')).size;
  const latest = vitals[0];
  const notes = vitals.filter((v) => v.nurseNotes);

  const columns: Column<Admission>[] = [
    {
      key: 'patient',
      header: 'Patient',
      sortValue: (a) => nameOf(a).toLowerCase(),
      cell: (a) => (
        <>
          <span className="block truncate text-[12px] font-semibold text-ink">{nameOf(a)}</span>
          <span className="block truncate text-[10px] text-muted">{a.reason || 'Reason not recorded'}</span>
        </>
      ),
    },
    { key: 'ward', header: 'Ward', cell: (a) => <span className="text-ink">{a.wardName || 'Unassigned'}</span> },
    { key: 'bed', header: 'Bed', cell: (a) => <span className="text-ink">{a.bedNumber || 'Not recorded'}</span> },
    {
      key: 'day',
      header: 'Day',
      numeric: true,
      sortValue: (a) => daysSince(a.admittedAt) ?? 0,
      cell: (a) => <span className="text-muted">{daysSince(a.admittedAt) != null ? daysSince(a.admittedAt)! + 1 : '-'}</span>,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow="Nurse - ward"
        title="Ward"
        lede="Patients currently admitted at this hospital. Select one to see their latest vitals and nursing notes."
        facts={[
          { label: 'Admitted', value: loading ? '-' : String(admissions.length) },
          { label: 'Wards', value: loading ? '-' : String(wards) },
          { label: 'Selected', value: active ? nameOf(active) : 'No one selected' },
        ]}
        actions={<Link href="/hospital/nurse/vitals" className={btnPrimary}>Record vitals</Link>}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <Panel className="min-w-0 flex-1 overflow-hidden p-0">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-rule p-3">
            <p className={label}>Admitted patients</p>
            <div className="w-full sm:w-64">
              <label htmlFor="ward-search" className="sr-only">Search the ward</label>
              <input
                id="ward-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Patient, bed or ward"
                className={`${field} mt-0`}
              />
            </div>
          </div>

          {error ? (
            <div className="px-3 py-8 text-center">
              <p className="text-[11.5px] text-ink">The ward did not load.</p>
              <button onClick={refetch} className={`${btnGhost} mt-2`}>Try again</button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <DataTable
                columns={columns}
                rows={visible}
                rowKey={(a) => a.id}
                loading={loading}
                activeKey={active?.id}
                onRowClick={(a) => setSelected(a.id)}
                emptyTitle={search ? 'No admitted patient matches that search.' : 'No patients on the ward.'}
                emptyBody="Admissions appear here once a clinician admits a patient at this hospital."
              />
            </div>
          )}
          <div className="border-t border-rule px-3 py-2">
            <ListFooter noun="admitted patients" shown={visible.length} total={admissions.length} />
          </div>
        </Panel>

        <SlideOver
          open={!!active}
          onClose={() => setSelected(null)}
          label="Admission"
          title={active ? nameOf(active) : ''}
          subtitle={active ? [active.wardName || 'Unassigned ward', active.bedNumber ? `bed ${active.bedNumber}` : null].filter(Boolean).join(' - ') : undefined}
          footer={
            <div className="flex flex-wrap gap-2">
              {active?.patientId && <Link href={`/hospital/doctor/patient/${active.patientId}`} className={btnGhost}>Full record</Link>}
              <button onClick={() => setSelected(null)} className={btnGhost}>Close</button>
            </div>
          }
        >
          {active && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Fact label="Admitted" value={active.admittedAt ? when(active.admittedAt) : 'Not recorded'} />
                <Fact label="Day" value={daysSince(active.admittedAt) != null ? String(daysSince(active.admittedAt)! + 1) : 'Not recorded'} />
                <Fact label="Reason" value={active.reason || 'Not recorded'} />
                <div>
                  <p className={label}>Status</p>
                  <div className="mt-1"><Pill tone="action">Admitted</Pill></div>
                </div>
              </div>

              <div>
                <p className={label}>Latest vitals - {latest ? when(latest.recordedAt) : 'none recorded'}</p>
                {vitalsLoading ? (
                  <div className="mt-2 h-16 animate-pulse rounded-control bg-canvas" />
                ) : vitalsError ? (
                  <p className="mt-2 text-[11px] text-muted">Vitals did not load. Select the patient again to retry.</p>
                ) : latest ? (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Vital text="Blood pressure" value={reading(latest, ['blood', 'pressure', 'bp'])} unit="mmHg" />
                    <Vital text="Heart rate" value={reading(latest, ['heart', 'pulse'])} unit="bpm" />
                    <Vital text="Temperature" value={reading(latest, ['temp'])} unit="C" />
                    <Vital text="Oxygen" value={reading(latest, ['oxygen', 'spo', 'o2'])} unit="%" />
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] leading-relaxed text-muted">No vitals recorded for this admission yet. A reading appears here with its time and nurse.</p>
                )}
              </div>

              {vitals.length > 0 && (
                <div>
                  <p className={label}>History ({vitals.length})</p>
                  <ul className="mt-1.5 divide-y divide-rule rounded-control border border-rule">
                    {vitals.slice(0, 8).map((v) => (
                      <li key={v.id} className="px-2.5 py-1.5">
                        <p className="text-[10.5px] text-ink">
                          {readingsOf(v).map((r) => String(r.value ?? '')).filter(Boolean).join(' / ') || 'No readings'}
                        </p>
                        <p className="text-[9.5px] text-muted">{when(v.recordedAt)} - {nurseName(v)}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className={label}>Nursing notes</p>
                {notes.length === 0 ? (
                  <p className="mt-1 text-[11px] text-muted">No notes were left with the readings.</p>
                ) : (
                  <ul className="mt-1.5 space-y-1.5">
                    {notes.slice(0, 5).map((v) => (
                      <li key={v.id} className="rounded-control border border-rule px-2.5 py-1.5">
                        <p className="text-[11px] leading-relaxed text-ink">{v.nurseNotes}</p>
                        <p className="mt-0.5 text-[9.5px] text-muted">{when(v.recordedAt)} - {nurseName(v)}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {active.notes && (
                <div>
                  <p className={label}>Admission notes</p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-ink">{active.notes}</p>
                </div>
              )}
            </div>
          )}
        </SlideOver>
      </div>
    </div>
  );
}

function Fact({ label: text, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className={label}>{text}</p>
      <p className="mt-0.5 text-[11.5px] font-semibold text-ink">{value}</p>
    </div>
  );
}

function Vital({ text, value, unit }: { text: string; value?: string; unit: string }) {
  return (
    <div className="rounded-control border border-rule px-2.5 py-2">
      <p className={label}>{text}</p>
      <p className="mt-0.5 text-[13px] font-semibold tabular-nums text-ink">
        {value ?? <span className="text-[11px] font-normal text-muted">Not recorded</span>}
        {value && <span className="ml-0.5 text-[9px] font-normal text-muted">{unit}</span>}
      </p>
    </div>
  );
}
