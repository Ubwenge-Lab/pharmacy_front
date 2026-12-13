// src/app/hospital/admin/staff/page.tsx

'use client';

import { useCallback, useMemo, useState } from 'react';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { api } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { useHospitalId } from '@/lib/hospital';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';

/**
 * Staff management — family E, read-only.
 *
 * /hospitals/:id/staff returns the roster with role, department and status.
 * There is no update endpoint, so the drawer reports; adding people happens on
 * the existing invite flow, which this links to.
 */

interface StaffMember {
  id: string;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  department?: string | null;
  status?: string;
  createdAt?: string;
  user?: { email?: string; role?: string };
}

const TONE: Record<string, string> = {
  ACTIVE: 'bg-wash text-action',
  INACTIVE: 'bg-canvas text-muted',
  SUSPENDED: 'bg-accent-wash text-accent',
};

const human = (value?: string) => (value ?? 'unknown').toLowerCase();

export default function StaffManagementPage() {
  const hospitalId = useHospitalId();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<string>('all');
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get(`/hospitals/${hospitalId}/staff`, { signal });
    const payload = res.data;
    return { staff: (Array.isArray(payload) ? payload : (payload?.data ?? [])) as StaffMember[] };
  }, [hospitalId]);

  const { data, loading, error, refetch } = useFetch(load, []);
  const staff = data?.staff ?? [];

  const roles = useMemo(() => {
    const set = new Set<string>();
    staff.forEach((person) => set.add((person.user?.role ?? 'STAFF').toUpperCase()));
    return ['all', ...Array.from(set)];
  }, [staff]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return staff
      .filter((person) => (role === 'all' ? true : (person.user?.role ?? '').toUpperCase() === role))
      .filter((person) => {
        if (!query) return true;
        const name = [person.firstName, person.lastName].filter(Boolean).join(' ');
        return [name, person.user?.email, person.department].filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
      })
      .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));
  }, [staff, role, search]);

  const active = staff.find((person) => person.id === activeId) ?? null;

  const columns: Column<StaffMember>[] = [
    {
      key: 'name',
      header: 'Person',
      sortValue: (person) => `${person.firstName ?? ''} ${person.lastName ?? ''}`.trim(),
      cell: (person) => (
        <span className="block">
          <span className="block text-[11.5px] font-semibold text-ink">
            {[person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed'}
          </span>
          <span className="block text-[9.5px] text-muted">{person.user?.email ?? 'no email'}</span>
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      width: '120px',
      sortValue: (person) => person.user?.role ?? '',
      cell: (person) => <span className="text-[10.5px] text-muted">{human(person.user?.role)}</span>,
    },
    {
      key: 'department',
      header: 'Department',
      sortValue: (person) => person.department ?? '',
      cell: (person) => <span className="text-[11px] text-muted">{person.department ?? 'Unassigned'}</span>,
    },
    {
      key: 'phone',
      header: 'Phone',
      width: '132px',
      cell: (person) => <span className="text-[11px] tabular-nums text-muted">{person.phone ?? '—'}</span>,
    },
    {
      key: 'state',
      header: 'State',
      width: '96px',
      numeric: true,
      sortValue: (person) => person.status ?? '',
      cell: (person) => {
        const status = (person.status ?? 'ACTIVE').toUpperCase();
        return (
          <span className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-semibold ${TONE[status] ?? 'bg-canvas text-muted'}`}>
            {human(status)}
          </span>
        );
      },
    },
  ];

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">Staff did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex w-full min-h-[560px] gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">Staff Management</h1>
            <span className="text-[11px] text-muted">
              {staff.length} people · {staff.filter((person) => (person.status ?? 'ACTIVE').toUpperCase() === 'ACTIVE').length} active
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search staff…"
                className="w-[200px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
              />
            </label>
            <select
              value={role}
              onChange={(event) => setRole(event.target.value)}
              aria-label="Filter by role"
              className="rounded-control border border-rule bg-tile px-2 py-1.5 text-[11px] text-ink"
            >
              {roles.map((value) => (
                <option key={value} value={value}>
                  {value === 'all' ? 'All roles' : human(value)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-tile border border-rule bg-tile">
          <div className="flex items-center gap-1.5 border-b border-rule px-3 py-2">
            <span className="text-[10px] text-muted">
              Showing {visible.length} of {staff.length}
            </span>
            <span className="ml-auto rounded-full bg-canvas px-2 py-0.5 text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">
              Read-only
            </span>
          </div>

          <DataTable
            columns={columns}
            rows={visible}
            rowKey={(person) => person.id}
            loading={loading}
            onRowClick={(person) => setActiveId(person.id)}
            activeKey={activeId ?? undefined}
            emptyTitle="No staff match."
            emptyBody="Clear the search or the role filter to see the whole roster."
            footer={
              <div className="flex items-center justify-between text-[10px] text-muted">
                <span>Staff records are read-only until an update endpoint exists.</span>
                <span>{visible.length} rows</span>
              </div>
            }
          />
        </div>
      </div>

      {active && (
        <SlideOver
          open
          onClose={() => setActiveId(null)}
          label="Staff record"
          title={[active.firstName, active.lastName].filter(Boolean).join(' ') || 'Unnamed'}
          subtitle={active.user?.email ?? undefined}
          footer={
            <div className="flex flex-col gap-2">
              <button onClick={() => setActiveId(null)} className="rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white">
                Close
              </button>
              <p className="text-[9.5px] leading-snug text-muted">Invites and role changes stay on the hospital onboarding flow.</p>
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <Field label="Role" value={human(active.user?.role)} />
              <Field label="State" value={human(active.status ?? 'ACTIVE')} />
              <Field label="Department" value={active.department ?? 'Unassigned'} />
              <Field label="Phone" value={active.phone ?? '—'} />
            </div>

            <div className="border-t border-rule pt-3">
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">On record since</p>
              <p className="mt-1 text-[11.5px] text-ink">
                {active.createdAt ? new Date(active.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
              </p>
            </div>

            <p className="border-t border-rule pt-3 text-[9.5px] leading-relaxed text-muted">
              There is no <code className="text-ink">PUT /staff/:id</code> yet, so this drawer does not offer edits. Invite and
              role changes still run through onboarding.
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
