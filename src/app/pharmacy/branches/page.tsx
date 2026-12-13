// src/app/pharmacy/branches/page.tsx

'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import api, { unwrapData } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';

/**
 * Branches — family E, read-only.
 *
 * Same table and drawer as inventory, with two differences that are facts, not
 * choices: there are only a couple of branches, and there is no update endpoint,
 * so the drawer reports rather than edits. A disabled Save button would be a
 * promise the API cannot keep.
 */

interface Branch {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  branchStatus?: string | null;
  isActive?: boolean;
  createdAt?: string;
  manager?: { email?: string } | null;
  branchManagerEmail?: string | null;
  latitude?: number;
  longitude?: number;
}

const statusOf = (branch: Branch) => (branch.branchStatus ?? (branch.isActive ? 'APPROVED' : 'INACTIVE')).toUpperCase();

const STATUS_STYLE: Record<string, string> = {
  APPROVED: 'bg-wash text-action',
  PENDING: 'bg-[#F3EEE3] text-[#6B5A38]',
  REJECTED: 'bg-accent-wash text-accent',
  INACTIVE: 'bg-canvas text-muted',
};

export default function BranchesPage() {
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get('/branches/my-branches', { signal });
    return { branches: unwrapData<Branch>(res.data) };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);
  const branches = data?.branches ?? [];

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return branches.filter((branch) => (query ? branch.name.toLowerCase().includes(query) : true));
  }, [branches, search]);

  const active = branches.find((branch) => branch.id === activeId) ?? null;

  const columns: Column<Branch>[] = [
    {
      key: 'name',
      header: 'Branch',
      sortValue: (branch) => branch.name,
      cell: (branch) => (
        <span className="block">
          <span className="block text-[11.5px] font-semibold text-ink">{branch.name}</span>
          <span className="block text-[9.5px] text-muted">{branch.address ?? 'No address recorded'}</span>
        </span>
      ),
    },
    {
      key: 'manager',
      header: 'Manager',
      sortValue: (branch) => branch.manager?.email ?? branch.branchManagerEmail ?? '',
      cell: (branch) => (
        <span className="text-[11px] text-muted">{branch.manager?.email ?? branch.branchManagerEmail ?? 'Unassigned'}</span>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      width: '140px',
      cell: (branch) => <span className="text-[11px] tabular-nums text-muted">{branch.phone ?? '—'}</span>,
    },
    {
      key: 'status',
      header: 'State',
      width: '104px',
      numeric: true,
      sortValue: (branch) => statusOf(branch),
      cell: (branch) => {
        const status = statusOf(branch);
        return (
          <span className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-semibold ${STATUS_STYLE[status] ?? 'bg-canvas text-muted'}`}>
            {status.toLowerCase()}
          </span>
        );
      },
    },
  ];

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">Branches did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-104px)] min-h-[520px] flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">Branches</h1>
          <span className="text-[11px] text-muted">
            {branches.length} {branches.length === 1 ? 'branch' : 'branches'} ·{' '}
            {branches.filter((branch) => statusOf(branch) === 'APPROVED').length} approved
          </span>
        </div>
        <label className="relative">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search branch…"
            className="w-[200px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
          />
        </label>
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-tile border border-rule bg-tile">
        <DataTable
          columns={columns}
          rows={visible}
          rowKey={(branch) => branch.id}
          loading={loading}
          onRowClick={(branch) => setActiveId(branch.id)}
          activeKey={activeId ?? undefined}
          emptyTitle="No branches yet."
          emptyBody="A pharmacy starts with one branch; add another when you open a second counter."
          footer={
            <div className="flex items-center justify-between text-[10px] text-muted">
              <span>Branch details are read-only here — there is no update endpoint yet.</span>
              <span>
                Showing {visible.length} of {branches.length}
              </span>
            </div>
          }
        />

        {active && (
          <SlideOver
            open
            onClose={() => setActiveId(null)}
            label="Branch"
            title={active.name}
            subtitle={active.address ?? undefined}
            footer={
              <div className="flex gap-2">
                <button onClick={() => setActiveId(null)} className="flex-1 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
                  Close
                </button>
                <Link
                  href={`/pharmacy/branches/${active.id}`}
                  className="flex-1 rounded-control bg-action px-3 py-1.5 text-center text-[11.5px] font-semibold text-white"
                >
                  Open full page
                </Link>
              </div>
            }
          >
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <Field label="State" value={statusOf(active).toLowerCase()} />
                <Field label="Phone" value={active.phone ?? '—'} />
                <Field label="Manager" value={active.manager?.email ?? active.branchManagerEmail ?? 'Unassigned'} />
                <Field
                  label="Opened"
                  value={active.createdAt ? new Date(active.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                />
              </div>

              <div className="border-t border-rule pt-3">
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Location</p>
                <p className="mt-1 text-[11.5px] text-ink">{active.address ?? 'No address recorded'}</p>
                {active.latitude !== undefined && active.longitude !== undefined && (
                  <p className="mt-0.5 text-[10px] tabular-nums text-muted">
                    {Number(active.latitude).toFixed(4)}, {Number(active.longitude).toFixed(4)}
                  </p>
                )}
              </div>

              <p className="border-t border-rule pt-3 text-[9.5px] leading-relaxed text-muted">
                Editing a branch needs a <code className="text-ink">PUT /branches/:id</code> that does not exist yet. Until then
                this panel reports, and the full page carries the actions that do exist.
              </p>
            </div>
          </SlideOver>
        )}
      </div>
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
