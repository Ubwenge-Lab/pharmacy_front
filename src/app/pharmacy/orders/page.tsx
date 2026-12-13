// src/app/pharmacy/orders/page.tsx

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeftIcon, ArrowPathIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import api, { unwrapData } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { useFetch } from '@/hooks/useFetch';

/**
 * Orders — the workbench.
 *
 * One route, one query, three panes:
 *   list (left) · the record (middle) · the inspector (right).
 *
 * The whole point is that selecting an order does not navigate. Filters, scroll
 * position and the list itself stay put, and the selection lives in the URL
 * (?order=<id>) so a row can be linked to or reloaded without losing context.
 *
 * Below 1024px the panes collapse to list → record, with a back control. That
 * is a layout change, not a second implementation: the same data and the same
 * components are used.
 */

interface OrderRow {
  id: string;
  orderNumber?: string | null;
  status: string;
  total?: number;
  subtotal?: number;
  deliveryFee?: number;
  discountAmount?: number;
  paymentMethod?: string | null;
  paymentStatus?: string | null;
  createdAt?: string;
  type?: string;
  branchId?: string | null;
  totalItems?: number;
  prescriptionImageUrl?: string | null;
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

const human = (s?: string) => (s ?? '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const ref = (order: { orderNumber?: string | null; id: string }) =>
  `#${(order.orderNumber ?? order.id).replace(/[^A-Za-z0-9]/g, '').slice(-6).toUpperCase()}`;

const ageLabel = (iso?: string) => {
  if (!iso) return '—';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return mins < 60 ? `${mins}m` : mins < 2880 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;
};

const money = (value?: number) => formatCurrency(Number(value ?? 0)).replace(' RWF', '');

export default function PharmacyOrdersWorkbench() {
  const router = useRouter();
  const params = useSearchParams();
  const selectedId = params.get('order');

  const [search, setSearch] = useState('');
  const [branchId, setBranchId] = useState('');
  const [tab, setTab] = useState<'open' | 'all'>('open');
  const [detail, setDetail] = useState<OrderRow | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const load = useCallback(async (signal: AbortSignal) => {
    const [orders, branches] = await Promise.all([
      api.get('/orders/pharmacy-orders', { signal }),
      api.get('/branches/my-branches', { signal }).catch(() => ({ data: [] })),
    ]);
    return { orders: unwrapData<OrderRow>(orders.data), branches: unwrapData<Branch>(branches.data) };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);

  const orders = data?.orders ?? [];
  const branches = data?.branches ?? [];

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((order) => (tab === 'open' ? OPEN.includes(order.status) : true))
      .filter((order) => (branchId ? order.branchId === branchId : true))
      .filter((order) => {
        if (!q) return true;
        const name = [order.patient?.firstName, order.patient?.lastName].filter(Boolean).join(' ');
        return [order.orderNumber, order.id, name].filter(Boolean).some((v) => String(v).toLowerCase().includes(q));
      })
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime());
  }, [orders, tab, branchId, search]);

  // keep a selection without navigating: the URL carries it, the page does not reload
  const select = useCallback(
    (id: string) => {
      const next = new URLSearchParams(Array.from(params.entries()));
      next.set('order', id);
      router.replace(`/pharmacy/orders?${next.toString()}`, { scroll: false });
    },
    [params, router],
  );

  useEffect(() => {
    if (!selectedId && visible.length > 0) {
      select(visible[0].id);
    }
  }, [selectedId, visible, select]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return;
    }
    const fromList = orders.find((order) => order.id === selectedId);
    if (fromList) setDetail(fromList);
    let alive = true;
    setLoadingDetail(true);
    api
      .get<OrderRow>(`/orders/${selectedId}`)
      .then((res) => {
        if (alive) setDetail(res.data);
      })
      .catch(() => {
        /* keep the list row if the detail call fails */
      })
      .finally(() => {
        if (alive) setLoadingDetail(false);
      });
    return () => {
      alive = false;
    };
  }, [selectedId, orders]);

  const selected = detail ?? orders.find((order) => order.id === selectedId) ?? null;

  const shift = new Date().getHours() < 17 ? 'Day shift' : 'Evening shift';

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">Orders did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-104px)] min-h-[560px] flex-col gap-3">
      {/* header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-[20px] tracking-[-0.02em] text-ink">Orders</h1>
          <span className="text-[11px] text-muted">
            {shift} · {visible.length} shown
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search ref or patient"
              className="w-[210px] rounded-control border border-rule bg-tile py-1.5 pl-7 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
            />
          </label>
          {branches.length > 1 && (
            <select
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              className="rounded-control border border-rule bg-tile px-2 py-1.5 text-[11.5px] text-ink"
              aria-label="Branch"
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
                className={`px-2.5 py-1.5 text-[11px] ${tab === value ? 'bg-wash font-semibold text-action' : 'text-muted'}`}
              >
                {value === 'open' ? 'Open' : 'All'}
              </button>
            ))}
          </div>
          <button onClick={refetch} className="rounded-control border border-rule p-1.5 text-muted" aria-label="Refresh">
            <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
          </button>
        </div>
      </div>

      {/* three panes */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[320px_minmax(0,1fr)_260px]">
        {/* LIST */}
        <section className={`min-h-0 overflow-hidden rounded-tile border border-rule bg-tile ${selected ? 'hidden lg:block' : ''}`}>
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Queue</span>
            <span className="text-[10px] text-muted">{visible.length}</span>
          </div>
          <div className="h-[calc(100%-33px)] overflow-y-auto">
            {loading && (
              <div className="space-y-2 p-3">
                {[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-11 animate-pulse rounded bg-canvas" />)}
              </div>
            )}
            {!loading && visible.length === 0 && (
              <p className="px-3 py-6 text-[11.5px] leading-relaxed text-muted">
                Nothing matches. Clear the search or switch to All.
              </p>
            )}
            {visible.map((order) => {
              const active = order.id === selectedId;
              return (
                <button
                  key={order.id}
                  onClick={() => select(order.id)}
                  className={`flex w-full flex-col gap-1 border-b border-rule px-3 py-2.5 text-left transition-colors ${
                    active ? 'bg-wash' : 'hover:bg-canvas'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-display text-[11.5px] text-ink">{ref(order)}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${TONE[order.status] ?? 'bg-canvas text-muted'}`}>
                      {human(order.status)}
                    </span>
                  </span>
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] text-muted">
                      {[order.patient?.firstName, order.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached'}
                    </span>
                    <span className="shrink-0 text-[10.5px] tabular-nums text-muted">{ageLabel(order.createdAt)}</span>
                  </span>
                  <span className="text-[10.5px] tabular-nums text-muted">{formatCurrency(Number(order.total ?? 0))}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* RECORD */}
        <section className={`min-h-0 overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:block'}`}>
          {!selected ? (
            <div className="p-8 text-center">
              <p className="text-[13px] font-semibold text-ink">Pick an order.</p>
              <p className="mx-auto mt-1 max-w-[40ch] text-[11.5px] leading-relaxed text-muted">
                The record opens here without leaving the queue.
              </p>
            </div>
          ) : (
            <>
              <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-rule bg-tile px-4 py-3">
                <div className="min-w-0">
                  <button
                    onClick={() => router.replace('/pharmacy/orders', { scroll: false })}
                    className="mb-1 flex items-center gap-1 text-[10.5px] text-muted lg:hidden"
                  >
                    <ArrowLeftIcon className="h-3 w-3" aria-hidden /> Back to queue
                  </button>
                  <p className="font-display text-[17px] text-ink">{ref(selected)}</p>
                  <p className="text-[11px] text-muted">
                    {human(selected.status)} · {selected.type ? human(selected.type) : 'Pickup'} · {ageLabel(selected.createdAt)} old
                    {loadingDetail ? ' · refreshing' : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-[20px] tabular-nums text-ink">{money(selected.total)}</p>
                  <p className="text-[10px] text-muted">RWF total</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Patient</p>
                  <p className="mt-1 text-[12.5px] font-semibold text-ink">
                    {[selected.patient?.firstName, selected.patient?.lastName].filter(Boolean).join(' ') || 'Not attached'}
                  </p>
                  <p className="text-[11px] text-muted">{selected.patient?.phone ?? 'No phone recorded'}</p>
                </div>
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Payment</p>
                  <p className="mt-1 text-[12.5px] font-semibold text-ink">{selected.paymentMethod ? human(selected.paymentMethod) : 'No method'}</p>
                  <p className="text-[11px] text-muted">{human(selected.paymentStatus ?? 'unknown')}</p>
                </div>
              </div>

              <div className="px-4 pb-4">
                <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Items</p>
                {selected.orderItems && selected.orderItems.length > 0 ? (
                  <table className="mt-1 w-full">
                    <thead>
                      <tr>
                        <th className="bg-canvas px-2 py-1.5 text-left text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">Medicine</th>
                        <th className="w-[52px] bg-canvas px-2 py-1.5 text-right text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">Qty</th>
                        <th className="w-[86px] bg-canvas px-2 py-1.5 text-right text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">Price</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.orderItems.map((item) => (
                        <tr key={item.id}>
                          <td className="border-t border-rule px-2 py-2 text-[11.5px] text-ink">
                            {item.medication?.name ?? 'Medicine'}
                            <span className="block text-[10px] text-muted">
                              {[item.medication?.dosageStrength, item.medication?.dosageForm].filter(Boolean).join(' · ') || '—'}
                            </span>
                          </td>
                          <td className="border-t border-rule px-2 py-2 text-right text-[11.5px] tabular-nums text-ink">{item.quantity}</td>
                          <td className="border-t border-rule px-2 py-2 text-right text-[11.5px] tabular-nums text-ink">{money(item.price)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="mt-1 text-[11.5px] text-muted">This order carries no line items on the record.</p>
                )}
              </div>

              <div className="border-t border-rule px-4 py-3">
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
                {Number(selected.discountAmount ?? 0) > 0 && (
                  <div className="mt-1 flex items-center justify-between text-[11.5px] text-muted">
                    <span>Discount</span>
                    <span className="tabular-nums text-ink">−{money(selected.discountAmount)}</span>
                  </div>
                )}
                <div className="mt-2 flex items-center justify-between border-t border-rule pt-2 text-[12px] font-semibold text-ink">
                  <span>Total</span>
                  <span className="tabular-nums">{money(selected.total)}</span>
                </div>
              </div>
            </>
          )}
        </section>

        {/* INSPECTOR */}
        <aside className={`min-h-0 overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:block'}`}>
          <div className="border-b border-rule px-3 py-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Inspector</span>
          </div>
          {selected ? (
            <div className="flex flex-col gap-3 p-3">
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Status</p>
                <p className="mt-1">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONE[selected.status] ?? 'bg-canvas text-muted'}`}>
                    {human(selected.status)}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Items" value={String(selected.totalItems ?? selected.orderItems?.length ?? 0)} />
                <Field label="Branch" value={(() => {
                  const name = branches.find((b) => b.id === selected.branchId)?.name;
                  if (!name) return '—';
                  const words = name.split(' ').filter((word) => word.toLowerCase() !== 'branch');
                  return words.slice(-1)[0] ?? '—';
                })()} />
                <Field label="Placed" value={selected.createdAt ? new Date(selected.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'} />
                <Field label="Age" value={ageLabel(selected.createdAt)} />
              </div>

              {selected.prescription?.id && (
                <div>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Prescription</p>
                  <p className="mt-1 text-[11.5px] text-ink">{human(selected.prescription.status ?? 'attached')}</p>
                  {selected.prescription.fileUrl && (
                    <a
                      href={selected.prescription.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-block text-[11px] font-semibold text-action underline"
                    >
                      Open scan
                    </a>
                  )}
                </div>
              )}

              <div className="mt-auto flex flex-col gap-2 border-t border-rule pt-3">
                <Link
                  href={`/pharmacy/orders/${selected.id}`}
                  className="rounded-control bg-action px-3 py-1.5 text-center text-[11.5px] font-semibold text-white"
                >
                  Open full record
                </Link>
                <p className="text-[10px] leading-snug text-muted">
                  Status changes stay on the full record until the inline actions are built.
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
      <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[11.5px] font-semibold text-ink">{value}</p>
    </div>
  );
}
