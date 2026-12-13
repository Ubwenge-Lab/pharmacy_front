// src/app/hospital/receptionist/patient-list/page.tsx

'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { useHospitalId } from '@/lib/hospital';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';

/**
 * Patient directory — the receptionist's table.
 *
 * Table plus a drawer, the same pattern as finance and staff: the list fills
 * the page height, closes with a footer, and the drawer is where a person is
 * read in full. Registration is a separate route, not a mode inside this one.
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

const fullName = (patient: Patient) =>
  [patient.firstName, patient.lastName].filter(Boolean).join(' ') || 'Unnamed patient';

const initials = (patient: Patient) =>
  `${patient.firstName?.charAt(0) ?? '?'}${patient.lastName?.charAt(0) ?? ''}`.toUpperCase();

const ageOf = (patient: Patient) =>
  patient.dateOfBirth
    ? Math.max(0, Math.floor((Date.now() - new Date(patient.dateOfBirth).getTime()) / (365.25 * 24 * 3600 * 1000)))
    : null;

const shortDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

// Insurers are acronyms (RSSB, MMI) or names (Radiant); lowercasing both makes
// the column read like a typo.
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
      const res = await api.get(`/hospitals/${hospitalId}/patients`, { signal });
      const rows: Patient[] = Array.isArray(res.data) ? res.data : ((res.data as { data?: Patient[] })?.data ?? []);
      return { patients: rows };
    },
    [hospitalId],
  );

  const { data, loading, error, refetch } = useFetch(load, []);
  const patients = data?.patients ?? [];

  const insuredCount = patients.filter((patient) => Boolean(patient.insuranceProvider)).length;

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return patients
      .filter((patient) => (cover === 'all' ? true : cover === 'insured' ? Boolean(patient.insuranceProvider) : !patient.insuranceProvider))
      .filter((patient) =>
        query
          ? [fullName(patient), patient.phone, patient.mrn, patient.hospitalMrn, patient.nationalId, patient.user?.email]
              .filter(Boolean)
              .some((value) => String(value).toLowerCase().includes(query))
          : true,
      )
      .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  }, [patients, cover, search]);

  const active = patients.find((patient) => patient.id === activeId) ?? null;

  const columns: Column<Patient>[] = [
    {
      key: 'name',
      header: 'Patient',
      sortValue: fullName,
      cell: (patient) => (
        <span className="flex items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-wash text-[8.5px] font-semibold text-action">
            {initials(patient)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[11.5px] font-semibold text-ink">{fullName(patient)}</span>
            <span className="block truncate text-[9.5px] text-muted">
              {patient.mrn ?? patient.hospitalMrn ? `MRN ${patient.mrn ?? patient.hospitalMrn}` : `Ref ${patient.id.slice(-6).toUpperCase()}`}
            </span>
          </span>
        </span>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      width: '150px',
      cell: (patient) => (
        <span className="block">
          <span className="block text-[11px] tabular-nums text-ink">{patient.phone ?? '—'}</span>
          <span className="block truncate text-[9.5px] text-muted">{patient.user?.email ?? 'no email'}</span>
        </span>
      ),
    },
    {
      key: 'insurance',
      header: 'Cover',
      width: '150px',
      sortValue: (patient) => patient.insuranceProvider ?? '',
      cell: (patient) =>
        patient.insuranceProvider ? (
          <span className="block">
            <span className="block text-[11px] text-ink">{insurer(patient.insuranceProvider)}</span>
            <span className="block text-[9.5px] text-muted">
              {patient.insuranceCoverage ? `${patient.insuranceCoverage}% covered` : 'cover not recorded'}
            </span>
          </span>
        ) : (
          <span className="rounded-full bg-canvas px-2 py-0.5 text-[9px] font-semibold text-muted">self-pay</span>
        ),
    },
    {
      key: 'registered',
      header: 'Registered',
      width: '112px',
      numeric: true,
      sortValue: (patient) => patient.registeredAt ?? patient.createdAt ?? '',
      cell: (patient) => <span className="text-[10.5px] text-muted">{shortDate(patient.registeredAt ?? patient.createdAt)}</span>,
    },
  ];

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">The directory did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-236px)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">Patients</h1>
          <span className="text-[11px] text-muted">
            {patients.length} registered · {insuredCount} insured
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, phone, MRN…"
              className="w-[210px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
            />
          </label>
          <Link href="/hospital/receptionist/patient-registration" className="rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white">
            + Register patient
          </Link>
        </div>
      </div>

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex items-center gap-1.5 border-b border-rule px-3 py-2">
          {([
            ['all', `All ${patients.length}`],
            ['insured', `Insured ${insuredCount}`],
            ['uninsured', `Self-pay ${patients.length - insuredCount}`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              onClick={() => setCover(key)}
              className={`rounded-full border px-2.5 py-1 text-[10px] ${
                cover === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted'
              }`}
            >
              {label}
            </button>
          ))}
          <span className="ml-auto text-[10px] text-muted">
            Showing {visible.length} of {patients.length}
          </span>
        </div>

        <DataTable
          columns={columns}
          rows={visible}
          rowKey={(patient) => patient.id}
          loading={loading}
          onRowClick={(patient) => setActiveId(patient.id)}
          activeKey={activeId ?? undefined}
          emptyTitle="No patients match."
          emptyBody="Clear the search or the cover filter to see the full directory."
          footer={
            <div className="flex items-center justify-between text-[10px] text-muted">
              <span>Directory of patients registered at this hospital</span>
              <span>{visible.length} rows</span>
            </div>
          }
        />
      </section>

      {active && (
        <SlideOver
          open
          onClose={() => setActiveId(null)}
          label="Patient record"
          title={fullName(active)}
          subtitle={active.mrn ? `MRN ${active.mrn}` : `Ref ${active.id.slice(-6).toUpperCase()}`}
          footer={
            <div className="flex flex-col gap-2">
              <Link
                href="/hospital/receptionist/appointment-list"
                className="rounded-control bg-action px-3 py-1.5 text-center text-[11.5px] font-semibold text-white"
              >
                Book an appointment
              </Link>
              <Link
                href="/hospital/receptionist/patient-registration"
                className="rounded-control border border-rule px-3 py-1.5 text-center text-[11.5px] font-semibold text-action"
              >
                Register a relative
              </Link>
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-wash text-[11px] font-semibold text-action">
                {initials(active)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold text-ink">{fullName(active)}</p>
                <p className="truncate text-[10px] text-muted">{active.user?.email ?? 'no email on file'}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-rule pt-3">
              <Field label="Phone" value={active.phone ?? '—'} />
              <Field label="Age / sex" value={`${ageOf(active) !== null ? `${ageOf(active)}y` : '—'}${active.gender ? ` · ${active.gender.toLowerCase()}` : ''}`} />
              <Field label="National ID" value={active.nationalId ?? '—'} />
              <Field label="Registered" value={shortDate(active.registeredAt ?? active.createdAt)} />
            </div>

            <div className="border-t border-rule pt-3">
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Address</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink">{active.address ?? 'No address on file.'}</p>
            </div>

            <div className="border-t border-rule pt-3">
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Insurance</p>
              {active.insuranceProvider ? (
                <div className="mt-1 flex flex-col gap-1">
                  <Row label="Provider" value={insurer(active.insuranceProvider)} />
                  <Row label="Policy" value={active.insurancePolicy ?? 'not recorded'} />
                  <Row label="Coverage" value={`${active.insuranceCoverage ?? 0}%`} />
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-muted">Self-pay. No insurer on file.</p>
              )}
            </div>

            <p className="border-t border-rule pt-3 text-[9.5px] leading-relaxed text-muted">
              The directory is read-only. Edits to a registration are handled by hospital administration.
            </p>
          </div>
        </SlideOver>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[11.5px] font-semibold text-ink">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-[11px]">
      <span className="text-muted">{label}</span>
      <span className="truncate text-right text-ink">{value}</span>
    </div>
  );
}
