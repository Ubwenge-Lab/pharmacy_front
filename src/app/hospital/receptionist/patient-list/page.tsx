// src/app/hospital/receptionist/patient-list/page.tsx

'use client';

import { useCallback, useMemo, useState } from 'react';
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
 * Patient directory: the receptionist's table plus a drawer where one person
 * is read in full. Registration is a separate route, not a mode of this page.
 */

interface Patient {
  id: string;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  dateOfBirth?: string | null;
  gender?: string | null;
  address?: string | null;
  nationalId?: string | null;
  insuranceProvider?: string | null;
  insurancePolicy?: string | null;
  insuranceCoverage?: number | null;
  mrn?: string | null;
  hospitalMrn?: string | null;
  registeredAt?: string | null;
  createdAt?: string;
  user?: { email?: string } | null;
}

const NOT_RECORDED = 'Not recorded';

const fullName = (p: Patient) => [p.firstName, p.lastName].filter(Boolean).join(' ') || 'Unnamed patient';
const initials = (p: Patient) => `${p.firstName?.charAt(0) ?? '?'}${p.lastName?.charAt(0) ?? ''}`.toUpperCase();

const ageOf = (p: Patient) => {
  if (!p.dateOfBirth) return null;
  const t = new Date(p.dateOfBirth).getTime();
  return Number.isNaN(t) ? null : Math.max(0, Math.floor((Date.now() - t) / (365.25 * 24 * 3600 * 1000)));
};

const shortDate = (iso?: string | null) => {
  if (!iso) return NOT_RECORDED;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? NOT_RECORDED : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const mrnOf = (p: Patient) => p.mrn ?? p.hospitalMrn ?? null;

// Insurers are acronyms (RSSB, MMI) or names (Radiant); lowercasing both reads like a typo.
const ACRONYMS = new Set(['RSSB', 'MMI', 'RAMA', 'CBHI', 'UAP', 'RSSB/RAMA']);
const insurer = (value: string) =>
  ACRONYMS.has(value.toUpperCase()) ? value.toUpperCase() : value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

export default function PatientDirectoryPage() {
  const hospitalId = useHospitalId();
  const [search, setSearch] = useState('');
  const [cover, setCover] = useState<'all' | 'insured' | 'uninsured'>('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(
    async (signal: AbortSignal) => {
      if (!hospitalId) return [] as Patient[];
      const res = await api.get(`/hospitals/${hospitalId}/patients`, { signal });
      return unwrapData<Patient>(res.data);
    },
    [hospitalId],
  );

  const { data, loading, error, refetch } = useFetch<Patient[]>(load, [hospitalId]);
  const patients = useMemo(() => data ?? [], [data]);

  const insuredCount = patients.filter((p) => Boolean(p.insuranceProvider)).length;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return patients
      .filter((p) => (cover === 'all' ? true : cover === 'insured' ? Boolean(p.insuranceProvider) : !p.insuranceProvider))
      .filter((p) =>
        q
          ? [fullName(p), p.phone, p.mrn, p.hospitalMrn, p.nationalId, p.user?.email]
              .filter(Boolean)
              .some((v) => String(v).toLowerCase().includes(q))
          : true,
      )
      .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  }, [patients, cover, search]);

  const active = patients.find((p) => p.id === activeId) ?? null;

  const columns: Column<Patient>[] = [
    {
      key: 'name',
      header: 'Patient',
      sortValue: fullName,
      cell: (p) => (
        <span className="flex items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-wash text-[8.5px] font-semibold text-action">{initials(p)}</span>
          <span className="min-w-0">
            <span className="block truncate text-[11.5px] font-semibold text-ink">{fullName(p)}</span>
            <span className="block truncate text-[9.5px] text-muted">{mrnOf(p) ? `MRN ${mrnOf(p)}` : `Ref ${p.id.slice(-6).toUpperCase()}`}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      width: '150px',
      cell: (p) => (
        <span className="block">
          <span className="block text-[11px] tabular-nums text-ink">{p.phone ?? NOT_RECORDED}</span>
          <span className="block truncate text-[9.5px] text-muted">{p.user?.email ?? 'No email'}</span>
        </span>
      ),
    },
    {
      key: 'insurance',
      header: 'Cover',
      width: '150px',
      sortValue: (p) => p.insuranceProvider ?? '',
      cell: (p) =>
        p.insuranceProvider ? (
          <span className="block">
            <span className="block text-[11px] text-ink">{insurer(p.insuranceProvider)}</span>
            <span className="block text-[9.5px] text-muted">{p.insuranceCoverage ? `${p.insuranceCoverage}% covered` : 'Cover not recorded'}</span>
          </span>
        ) : (
          <Pill tone="muted">Self-pay</Pill>
        ),
    },
    {
      key: 'registered',
      header: 'Registered',
      width: '112px',
      numeric: true,
      sortValue: (p) => p.registeredAt ?? p.createdAt ?? '',
      cell: (p) => <span className="text-[10.5px] text-muted">{shortDate(p.registeredAt ?? p.createdAt)}</span>,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow="Reception - directory"
        title="Patients"
        lede="Everyone registered at this hospital. Select a row to read the full record and book an appointment."
        facts={[
          { label: 'Registered', value: loading ? '-' : String(patients.length) },
          { label: 'Insured', value: loading ? '-' : String(insuredCount) },
          { label: 'Self-pay', value: loading ? '-' : String(patients.length - insuredCount) },
        ]}
        actions={<Link href="/hospital/receptionist/patient-registration" className={btnPrimary}>Register patient</Link>}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-start">
        <Panel className="min-w-0 flex-1 overflow-hidden p-0">
          <div className="flex flex-wrap items-end gap-3 border-b border-rule p-3">
            <div className="w-full sm:w-64">
              <label htmlFor="pl-search" className={label}>Search</label>
              <input id="pl-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, phone, MRN or ID" className={field} />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                ['all', `All ${patients.length}`],
                ['insured', `Insured ${insuredCount}`],
                ['uninsured', `Self-pay ${patients.length - insuredCount}`],
              ] as const).map(([key, text]) => (
                <button
                  key={key}
                  onClick={() => setCover(key)}
                  aria-pressed={cover === key}
                  className={`min-h-[44px] rounded-full border px-3 text-[10.5px] sm:min-h-8 ${
                    cover === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:bg-canvas'
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>

          {error ? (
            <div className="px-3 py-8 text-center">
              <p className="text-[11.5px] text-ink">The directory did not load.</p>
              <button onClick={refetch} className={`${btnGhost} mt-2`}>Try again</button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <DataTable
                columns={columns}
                rows={visible}
                rowKey={(p) => p.id}
                loading={loading}
                onRowClick={(p) => setActiveId(p.id)}
                activeKey={activeId ?? undefined}
                emptyTitle={patients.length === 0 ? 'No patients registered yet.' : 'No patients match.'}
                emptyBody={patients.length === 0 ? 'Register the first patient to start the directory.' : 'Clear the search or the cover filter to see the full directory.'}
              />
            </div>
          )}
          <div className="border-t border-rule px-3 py-2">
            <ListFooter noun="patients" shown={visible.length} total={patients.length} />
          </div>
        </Panel>

        <SlideOver
          open={!!active}
          onClose={() => setActiveId(null)}
          label="Patient record"
          title={active ? fullName(active) : ''}
          subtitle={active ? (mrnOf(active) ? `MRN ${mrnOf(active)}` : `Ref ${active.id.slice(-6).toUpperCase()}`) : undefined}
          footer={
            <div className="flex flex-col gap-2">
              <Link href="/hospital/receptionist/appointment-list" className={btnPrimary}>Book an appointment</Link>
              <Link href="/hospital/receptionist/patient-registration" className={btnGhost}>Register a relative</Link>
              <button onClick={() => setActiveId(null)} className={btnGhost}>Close</button>
            </div>
          }
        >
          {active && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-wash text-[11px] font-semibold text-action">{initials(active)}</span>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold text-ink">{fullName(active)}</p>
                  <p className="truncate text-[10px] text-muted">{active.user?.email ?? 'No email on file'}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 border-t border-rule pt-3">
                <Field text="Phone" value={active.phone ?? NOT_RECORDED} />
                <Field text="Age / sex" value={ageOf(active) !== null || active.gender ? `${ageOf(active) !== null ? `${ageOf(active)}y` : NOT_RECORDED}${active.gender ? ` - ${active.gender.toLowerCase()}` : ''}` : NOT_RECORDED} />
                <Field text="National ID" value={active.nationalId ?? NOT_RECORDED} />
                <Field text="Registered" value={shortDate(active.registeredAt ?? active.createdAt)} />
              </div>

              <div className="border-t border-rule pt-3">
                <p className={label}>Address</p>
                <p className="mt-1 text-[11px] leading-relaxed text-ink">{active.address ?? 'No address on file.'}</p>
              </div>

              <div className="border-t border-rule pt-3">
                <p className={label}>Insurance</p>
                {active.insuranceProvider ? (
                  <div className="mt-1 flex flex-col gap-1">
                    <Row text="Provider" value={insurer(active.insuranceProvider)} />
                    <Row text="Policy" value={active.insurancePolicy ?? NOT_RECORDED} />
                    <Row text="Coverage" value={active.insuranceCoverage != null ? `${active.insuranceCoverage}%` : NOT_RECORDED} />
                  </div>
                ) : (
                  <p className="mt-1 text-[11px] text-muted">Self-pay. No insurer on file.</p>
                )}
              </div>

              <p className="border-t border-rule pt-3 text-[9.5px] leading-relaxed text-muted">
                The directory is read-only. Edits to a registration are handled by hospital administration.
              </p>
            </div>
          )}
        </SlideOver>
      </div>
    </div>
  );
}

function Field({ text, value }: { text: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className={label}>{text}</p>
      <p className="mt-0.5 truncate text-[11.5px] font-semibold text-ink">{value}</p>
    </div>
  );
}

function Row({ text, value }: { text: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-[11px]">
      <span className="text-muted">{text}</span>
      <span className="truncate text-right text-ink">{value}</span>
    </div>
  );
}
