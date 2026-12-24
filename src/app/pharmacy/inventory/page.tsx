// src/app/pharmacy/inventory/page.tsx

'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/shell/PageHeader';
import toast from 'react-hot-toast';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import api, { unwrapData } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';

/**
 * Inventory — family E1, with E3 as a mode.
 *
 * A row opens the drawer; ticking rows raises the bulk bar and the drawer steps
 * aside. The table is the same component every E screen will use, and the drawer
 * is the same panel — only the columns and the fields change per surface.
 *
 * Edit is wired to PUT /medications/:id. Batch and expiry are shown read-only
 * because the update DTO does not accept them yet; pretending otherwise would
 * be a Save button that silently drops fields.
 */

interface Medication {
  id: string;
  name: string;
  chemicalName?: string | null;
  category?: string | null;
  price: number;
  quantity: number;
  lowStockThreshold: number;
  batchNumber?: string | null;
  expiryDate?: string | null;
  requiresPrescription?: boolean;
  branch?: { name?: string } | null;
}

interface Draft {
  quantity: string;
  lowStockThreshold: string;
  price: string;
}

const stateOf = (med: Medication) =>
  med.quantity <= 0 ? 'out' : med.quantity <= med.lowStockThreshold ? 'low' : 'healthy';

const STATE_STYLE: Record<string, string> = {
  healthy: 'bg-wash text-action',
  low: 'bg-amber-wash text-amber',
  out: 'bg-accent-wash text-accent',
};

const STATE_LABEL: Record<string, string> = { healthy: 'Healthy', low: 'Low', out: 'Out' };

export default function InventoryPage() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'healthy' | 'low' | 'out'>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get('/medications/pharmacy/my-medications', { signal });
    return { medications: unwrapData<Medication>(res.data) };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);
  const medications = data?.medications ?? [];

  const counts = useMemo(() => {
    const result = { all: medications.length, healthy: 0, low: 0, out: 0 };
    medications.forEach((med) => {
      result[stateOf(med)] += 1;
    });
    return result;
  }, [medications]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return medications
      .filter((med) => (filter === 'all' ? true : stateOf(med) === filter))
      .filter((med) => (query ? med.name.toLowerCase().includes(query) : true))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [medications, filter, search]);

  const active = medications.find((med) => med.id === activeId) ?? null;

  // Bars are relative to the biggest stock on this branch, not to an absolute
  // ceiling: with a uniform catalogue every bar read as "full", which told the
  // reader nothing.
  const maxStock = medications.reduce((max, med) => Math.max(max, med.quantity), 1);

  const openRow = (med: Medication) => {
    setActiveId(med.id);
    setDraft({
      quantity: String(med.quantity),
      lowStockThreshold: String(med.lowStockThreshold),
      price: String(med.price),
    });
  };

  const dirty =
    !!active &&
    !!draft &&
    (draft.quantity !== String(active.quantity) ||
      draft.lowStockThreshold !== String(active.lowStockThreshold) ||
      draft.price !== String(active.price));

  const closeDrawer = () => {
    setActiveId(null);
    setDraft(null);
  };

  const save = async () => {
    if (!active || !draft) return;
    setSaving(true);
    try {
      await api.put(`/medications/${active.id}`, {
        quantity: Number(draft.quantity),
        lowStockThreshold: Number(draft.lowStockThreshold),
        price: Number(draft.price),
      });
      toast.success(`${active.name} updated`);
      await refetch();
      closeDrawer();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const step = (delta: number) => {
    if (!draft) return;
    const next = Math.max(0, Number(draft.quantity || 0) + delta);
    setDraft({ ...draft, quantity: String(next) });
  };

  const exportCsv = () => {
    const rows = selected.size > 0 ? visible.filter((med) => selected.has(med.id)) : visible;
    const header = 'name,category,stock,reorder,price,batch,expiry';
    const body = rows
      .map((med) =>
        [med.name, med.category ?? '', med.quantity, med.lowStockThreshold, med.price, med.batchNumber ?? '', med.expiryDate ?? '']
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'inventory.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const columns: Column<Medication>[] = [
    {
      key: 'name',
      header: 'Medicine',
      sortValue: (med) => med.name,
      cell: (med) => (
        <span className="block">
          <span className="block text-[11.5px] font-semibold text-ink">{med.name}</span>
          <span className="block text-[9.5px] text-muted">
            {[med.chemicalName ?? med.category ?? 'Uncategorised', med.requiresPrescription ? 'Rx' : null]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
      ),
    },
    {
      key: 'stock',
      header: 'Stock',
      width: '150px',
      sortValue: (med) => med.quantity,
      cell: (med) => {
        const state = stateOf(med);
        const pct = Math.min(100, Math.round((med.quantity / maxStock) * 100));
        return (
          <span className="block">
            <span className="block text-[11px] font-semibold tabular-nums text-ink">{med.quantity}</span>
            <span className="mt-1 block h-1 w-[74px] overflow-hidden rounded-full bg-wash">
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${Math.max(pct, 4)}%`,
                  background: state === 'out' ? 'var(--color-accent)' : state === 'low' ? 'var(--color-amber)' : 'var(--color-action)',
                }}
              />
            </span>
          </span>
        );
      },
    },
    {
      key: 'reorder',
      header: 'Reorder',
      width: '84px',
      numeric: true,
      sortValue: (med) => med.lowStockThreshold,
      cell: (med) => <span className="text-[11px] tabular-nums text-muted">{med.lowStockThreshold}</span>,
    },
    {
      key: 'price',
      header: 'Price (RWF)',
      width: '104px',
      numeric: true,
      sortValue: (med) => med.price,
      cell: (med) => <span className="text-[11px] tabular-nums text-ink">{Number(med.price).toLocaleString()}</span>,
    },
    {
      key: 'state',
      header: 'State',
      width: '86px',
      numeric: true,
      sortValue: (med) => stateOf(med),
      cell: (med) => {
        const state = stateOf(med);
        return <span className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-semibold ${STATE_STYLE[state]}`}>{STATE_LABEL[state]}</span>;
      },
    },
  ];

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">Inventory did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[600px] flex-col lg:h-[calc(100vh-104px)]">
      <div className="pb-3">
        <PageHeader
          eyebrow="Pharmacy · stock"
          title="Inventory"
          lede="Every line on this branch's shelf, with what needs attention first."
          facts={[
            { label: 'Lines', value: String(counts.all) },
            { label: 'Healthy', value: String(counts.healthy) },
            { label: 'Low', value: String(counts.low) },
            { label: 'Out', value: String(counts.out) },
          ]}
          actions={<>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search medicine…"
              className="w-[200px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
            />
          </label>
          <span className="rounded-control border border-rule px-2.5 py-1.5 text-[11px] text-muted">All branches</span>
          <button onClick={exportCsv} className="rounded-control border border-rule px-2.5 py-1.5 text-[11px] text-ink">
            Export
          </button>
          <Link href="/pharmacy/inventory/add" className="rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white">
            + Add medicine
          </Link>
        </div>
          </>}
        />
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-1.5 border-b border-rule px-3 py-2">
            {([
              ['all', `All ${counts.all}`],
              ['healthy', `Healthy ${counts.healthy}`],
              ['low', `Low ${counts.low}`],
              ['out', `Out ${counts.out}`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`rounded-full border px-2.5 py-1 text-[10px] ${
                  filter === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {selected.size > 0 && (
            <div className="flex items-center gap-2 border-b border-rule bg-wash px-3 py-2 text-[10.5px] text-action">
              <b>{selected.size} selected</b>
              <button onClick={exportCsv} className="rounded border border-action/30 px-2 py-0.5">
                Export
              </button>
              <button
                onClick={() => {
                  setSelected(new Set());
                  setActiveId(null);
                }}
                className="ml-auto text-muted"
              >
                Clear selection
              </button>
            </div>
          )}

          <DataTable
            columns={columns}
            rows={visible}
            rowKey={(med) => med.id}
            loading={loading}
            selectable
            selected={selected}
            onSelect={(next) => {
              setSelected(next);
              if (next.size > 0) {
                setActiveId(null);
                setDraft(null);
              }
            }}
            onRowClick={openRow}
            activeKey={activeId ?? undefined}
            emptyTitle={filter === 'all' ? 'No medicines on this branch.' : 'Nothing in this state.'}
            emptyBody="Add a medicine, or clear the filter to see the whole catalogue."
            footer={
              <div className="flex items-center justify-between text-[10px] text-muted">
                <span>Click any row to edit stock and batch details; tick checkboxes for bulk actions.</span>
                <span>
                  Showing {visible.length} of {medications.length}
                </span>
              </div>
            }
          />
        </div>

        {active && draft && (
          <SlideOver
            open
            onClose={closeDrawer}
            label="Editing"
            title={active.name}
            subtitle={[active.chemicalName ?? active.category ?? 'Uncategorised', active.branch?.name].filter(Boolean).join(' · ')}
            dirty={dirty}
            footer={
              <div className="flex gap-2">
                <button onClick={closeDrawer} className="flex-1 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
                  Cancel
                </button>
                <button
                  onClick={save}
                  disabled={!dirty || saving}
                  className="flex-1 rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white disabled:opacity-40"
                >
                  {saving ? 'Saving…' : 'Save changes'}
                </button>
              </div>
            }
          >
            <div className="flex flex-col gap-3">
              <div>
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Stock on hand</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <input
                    value={draft.quantity}
                    onChange={(event) => setDraft({ ...draft, quantity: event.target.value.replace(/[^0-9]/g, '') })}
                    inputMode="numeric"
                    className="w-full rounded-control border border-rule bg-tile px-2 py-1.5 text-[12.5px] tabular-nums text-ink"
                  />
                  <button onClick={() => step(-1)} className="rounded-control border border-rule px-2 py-1.5 text-[10.5px] text-muted">−1</button>
                  <button onClick={() => step(10)} className="rounded-control border border-rule px-2 py-1.5 text-[10.5px] text-muted">+10</button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Reorder at</p>
                  <input
                    value={draft.lowStockThreshold}
                    onChange={(event) => setDraft({ ...draft, lowStockThreshold: event.target.value.replace(/[^0-9]/g, '') })}
                    inputMode="numeric"
                    className="mt-1 w-full rounded-control border border-rule bg-tile px-2 py-1.5 text-[12px] tabular-nums text-ink"
                  />
                </div>
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Price (RWF)</p>
                  <input
                    value={draft.price}
                    onChange={(event) => setDraft({ ...draft, price: event.target.value.replace(/[^0-9.]/g, '') })}
                    inputMode="decimal"
                    className="mt-1 w-full rounded-control border border-rule bg-tile px-2 py-1.5 text-[12px] tabular-nums text-ink"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-rule pt-3">
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Batch</p>
                  <p className="mt-1 text-[11.5px] text-ink">{active.batchNumber ?? 'Not recorded'}</p>
                </div>
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Expires</p>
                  <p className="mt-1 text-[11.5px] text-ink">
                    {active.expiryDate ? new Date(active.expiryDate).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }) : 'Not recorded'}
                  </p>
                </div>
              </div>

              <p className="border-t border-rule pt-3 text-[9.5px] leading-relaxed text-muted">
                Batch and expiry are read-only here: the update endpoint does not accept them yet. Stock, reorder level and
                price save straight to the branch.
              </p>

              <p className="text-[10px] text-muted">
                Current value on the shelf:{' '}
                <b className="text-ink">{formatCurrency(Number(active.price) * active.quantity)}</b>
              </p>
            </div>
          </SlideOver>
        )}
      </div>
    </div>
  );
}
