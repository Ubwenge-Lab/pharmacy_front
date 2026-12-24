'use client';

import PrescriptionScanPanel from '@/components/shared/PrescriptionScanPanel';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeftIcon, ArrowPathIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api, { unwrapData } from '@/lib/api';
import PageHeader from '@/components/shell/PageHeader';
import { formatCurrency } from '@/lib/currency';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import { usePagedList } from '@/hooks/usePagedList';
import { countLabel } from '@/lib/paging';
import LoadMore from '@/components/shared/LoadMore';

/**
 * OrderWorkbench — family C.
 *
 * One route, one query, three panes: queue · record · inspector. The selection
 * lives in ?order=<id>, so nothing navigates when a row is chosen and the
 * queue keeps its filters, its scroll position and its place.
 *
 * The same component serves the pharmacy owner and the branch manager; only the
 * list endpoint and the labels differ. Below 1024px the panes collapse to
 * list → record with a back control — same components, not a second page.
 */

export interface WorkbenchOrder {
  id: string;
  orderNumber?: string | null;
  status: string;
  type?: string;
  total?: number;
  subtotal?: number;
  deliveryFee?: number;
  discountAmount?: number;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  createdAt?: string;
  branchId?: string | null;
  totalItems?: number;
  patient?: { firstName?: string; lastName?: string; phone?: string } | null;
  orderItems?: Array<{
    id: string;
    quantity: number;
    price: number;
    medication?: { name?: string; dosageStrength?: string; dosageForm?: string };
  }>;
  prescription?: { id?: string; status?: string; fileUrl?: string } | null;
}

interface Branch {
  id: string;
  name?: string;
}

interface Props {
  title: string;
  listEndpoint: string;
  fullRecordHref?: (id: string) => string;
  scopeLabel?: string;
  /** GET /branches/my-branches is owner-only (403 for a branch manager), so only owners ask for it. */
  loadBranches?: boolean;
}

const OPEN = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'READY_FOR_CHECKOUT', 'OUT_FOR_DELIVERY'];

const TONE: Record<string, string> = {
  PENDING: 'bg-accent-wash text-accent',
  ACCEPTED: 'bg-wash text-action',
  PREPARING: 'bg-wash text-action',
  READY_FOR_PICKUP: 'bg-action text-white',
  OUT_FOR_DELIVERY: 'bg-action text-white',
  COMPLETED: 'bg-canvas text-muted',
  DELIVERED: 'bg-canvas text-muted',
  CANCELLED: 'bg-accent-wash text-accent',
};

const STEPS = ['Placed', 'Accepted', 'Preparing', 'Ready'];

const human = (value?: string) => (value ?? '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const shortRef = (order: { orderNumber?: string | null; id: string }) =>
  `#${(order.orderNumber ?? order.id).replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase()}`;

const ageOf = (iso?: string) => {
  if (!iso) return '—';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return mins < 60 ? `${mins}m` : mins < 2880 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;
};

const money = (value?: number) => formatCurrency(Number(value ?? 0));

const stepIndex = (status: string) => {
  if (status === 'PENDING') return 0;
  if (status === 'ACCEPTED') return 1;
  if (status === 'PREPARING') return 2;
  if (['READY_FOR_PICKUP', 'READY_FOR_CHECKOUT', 'OUT_FOR_DELIVERY'].includes(status)) return 3;
  return 3;
};

export default function OrderWorkbench({ title, listEndpoint, fullRecordHref, scopeLabel, loadBranches = true }: Props) {
  const router = useRouter();
  const params = useSearchParams();
  const selectedId = params.get('order');

  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [tab, setTab] = useState<'open' | 'all'>('open');
  const [detail, setDetail] = useState<WorkbenchOrder | null>(null);
  const [busy, setBusy] = useState(false);

  // The API returns the newest 200 orders per page; "Load more" follows X-Next-Cursor.
  const list = usePagedList<WorkbenchOrder>(listEndpoint);
  const { items: orders, total, hasMore, loading, error, loadingMore, loadMoreFailed, loadMore } = list;

  const loadBranchList = useCallback(
    async (signal: AbortSignal) => {
      if (!loadBranches) return [] as Branch[];
      const res = await api.get('/branches/my-branches', { signal }).catch(() => ({ data: [] }));
      return unwrapData<Branch>(res.data);
    },
    [loadBranches],
  );
  const { data: branchData, refetch: refetchBranches } = useFetch(loadBranchList, []);
  const branches = branchData ?? [];
  const refetch = useCallback(() => {
    list.refetch();
    refetchBranches();
  }, [list, refetchBranches]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders
      .filter((order) => (tab === 'open' ? OPEN.includes(order.status) : true))
      .filter((order) => (branchId ? order.branchId === branchId : true))
      .filter((order) => {
        if (!query) return true;
        const name = [order.patient?.firstName, order.patient?.lastName].filter(Boolean).join(' ');
        return [order.orderNumber, order.id, name].filter(Boolean).some((v) => String(v).toLowerCase().includes(query));
      })
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime());
  }, [orders, tab, branchId, search]);

  const select = useCallback(
    (id: string) => {
      const next = new URLSearchParams(Array.from(params.entries()));
      next.set('order', id);
      router.replace(`${window.location.pathname}?${next.toString()}`, { scroll: false });
    },
    [params, router],
  );

  useEffect(() => {
    if (!selectedId && visible.length > 0) select(visible[0].id);
  }, [selectedId, visible, select]);

  const loadDetail = useCallback(
    async (id: string) => {
      const fromList = orders.find((order) => order.id === id);
      if (fromList) setDetail(fromList);
      try {
        const res = await api.get<WorkbenchOrder>(`/orders/${id}`);
        setDetail(res.data);
      } catch {
        /* keep the list row if the record call fails */
      }
    },
    [orders],
  );

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  const selected = detail ?? orders.find((order) => order.id === selectedId) ?? null;

  const advance = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await api.patch(`/orders/${selected.id}/status`, { status: 'ACCEPTED' });
      toast.success('Order accepted');
      await loadDetail(selected.id);
      refetch();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const canAccept = selected?.status === 'PENDING';
  const step = selected ? stepIndex(selected.status) : 0;

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">{title} did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        eyebrow={scopeLabel ?? (new Date().getHours() < 17 ? 'Day shift' : 'Evening shift')}
        title={title}
        lede="Every order across your branches. Pick one to read it, accept it, or open the full record."
        facts={[
          { label: 'Open', value: loading ? '-' : countLabel(orders.filter((o) => OPEN.includes(o.status)).length, hasMore) },
          { label: 'Pending', value: loading ? '-' : countLabel(orders.filter((o) => o.status === 'PENDING').length, hasMore) },
          { label: 'Ready', value: loading ? '-' : countLabel(orders.filter((o) => o.status === 'READY_FOR_PICKUP' || o.status === 'READY_FOR_CHECKOUT').length, hasMore) },
          { label: 'Showing', value: loading ? '-' : `${visible.length} of ${hasMore ? total : orders.length}` },
        ]}
        actions={
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search ref or patient…"
              className="w-[220px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
            />
          </label>
          {branches.length > 1 && (
            <select
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              aria-label="Branch"
              className="rounded-control border border-rule bg-tile px-2 py-1.5 text-[11.5px] text-ink"
            >
              <option value="">All branches</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>{branch.name ?? 'Branch'}</option>
              ))}
            </select>
          )}
          <div className="flex overflow-hidden rounded-control border border-rule">
            {(['open', 'all'] as const).map((value) => (
              <button
                key={value}
                onClick={() => setTab(value)}
                className={`px-2.5 py-1.5 text-[11px] transition-colors ${
                  tab === value ? 'bg-wash font-semibold text-action' : 'text-muted hover:text-ink'
                }`}
              >
                {value === 'open' ? 'Open' : 'All'}
              </button>
            ))}
          </div>
          <button onClick={refetch} aria-label="Refresh" className="rounded-control border border-rule p-1.5 text-muted hover:text-ink">
            <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
          </button>
        </div>
        }
      />

      <div className="grid min-h-[560px] grid-cols-1 gap-3 lg:h-[calc(100vh-300px)] lg:grid-cols-[268px_minmax(0,1fr)_248px]">
        {/* QUEUE */}
        <section className={`flex min-h-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile ${selected ? 'hidden lg:flex' : ''}`}>
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Queue</span>
            <span className="text-[10px] tabular-nums text-muted">{visible.length} orders</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading &&
              [0, 1, 2, 3, 4].map((i) => <div key={i} className="mx-3 my-2 h-12 animate-pulse rounded bg-canvas" />)}

            {!loading && visible.length === 0 && (
              <p className="px-3 py-6 text-[11.5px] leading-relaxed text-muted">Nothing matches. Clear the search or switch to All.</p>
            )}

            {visible.map((order) => {
              const active = order.id === selectedId;
              return (
                <button
                  key={order.id}
                  onClick={() => select(order.id)}
                  className={`relative flex w-full flex-col gap-0.5 border-b border-rule py-2.5 pl-3 pr-3 text-left transition-colors ${
                    active ? 'bg-wash' : 'hover:bg-canvas'
                  }`}
                >
                  {active && <span className="absolute inset-y-0 left-0 w-[2px] bg-action" aria-hidden />}
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-[11.5px] text-ink">{shortRef(order)}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${TONE[order.status] ?? 'bg-canvas text-muted'}`}>
                      {human(order.status)}
                    </span>
                  </span>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[11px] text-ink">
                      {[order.patient?.firstName, order.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached'}
                    </span>
                    <span className="shrink-0 text-[9.5px] tabular-nums text-muted">{ageOf(order.createdAt)}</span>
                  </span>
                  <span className="text-[10.5px] tabular-nums text-muted">{money(order.total)}</span>
                </button>
              );
            })}
          </div>
          {!loading && hasMore && (
            <div className="border-t border-rule">
              <LoadMore onClick={loadMore} loading={loadingMore} failed={loadMoreFailed} />
            </div>
          )}
          {!loading && (
            <p className="border-t border-rule px-3 py-2 text-[9.5px] tabular-nums text-muted">
              {hasMore ? `Loaded ${orders.length} of ${total} orders (newest first)` : `End of orders - ${visible.length} of ${orders.length}`}
            </p>
          )}
        </section>

        {/* RECORD */}
        <section className={`min-h-0 overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:block'}`}>
          {!selected ? (
            <div className="p-8 text-center">
              <p className="text-[13px] font-semibold text-ink">Pick an order.</p>
              <p className="mx-auto mt-1 max-w-[40ch] text-[11.5px] leading-relaxed text-muted">The record opens here without leaving the queue.</p>
            </div>
          ) : (
            <div className="flex min-h-full flex-col">
              <div className="flex items-start justify-between gap-3 px-5 pb-1 pt-4">
                <div className="min-w-0">
                  <button
                    onClick={() => router.replace(window.location.pathname, { scroll: false })}
                    className="mb-1 flex items-center gap-1 text-[10.5px] text-muted lg:hidden"
                  >
                    <ArrowLeftIcon className="h-3 w-3" aria-hidden /> Back to queue
                  </button>
                  <p className="font-display text-[26px] leading-none tracking-[-0.02em] text-ink">{shortRef(selected)}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    {human(selected.status)} · {human(selected.type ?? 'PICKUP')} · {ageOf(selected.createdAt)} old
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-[19px] tabular-nums text-ink">{formatCurrency(Number(selected.total ?? 0))}</p>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Total</p>
                </div>
              </div>

              {/* state strip */}
              <div className="px-5 pb-3 pt-3">
                <div className="relative flex items-center justify-between">
                  <div className="absolute left-0 right-0 top-[5px] h-px bg-rule" aria-hidden />
                  {STEPS.map((label, index) => (
                    <div key={label} className="relative flex flex-col items-center gap-1.5">
                      <span
                        className={`h-[3px] w-[46px] rounded-full ${index <= step ? 'bg-action' : 'bg-rule'}`}
                        aria-hidden
                      />
                      <span className={`text-[9px] ${index <= step ? 'text-ink' : 'text-muted'}`}>{label}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* patient + payment */}
              <div className="mx-5 mb-3 grid grid-cols-1 gap-4 rounded-control border border-rule bg-canvas/40 px-4 py-3 sm:grid-cols-2">
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Patient</p>
                  <p className="mt-1 text-[12px] font-semibold text-ink">
                    {[selected.patient?.firstName, selected.patient?.lastName].filter(Boolean).join(' ') || 'Not attached'}
                  </p>
                  <p className="text-[11px] text-muted">{selected.patient?.phone ?? 'No phone recorded'}</p>
                </div>
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Payment</p>
                  <p className="mt-1 text-[12px] font-semibold text-ink">{selected.paymentMethod ? human(selected.paymentMethod) : 'No method'}</p>
                  <p className="text-[11px] text-muted">{human(selected.paymentStatus ?? 'unknown')}</p>
                </div>
              </div>

              {/* items */}
              <div className="flex-1 px-5 pb-2">
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Items</p>
                {selected.orderItems && selected.orderItems.length > 0 ? (
                  <table className="mt-1 w-full">
                    <thead>
                      <tr>
                        <th className="px-0 py-1 text-left text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">Medicine</th>
                        <th className="w-[46px] px-0 py-1 text-right text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">Qty</th>
                        <th className="w-[84px] px-0 py-1 text-right text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">Unit price</th>
                        <th className="w-[88px] px-0 py-1 text-right text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">Line total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.orderItems.map((item) => (
                        <tr key={item.id} className="border-t border-rule">
                          <td className="py-2 pr-2 text-[11.5px] text-ink">
                            {item.medication?.name ?? 'Medicine'}
                            <span className="block text-[10px] text-muted">
                              {[item.medication?.dosageStrength, item.medication?.dosageForm].filter(Boolean).join(' · ') || '—'}
                            </span>
                          </td>
                          <td className="py-2 text-right text-[11.5px] tabular-nums text-ink">{item.quantity}</td>
                          <td className="py-2 text-right text-[11.5px] tabular-nums text-ink">{money(item.price)}</td>
                          <td className="py-2 text-right text-[11.5px] tabular-nums text-ink">{money(item.price * item.quantity)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="mt-1 text-[11.5px] text-muted">This order carries no line items on the record.</p>
                )}
              </div>

              {/* totals */}
              <div className="border-t border-rule px-5 py-3">
                <div className="ml-auto w-full max-w-[260px]">
                  <div className="flex items-center justify-between text-[11.5px] text-muted">
                    <span>Subtotal</span>
                    <span className="tabular-nums text-ink">{money(selected.subtotal ?? selected.total)}</span>
                  </div>
                  {Number(selected.deliveryFee ?? 0) > 0 && (
                    <div className="mt-1 flex items-center justify-between text-[11.5px] text-muted">
                      <span>Delivery</span>
                      <span className="tabular-nums text-ink">{money(selected.deliveryFee)}</span>
                    </div>
                  )}
                  <div className="mt-1 flex items-baseline justify-between border-t border-rule pt-2 text-[13px] font-semibold text-ink">
                    <span>Total</span>
                    <span className="tabular-nums">{formatCurrency(Number(selected.total ?? 0))}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* INSPECTOR */}
        <aside className={`flex min-h-0 flex-col overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:flex'}`}>
          <div className="border-b border-rule px-3 py-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Inspector</span>
          </div>

          {selected ? (
            <div className="flex min-h-full flex-col gap-3 p-3">
              <div>
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Status</p>
                <p className="mt-1">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONE[selected.status] ?? 'bg-canvas text-muted'}`}>
                    {human(selected.status)}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                <Field label="Items" value={String(selected.totalItems ?? selected.orderItems?.length ?? 0)} />
                <Field
                  label="Branch"
                  value={(() => {
                    const name = branches.find((b) => b.id === selected.branchId)?.name;
                    if (!name) return '—';
                    return name.split(' ').filter((w) => w.toLowerCase() !== 'branch').slice(-1)[0] ?? '—';
                  })()}
                />
                <Field label="Placed" value={selected.createdAt ? new Date(selected.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'} />
                <Field label="Age" value={ageOf(selected.createdAt)} />
              </div>

              {selected.prescription?.id && (
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Prescription</p>
                  <p className="mt-1 text-[11.5px] text-ink">{human(selected.prescription.status ?? 'attached')}</p>
                  <div className="mt-1"><PrescriptionScanPanel prescriptionId={selected.prescription.id} /></div>
                </div>
              )}

              <div className="mt-auto flex flex-col gap-2 border-t border-rule pt-3">
                {fullRecordHref && (
                  <Link
                    href={fullRecordHref(selected.id)}
                    className="rounded-control bg-action px-3 py-1.5 text-center text-[11.5px] font-semibold text-white"
                  >
                    Open full record
                  </Link>
                )}
                <button
                  onClick={advance}
                  disabled={!canAccept || busy}
                  className="rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action disabled:opacity-40"
                >
                  {busy ? 'Accepting…' : canAccept ? 'Accept order' : 'Already accepted'}
                </button>
                <p className="text-[9.5px] leading-snug text-muted">
                  Status changes sync directly with the full record.
                </p>
              </div>
            </div>
          ) : (
            <p className="p-3 text-[11.5px] text-muted">Select an order to inspect it.</p>
          )}
        </aside>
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
