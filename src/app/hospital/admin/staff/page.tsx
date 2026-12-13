// src/app/hospital/admin/staff/page.tsx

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
 * Staff management.
 *
 * Layout notes, after the first pass pushed its supporting cards off-screen:
 * the table is capped in height and scrolls inside itself, so the coverage and
 * onboarding cards stay above the fold at 900px. Only the rows scroll; the page
 * does not.
 *
 * Data notes: the roster is real. "On shift" and shift hours are not aggregated
 * anywhere in the API, so those read as unknown rather than invented.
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
const fullName = (person: StaffMember) => [person.firstName, person.lastName].filter(Boolean).join(' ') || 'Unnamed';
const initials = (person: StaffMember) =>
  `${(person.firstName ?? '?').charAt(0)}${(person.lastName ?? '?').charAt(0)}`.toUpperCase();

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
    const counts = new Map<string, number>();
    staff.forEach((person) => {
      const key = (person.user?.role ?? 'STAFF').toUpperCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return counts;
  }, [staff]);

  const departments = useMemo(() => {
    const map = new Map<string, StaffMember[]>();
    staff.forEach((person) => {
      const key = person.department ?? 'Unassigned';
      map.set(key, [...(map.get(key) ?? []), person]);
    });
    return map;
  }, [staff]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return staff
      .filter((person) => (role === 'all' ? true : (person.user?.role ?? '').toUpperCase() === role))
      .filter((person) => {
        if (!query) return true;
        return [fullName(person), person.user?.email, person.department]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));
      })
      .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  }, [staff, role, search]);

  const active = staff.find((person) => person.id === activeId) ?? null;
  const activeCount = staff.filter((person) => (person.status ?? 'ACTIVE').toUpperCase() === 'ACTIVE').length;

  const columns: Column<StaffMember>[] = [
    {
      key: 'name',
      header: 'Person',
      sortValue: (person) => fullName(person),
      cell: (person) => (
        <span className="flex items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-wash text-[8.5px] font-semibold text-action">
            {initials(person)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[11.5px] font-semibold text-ink">{fullName(person)}</span>
            <span className="block truncate text-[9.5px] text-muted">{person.user?.email ?? 'no email'}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      width: '108px',
      sortValue: (person) => person.user?.role ?? '',
      cell: (person) => <span className="text-[10.5px] text-muted">{human(person.user?.role)}</span>,
    },
    {
      key: 'department',
      header: 'Department',
      width: '150px',
      sortValue: (person) => person.department ?? '',
      cell: (person) => <span className="text-[11px] text-muted">{person.department ?? 'Unassigned'}</span>,
    },
    {
      key: 'phone',
      header: 'Phone',
      width: '140px',
      cell: (person) => <span className="text-[11px] tabular-nums text-muted">{person.phone ?? '—'}</span>,
    },
    {
      key: 'state',
      header: 'State',
      width: '88px',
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
    <div className="flex w-full gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">Staff Management</h1>
            <span className="text-[11px] text-muted">
              CHUK · {activeCount} active
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search staff…"
                className="w-[190px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
              />
            </label>
            <Link href="/hospital/admin/staff/invite" className="rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white">
              + Invite staff
            </Link>
          </div>
        </div>

        {/* three figures */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <Kpi label="Active staff" value={String(activeCount)} note={`${staff.length - activeCount} inactive`} />
          <Kpi
            label="On shift today"
            value="—"
            note="Attendance is per person, not aggregated by hospital"
          />
          <Kpi
            label="Departments covered"
            value={String(departments.size)}
            note={Array.from(departments.keys()).slice(0, 3).join(' · ')}
          />
        </div>

        {/* compact roster */}
        <div className="overflow-hidden rounded-tile border border-rule bg-tile">
          <div className="flex items-center gap-1.5 border-b border-rule px-3 py-2">
            {[['all', `All roles ${staff.length}`] as const, ...Array.from(roles.entries()).map(([key, count]) => [key, `${key.charAt(0) + key.slice(1).toLowerCase()} ${count}`] as const)].map(
              ([key, label]) => (
                <button
                  key={key}
                  onClick={() => setRole(key)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] ${
                    role === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted'
                  }`}
                >
                  {label}
                </button>
              ),
            )}
            <span className="ml-auto text-[10px] text-muted">
              Showing {visible.length} of {staff.length}
            </span>
          </div>

          <div className="max-h-[248px] overflow-hidden">
            <DataTable
              columns={columns}
              rows={visible}
              rowKey={(person) => person.id}
              loading={loading}
              onRowClick={(person) => setActiveId(person.id)}
              activeKey={activeId ?? undefined}
              emptyTitle="No staff match."
              emptyBody="Clear the search or the role filter to see the whole roster."
            />
          </div>
        </div>

        {/* supporting cards, kept above the fold */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <p className="font-display text-[13.5px] text-ink">Today&apos;s shift coverage</p>
              <span className="text-[10px] text-muted">{departments.size} departments</span>
            </div>
            <div className="mt-2 flex flex-col">
              {Array.from(departments.entries()).map(([department, people]) => (
                <div key={department} className="flex items-baseline justify-between gap-2 border-t border-rule py-1.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11.5px] font-semibold text-ink">{department}</p>
                    <p className="truncate text-[9.5px] text-muted">{people.map(fullName).join(', ')}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-muted">—</span>
                </div>
              ))}
              {departments.size === 0 && <p className="mt-2 text-[11px] text-muted">No departments recorded.</p>}
            </div>
            <p className="mt-2 text-[9.5px] leading-snug text-muted">
              Hours are not stored per staff member, so coverage lists who is assigned, not who is on the floor.
            </p>
          </section>

          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <p className="font-display text-[13.5px] text-ink">Onboarding &amp; role invites</p>
              <span className="rounded-full bg-canvas px-2 py-0.5 text-[9px] font-semibold text-muted">no pending</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              New nurses and front-desk staff join through the guided onboarding flow with role verification. There is no
              invite queue in the API yet, so this panel does not claim one.
            </p>
            <div className="mt-3 flex items-center justify-between border-t border-rule pt-2">
              <span className="text-[9.5px] text-muted">Last onboarding: not recorded</span>
              <Link href="/hospital/admin/staff/invite" className="text-[10.5px] font-semibold text-action">
                Manage invites
              </Link>
            </div>
          </section>
        </div>

        <p className="text-[10px] text-muted">
          {staff.length} people on record · {departments.size} departments · {activeCount} active
        </p>
      </div>

      {active && (
        <SlideOver
          open
          onClose={() => setActiveId(null)}
          label="Staff record"
          title={fullName(active)}
          subtitle={active.user?.email ?? undefined}
          footer={
            <div className="flex flex-col gap-2">
              <Link
                href="/hospital/admin/staff/invite"
                className="rounded-control bg-action px-3 py-1.5 text-center text-[11.5px] font-semibold text-white"
              >
                Open onboarding &amp; role
              </Link>
              <Link
                href="/hospital/admin/schedule"
                className="rounded-control border border-rule px-3 py-1.5 text-center text-[11.5px] font-semibold text-action"
              >
                View shift schedule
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
                <p className="truncate text-[10px] text-muted">{active.user?.email ?? 'no email'}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-rule pt-3">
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

            <div className="border-t border-rule pt-3">
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Today&apos;s shift</p>
              <p className="mt-1 text-[11.5px] text-muted">Not recorded for this person.</p>
            </div>

            <p className="border-t border-rule pt-3 text-[9.5px] leading-relaxed text-muted">
              Read-only: there is no <code className="text-ink">PUT /staff/:id</code>. Role changes and invites run through
              onboarding.
            </p>
          </div>
        </SlideOver>
      )}
    </div>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-tile border border-rule bg-tile p-3.5">
      <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
      <p className="mt-0.5 font-display text-[22px] leading-none tracking-[-0.02em] tabular-nums text-ink">{value}</p>
      <p className="mt-1 text-[9.5px] text-muted">{note}</p>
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
