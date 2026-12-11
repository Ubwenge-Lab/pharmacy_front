'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { formatCurrency } from '@/lib/currency';
import { Button, EmptyState, Kpi, Panel, PanelBody, Pagination, Table, Td, Th, Tr, cn } from '@/components/ui';
import { MagnifyingGlassIcon, PlusIcon, ArchiveBoxIcon } from '@heroicons/react/24/outline';

/**
 * Stock is a queue of decisions, not a catalogue.
 *
 * The table used to be eleven columns: name, category, dosage, manufacturer, unit price,
 * quantity, threshold, prescription, expiry, status, actions. Three of those answered one
 * question — quantity, threshold and status — and status was a badge repeating what the
 * number already said. Six columns now, with the state carried by the quantity itself, and
 * what needs attention sorted to the top.
 */

interface Medication {
  id: string;
  name?: string;
  chemicalName?: string;
  category?: string | null;
  manufacturer?: string | null;
  price?: number;
  quantity?: number;
  lowStockThreshold?: number;
  requiresPrescription?: boolean;
  expiryDate?: string | null;
  batchNumber?: string | null;
  branchId?: string | null;
  branch?: { name?: string } | null;
}

const PAGE_SIZE = 25;

type StockState = 'out' | 'low' | 'ok';

const qtyOf = (m: Medication) => m.quantity ?? 0;
const thresholdOf = (m: Medication) => m.lowStockThreshold ?? 10;
const stateOf = (m: Medication): StockState => {
  const q = qtyOf(m);
  if (q === 0) return 'out';
  if (q <= thresholdOf(m)) return 'low';
  return 'ok';
};

// an expired item is a stock problem the quantity column cannot express
function expiryOf(m: Medication): { label: string; days: number } | null {
  if (!m.expiryDate) return null;
  const end = new Date(m.expiryDate);
  if (Number.isNaN(end.getTime())) return null;
  const days = Math.ceil((end.getTime() - Date.now()) / 86_400_000);
  return { label: end.toLocaleDateString(), days };
}

export default function PharmacyInventoryPage() {
  const { t } = useTranslation();
  const router = useRouter();

  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'attention' | 'out'>('all');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/medications/pharmacy/my-medications');
      const rows = Array.isArray(res.data) ? res.data : res.data?.data;
      setMedications(Array.isArray(rows) ? rows : []);
    } catch {
      setError('Could not load your stock.');
      toast.error(t('errors.failedToLoadMedication', 'Could not load your stock'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const searched = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return medications;
    return medications.filter((m) =>
      [m.name, m.chemicalName, m.category, m.manufacturer, m.batchNumber]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [medications, query]);

  const visible = useMemo(() => {
    const rows = searched.filter((m) => {
      const s = stateOf(m);
      if (filter === 'attention') return s !== 'ok';
      if (filter === 'out') return s === 'out';
      return true;
    });
    // what needs attention first, then everything else in the order the API gave it
    const rank: Record<StockState, number> = { out: 0, low: 1, ok: 2 };
    return [...rows].sort((a, b) => rank[stateOf(a)] - rank[stateOf(b)]);
  }, [searched, filter]);

  const counts = useMemo(
    () => ({
      total: medications.length,
      out: medications.filter((m) => stateOf(m) === 'out').length,
      low: medications.filter((m) => stateOf(m) === 'low').length,
      units: medications.reduce((sum, m) => sum + qtyOf(m), 0),
      value: medications.reduce((sum, m) => sum + qtyOf(m) * (m.price ?? 0), 0),
      expiring: medications.filter((m) => {
        const e = expiryOf(m);
        return e !== null && e.days >= 0 && e.days <= 60;
      }).length,
      // "0 expiring" is only meaningful if expiry dates exist. When none do, saying
      // zero implies the stock was checked - it was not.
      noExpiryOnFile: medications.filter((m) => expiryOf(m) === null).length,
    }),
    [medications],
  );

  // the same drug is held per branch, often at a different price. Without the branch in
  // the row, two rows called AKEROL at 2,300 and 2,100 look like a duplicate or a bug.
  const namesSeen = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of medications) {
      const key = (m.name ?? '').toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [medications]);

  const pageRows = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (error) {
    return (
      <Panel>
        <PanelBody>
          <p className="text-[12px] text-alert">{error}</p>
          <div className="mt-2">
            <Button size="sm" variant="secondary" onClick={load}>
              Try again
            </Button>
          </div>
        </PanelBody>
      </Panel>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] leading-tight tracking-[-0.02em] text-ink">
            {t('pharmacy.inventoryManagement', 'Inventory')}
          </h1>
          <p className="mt-0.5 text-[11.5px] text-muted">
            Stock across all branches. Categories follow the Rwanda FDA Medicine Register.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={load}>
            Refresh
          </Button>
          <Button size="sm" onClick={() => router.push('/pharmacy/inventory/add')}>
            <PlusIcon className="h-3.5 w-3.5" aria-hidden />
            Add medication
          </Button>
        </div>
      </div>

      {/* Counts: stock health first, size second */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Kpi
          label="Needs restocking"
          value={String(counts.low + counts.out)}
          context={`${counts.out} out · ${counts.low} low`}
          tone={counts.low + counts.out > 0 ? 'alert' : 'default'}
        />
        <Kpi label="Items" value={String(counts.total)} context={`${counts.units} units on hand`} />
        <Kpi label="Stock value" value={formatCurrency(counts.value)} context="quantity × unit price" />
        <Kpi
          label="Expiring soon"
          value={counts.noExpiryOnFile === counts.total && counts.total > 0 ? '—' : String(counts.expiring)}
          context={
            counts.noExpiryOnFile === counts.total && counts.total > 0
              ? 'no expiry dates recorded'
              : counts.expiring > 0
                ? 'within 60 days'
                : `${counts.noExpiryOnFile} items have no expiry date`
          }
          tone={counts.expiring > 0 ? 'alert' : 'default'}
        />
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <MagnifyingGlassIcon
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Name, category, manufacturer, batch"
            aria-label="Search stock"
            className="h-8 w-full rounded-control border border-rule bg-tile pl-8 pr-2.5 text-[12px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
          />
        </div>
        <div className="flex rounded-control border border-rule p-0.5" role="group" aria-label="Filter by stock state">
          {(
            [
              { id: 'all', label: `All (${medications.length})` },
              { id: 'attention', label: `Needs restocking (${counts.low + counts.out})` },
              { id: 'out', label: `Out (${counts.out})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              onClick={() => {
                setFilter(f.id);
                setPage(1);
              }}
              aria-pressed={filter === f.id}
              className={cn(
                'rounded-[2px] px-2.5 py-1 text-[10.5px] transition-colors',
                filter === f.id ? 'bg-wash font-semibold text-action' : 'text-muted hover:text-ink',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="space-y-1.5 p-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded bg-canvas" />
            ))}
          </div>
        ) : pageRows.length === 0 ? (
          <EmptyState
            icon={<ArchiveBoxIcon className="h-7 w-7" aria-hidden />}
            title={query ? 'Nothing matches that search' : 'No medication on record'}
            description={
              query
                ? 'Try a name, a category, a manufacturer or a batch number.'
                : 'Add your first medication to start tracking stock and expiry.'
            }
            action={
              query ? (
                <Button size="sm" variant="secondary" onClick={() => setQuery('')}>
                  Clear search
                </Button>
              ) : (
                <Button size="sm" onClick={() => router.push('/pharmacy/inventory/add')}>
                  Add medication
                </Button>
              )
            }
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Medication</Th>
                  <Th>In stock</Th>
                  <Th>Unit price</Th>
                  <Th>Expiry</Th>
                  <Th>Prescription</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((m) => {
                  const state = stateOf(m);
                  const expiry = expiryOf(m);
                  const expired = expiry !== null && expiry.days < 0;
                  const shared = (namesSeen.get((m.name ?? '').toLowerCase()) ?? 1) > 1;
                  return (
                    <Tr
                      key={m.id}
                      onClick={() => router.push(`/pharmacy/inventory/${m.id}`)}
                      className="cursor-pointer"
                    >
                      <Td>
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-semibold text-ink">
                            {m.name || 'Unnamed'}
                            {shared && (
                              <span className="ml-1.5 text-[9.5px] font-normal uppercase tracking-[0.06em] text-muted">
                                per branch
                              </span>
                            )}
                          </p>
                          <p className="truncate text-[10.5px] text-muted">
                            {[
                              m.branch?.name ?? (m.branchId ? `branch ${m.branchId.slice(-4)}` : null),
                              m.category,
                              m.manufacturer,
                              m.batchNumber ? `batch ${m.batchNumber}` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'no branch recorded'}
                          </p>
                        </div>
                      </Td>
                      <Td>
                        {/* quantity and its state, together: the number is the status */}
                        <p
                          className={cn(
                            'text-[13px] font-semibold tabular-nums',
                            state === 'out' ? 'text-alert' : state === 'low' ? 'text-accent' : 'text-ink',
                          )}
                        >
                          {qtyOf(m)} <span className="text-[10px] font-normal text-muted">units</span>
                        </p>
                        <p
                          className={cn(
                            'text-[9.5px] uppercase tracking-[0.06em]',
                            state === 'out' ? 'text-alert' : state === 'low' ? 'text-accent' : 'text-muted',
                          )}
                        >
                          {state === 'out'
                            ? 'out of stock'
                            : state === 'low'
                              ? `reorder at ${thresholdOf(m)}`
                              : `reorder at ${thresholdOf(m)}`}
                        </p>
                      </Td>
                      <Td className="whitespace-nowrap text-[12px] tabular-nums text-ink">
                        {formatCurrency(m.price ?? 0)}
                      </Td>
                      <Td className="whitespace-nowrap">
                        {expiry ? (
                          <>
                            <p className={cn('text-[12px] tabular-nums', expired ? 'text-alert' : 'text-ink')}>
                              {expiry.label}
                            </p>
                            <p className={cn('text-[9.5px]', expired ? 'text-alert' : 'text-muted')}>
                              {expired ? `expired ${Math.abs(expiry.days)}d ago` : `in ${expiry.days}d`}
                            </p>
                          </>
                        ) : (
                          <span className="text-[11px] text-muted/60">not recorded</span>
                        )}
                      </Td>
                      <Td>
                        <span className="text-[11.5px] text-muted">
                          {m.requiresPrescription ? 'required' : 'no'}
                        </span>
                      </Td>
                      <Td className="text-right">
                        <Button
                          size="sm"
                          variant="quiet"
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/pharmacy/inventory/${m.id}`);
                          }}
                        >
                          Edit
                        </Button>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={visible.length} onChange={setPage} />
          </>
        )}
      </Panel>
    </div>
  );
}
