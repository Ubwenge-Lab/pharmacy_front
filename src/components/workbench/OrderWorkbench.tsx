'use client';

import PrescriptionScanPanel from '@/components/shared/PrescriptionScanPanel';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeftIcon, ArrowPathIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Button, SuccessCheck, Skeleton } from '@/components/ui';
import { paymentMethodLabel } from '@/lib/paymentLabel';
import api, { unwrapData } from '@/lib/api';
import PageHeader from '@/components/shell/PageHeader';
import { formatCurrency } from '@/lib/currency';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import { usePagedList } from '@/hooks/usePagedList';
import { countLabel } from '@/lib/paging';
import LoadMore from '@/components/shared/LoadMore';
import { statusLabel } from '@/lib/statusLabels';
import { useKigaliTime } from '@/hooks/useKigaliTime';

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
  PENDING: 'bg-accent-wash text-alert',
  ACCEPTED: 'bg-wash text-action',
  PREPARING: 'bg-wash text-action',
  READY_FOR_PICKUP: 'bg-action text-white',
  OUT_FOR_DELIVERY: 'bg-action text-white',
  COMPLETED: 'bg-canvas text-muted',
  DELIVERED: 'bg-canvas text-muted',
  CANCELLED: 'bg-accent-wash text-alert',
};

/** Left edge of a queue row: terracotta = needs a decision now, brass = ready for the patient. */
const EDGE: Record<string, string> = {
  PENDING: 'before:bg-alert',
  READY_FOR_PICKUP: 'before:bg-brass',
  READY_FOR_CHECKOUT: 'before:bg-brass',
  OUT_FOR_DELIVERY: 'before:bg-brass',
};

const STEPS: Array<[string, string]> = [['pOrders.stepPlaced', 'Placed'], ['pOrders.stepAccepted', 'Accepted'], ['pOrders.stepPreparing', 'Preparing'], ['pOrders.stepReady', 'Ready']];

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
  const [acceptedId, setAcceptedId] = useState<string | null>(null);
  const { t } = useTranslation();
  const human = (value?: string) => statusLabel(t, value);
  const kigali = useKigaliTime();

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

  // Wide screens open the first order so the record pane is never empty. On a phone the queue is the
  // first thing you see: auto-opening a record there swapped the whole screen after load (layout shift).
  useEffect(() => {
    if (selectedId || visible.length === 0) return;
    if (typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(min-width: 1024px)').matches) select(visible[0].id);
  }, [selectedId, visible, select]);

  const loadDetail = useCallback(
    async (id: string, quiet = false) => {
      const fromList = orders.find((order) => order.id === id);
      if (fromList && !quiet) setDetail(fromList);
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

  // a background refresh keeps the rows on screen; skeletons are only for the very first load
  const firstLoad = loading && orders.length === 0;

  const selected = detail ?? orders.find((order) => order.id === selectedId) ?? null;

  const advance = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await api.patch(`/orders/${selected.id}/status`, { status: 'ACCEPTED' });
      toast.success(t('pOrders.orderAccepted', 'Order accepted'));
      setAcceptedId(selected.id);
      // reflect the new state at once; the record and the queue then refresh in the background
      setDetail((current) => (current && current.id === selected.id ? { ...current, status: 'ACCEPTED' } : current));
      setBusy(false);
      void loadDetail(selected.id, true);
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
        <p className="text-[14px] font-semibold text-ink">{t('pOrders.titleDidNotLoad', { defaultValue: '{{title}} did not load.', title })}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <Button variant="secondary" className="mt-3" onClick={refetch}>{t('pOrders.tryAgain', 'Try again')}</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        eyebrow={scopeLabel ?? (new Date().getHours() < 17 ? t('pOrders.dayShift', 'Day shift') : t('pOrders.eveningShift', 'Evening shift'))}
        title={title}
        lede={t('pOrders.everyOrderAcrossYourBranches', 'Every order across your branches. Pick one to read it, accept it, or open the full record.')}
        facts={[
          { label: t('pOrders.open', 'Open'), value: firstLoad ? '-' : countLabel(orders.filter((o) => OPEN.includes(o.status)).length, hasMore) },
          { label: t('pOrders.pending', 'Pending'), value: firstLoad ? '-' : countLabel(orders.filter((o) => o.status === 'PENDING').length, hasMore) },
          { label: t('pOrders.ready', 'Ready'), value: firstLoad ? '-' : countLabel(orders.filter((o) => o.status === 'READY_FOR_PICKUP' || o.status === 'READY_FOR_CHECKOUT').length, hasMore) },
          { label: t('pOrders.showing', 'Showing'), value: firstLoad ? '-' : t('pOrders.showingOf', { defaultValue: '{{shown}} of {{total}}', shown: visible.length, total: hasMore ? total : orders.length }) },
        ]}
        actions={
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative block w-full sm:w-auto">
            <span className="sr-only">{t('pOrders.searchOrders', 'Search orders')}</span>
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('pOrders.searchRefOrPatient', 'Search ref or patient…')}
              className="min-h-11 w-full min-w-0 rounded-control border border-rule-strong bg-tile py-2 pl-9 pr-3 text-[14px] text-ink placeholder:text-muted focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)] sm:w-[240px]"
            />
          </label>
          {branches.length > 1 && (
            <select
              value={branchId}
              onChange={(event) => setBranchId(event.target.value)}
              aria-label={t('pOrders.branch', 'Branch')}
              className="min-h-11 rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]"
            >
              <option value="">{t('pOrders.allBranches', 'All branches')}</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>{branch.name ?? t('pOrders.branch', 'Branch')}</option>
              ))}
            </select>
          )}
          <div role="group" aria-label={t('pOrders.show', 'Show')} className="flex overflow-hidden rounded-control border border-rule-strong">
            {(['open', 'all'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
                className={`min-h-11 min-w-14 px-3 text-[14px] transition-colors duration-150 ${
                  tab === value ? 'bg-wash font-semibold text-action' : 'bg-tile text-muted hover:text-ink'
                }`}
              >
                {value === 'open' ? t('pOrders.open', 'Open') : t('pOrders.all', 'All')}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={refetch}
            aria-label={t('pOrders.refresh', 'Refresh')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-rule-strong bg-tile text-muted transition-colors hover:border-action hover:text-action"
          >
            <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
          </button>
        </div>
        }
      />

      <div className="grid min-h-[560px] grid-cols-1 gap-3 lg:h-[calc(100vh-300px)] lg:grid-cols-[268px_minmax(0,1fr)_248px]">
        {/* QUEUE */}
        <section className={`flex min-h-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile ${selected ? 'hidden lg:flex' : ''}`}>
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOrders.queue', 'Queue')}</span>
            <span className="text-[12px] tabular-nums text-muted">{t('pOrders.lengthOrders', { defaultValue: '{{length}} orders', length: visible.length })}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {firstLoad &&
              [0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex h-[76px] flex-col justify-center gap-2 border-b border-rule px-3">
                  <div className="flex justify-between"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-20" /></div>
                  <Skeleton className="h-3 w-3/5" />
                </div>
              ))}

            {!firstLoad && visible.length === 0 && (
              <div className="px-4 py-8 text-center">
                <p className="text-[14px] font-semibold text-ink">{t('pOrders.nothingMatches', 'Nothing matches.')}</p>
                <p className="mt-1 text-[14px] leading-relaxed text-muted">{t('pOrders.clearTheSearchOrSwitch', 'Clear the search or switch to All.')}</p>
                {(search || tab === 'open') && (
                  <Button variant="secondary" size="sm" className="mt-3" onClick={() => { setSearch(''); setTab('all'); }}>
                    {t('pOrders.showAllOrders', 'Show all orders')}
                  </Button>
                )}
              </div>
            )}

            {visible.map((order) => {
              const active = order.id === selectedId;
              return (
                <button
                  key={order.id}
                  onClick={() => select(order.id)}
                  aria-current={active ? 'true' : undefined}
                  className={`relative flex min-h-[76px] w-full flex-col justify-center gap-0.5 border-b border-rule py-2.5 pl-4 pr-3 text-left transition-colors duration-150 before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:content-[''] ${
                    EDGE[order.status] ?? 'before:bg-transparent'
                  } ${active ? 'bg-wash' : 'hover:bg-canvas'}`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-[14px] text-ink">{shortRef(order)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${TONE[order.status] ?? 'bg-canvas text-muted'}`}>
                      {human(order.status)}
                    </span>
                  </span>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12px] text-ink">
                      {[order.patient?.firstName, order.patient?.lastName].filter(Boolean).join(' ') || t('pOrders.patientNotAttached', 'Patient not attached')}
                    </span>
                    <span className="shrink-0 text-[12px] tabular-nums text-muted">{ageOf(order.createdAt)}</span>
                  </span>
                  <span className="text-[12px] tabular-nums text-muted">{money(order.total)}</span>
                </button>
              );
            })}
          </div>
          {!firstLoad && hasMore && (
            <div className="border-t border-rule">
              <LoadMore onClick={loadMore} loading={loadingMore} failed={loadMoreFailed} />
            </div>
          )}
          {!firstLoad && (
            <p className="border-t border-rule px-3 py-2 text-[12px] tabular-nums text-muted">
              {hasMore ? t('pOrders.loadedOf', { defaultValue: 'Loaded {{loaded}} of {{total}} orders (newest first)', loaded: orders.length, total }) : t('pOrders.endOfOrders', { defaultValue: 'End of orders - {{shown}} of {{total}}', shown: visible.length, total: orders.length })}
            </p>
          )}
        </section>

        {/* RECORD */}
        <section className={`min-h-0 overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:block'}`}>
          {!selected ? (
            <div className="p-8 text-center">
              <p className="text-[14px] font-semibold text-ink">{t('pOrders.pickAnOrder', 'Pick an order.')}</p>
              <p className="mx-auto mt-1 max-w-[40ch] text-[14px] leading-relaxed text-muted">{t('pOrders.theRecordOpensHereWithout', 'The record opens here without leaving the queue.')}</p>
            </div>
          ) : (
            <div key={selected.id} className="ev-fade-in flex min-h-full flex-col">
              <div className="flex items-start justify-between gap-3 px-5 pb-1 pt-4">
                <div className="min-w-0">
                  <button
                    onClick={() => router.replace(window.location.pathname, { scroll: false })}
                    className="mb-1 -ml-2 flex min-h-11 items-center gap-1.5 px-2 text-[14px] font-semibold text-action lg:hidden"
                  >
                    <ArrowLeftIcon className="h-4 w-4" aria-hidden /> {t('pOrders.backToQueue', 'Back to queue')}
                  </button>
                  <p className="font-display text-[26px] leading-none tracking-[-0.02em] text-ink">{shortRef(selected)}</p>
                  <p className="mt-1 text-[12px] text-muted">
                    {human(selected.status)} · {human(selected.type ?? 'PICKUP')} · {t('status.ageOld', { defaultValue: '{{age}} old', age: ageOf(selected.createdAt) })}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-[19px] tabular-nums text-ink">{formatCurrency(Number(selected.total ?? 0))}</p>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOrders.total', 'Total')}</p>
                </div>
              </div>

              {/* state strip */}
              <div className="px-5 pb-3 pt-3">
                <div className="relative flex items-center justify-between">
                  <div className="absolute left-0 right-0 top-[5px] h-px bg-rule" aria-hidden />
                  {STEPS.map(([stepKey, stepDefault], index) => (
                    <div key={stepKey} className="relative flex flex-col items-center gap-1.5">
                      <span
                        className={`h-[3px] w-[46px] rounded-full transition-colors duration-300 ${index <= step ? 'bg-action' : 'bg-rule'}`}
                        aria-hidden
                      />
                      <span className={`text-[12px] ${index <= step ? 'text-ink' : 'text-muted'}`}>{t(stepKey, stepDefault)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* patient + payment */}
              <div className="mx-5 mb-3 grid grid-cols-1 gap-4 rounded-control border border-rule bg-canvas/40 px-4 py-3 sm:grid-cols-2">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOrders.patient', 'Patient')}</p>
                  <p className="mt-1 text-[14px] font-semibold text-ink">
                    {[selected.patient?.firstName, selected.patient?.lastName].filter(Boolean).join(' ') || t('pOrders.notAttached', 'Not attached')}
                  </p>
                  <p className="text-[12px] text-muted">{selected.patient?.phone ?? t('pOrders.noPhoneRecorded', 'No phone recorded')}</p>
                </div>
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOrders.payment', 'Payment')}</p>
                  <p className="mt-1 text-[14px] font-semibold text-ink">{paymentMethodLabel(selected.paymentMethod, t) || t('pOrders.noMethodRecorded', 'No method recorded')}</p>
                  <p className="text-[12px] text-muted">{human(selected.paymentStatus ?? 'unknown')}</p>
                </div>
              </div>

              {/* items */}
              <div className="flex-1 px-5 pb-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOrders.items', 'Items')}</p>
                {selected.orderItems && selected.orderItems.length > 0 ? (
                  <table className="mt-1 w-full">
                    <thead>
                      <tr>
                        <th className="px-0 py-1 text-left text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('pOrders.medicine', 'Medicine')}</th>
                        <th className="w-[46px] px-0 py-1 text-right text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('pOrders.qty', 'Qty')}</th>
                        <th className="w-[84px] px-0 py-1 text-right text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('pOrders.unitPrice', 'Unit price')}</th>
                        <th className="w-[88px] px-0 py-1 text-right text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('pOrders.lineTotal', 'Line total')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.orderItems.map((item) => (
                        <tr key={item.id} className="border-t border-rule">
                          <td className="py-2 pr-2 text-[14px] text-ink">
                            {item.medication?.name ?? t('pOrders.medicine', 'Medicine')}
                            <span className="block text-[12px] text-muted">
                              {[item.medication?.dosageStrength, item.medication?.dosageForm].filter(Boolean).join(' · ') || '—'}
                            </span>
                          </td>
                          <td className="py-2 text-right text-[14px] tabular-nums text-ink">{item.quantity}</td>
                          <td className="py-2 text-right text-[14px] tabular-nums text-ink">{money(item.price)}</td>
                          <td className="py-2 text-right text-[14px] tabular-nums text-ink">{money(item.price * item.quantity)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="mt-1 text-[14px] text-muted">{t('pOrders.thisOrderCarriesNoLine', 'This order carries no line items on the record.')}</p>
                )}
              </div>

              {/* totals */}
              <div className="border-t border-rule px-5 py-3">
                <div className="ml-auto w-full max-w-[260px]">
                  <div className="flex items-center justify-between text-[14px] text-muted">
                    <span>{t('pOrders.subtotal', 'Subtotal')}</span>
                    <span className="tabular-nums text-ink">{money(selected.subtotal ?? selected.total)}</span>
                  </div>
                  {Number(selected.deliveryFee ?? 0) > 0 && (
                    <div className="mt-1 flex items-center justify-between text-[14px] text-muted">
                      <span>{t('pOrders.delivery', 'Delivery')}</span>
                      <span className="tabular-nums text-ink">{money(selected.deliveryFee)}</span>
                    </div>
                  )}
                  <div className="mt-1 flex items-baseline justify-between border-t border-rule pt-2 text-[14px] font-semibold text-ink">
                    <span>{t('pOrders.total', 'Total')}</span>
                    <span className="tabular-nums">{formatCurrency(Number(selected.total ?? 0))}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* INSPECTOR */}
        <aside role="region" tabIndex={0} aria-label={t('pOrders.orderDetails', 'Order details')} className={`flex min-h-0 flex-col overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:flex'}`}>
          <div className="border-b border-rule px-3 py-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOrders.inspector', 'Inspector')}</span>
          </div>

          {selected ? (
            <div className="flex min-h-full flex-col gap-3 p-3">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOrders.status', 'Status')}</p>
                <p className="mt-1">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[12px] font-semibold ${TONE[selected.status] ?? 'bg-canvas text-muted'}`}>
                    {human(selected.status)}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                <Field label={t('pOrders.items', 'Items')} value={String(selected.totalItems ?? selected.orderItems?.length ?? 0)} />
                <Field
                  label={t('pOrders.branch', 'Branch')}
                  value={(() => {
                    const name = branches.find((b) => b.id === selected.branchId)?.name;
                    if (!name) return '—';
                    return name.split(' ').filter((w) => w.toLowerCase() !== 'branch').slice(-1)[0] ?? '—';
                  })()}
                />
                <Field label={t('pOrders.placed', 'Placed')} value={selected.createdAt ? kigali.date(selected.createdAt, { year: false }) : '—'} />
                <Field label={t('pOrders.age', 'Age')} value={ageOf(selected.createdAt)} />
              </div>

              {selected.prescription?.id && (
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOrders.prescription', 'Prescription')}</p>
                  <p className="mt-1 text-[14px] text-ink">{human(selected.prescription.status ?? 'attached')}</p>
                  <div className="mt-1"><PrescriptionScanPanel prescriptionId={selected.prescription.id} /></div>
                </div>
              )}

              <div className="mt-auto flex flex-col gap-2 border-t border-rule pt-3">
                {/* fixed-height slot: the confirmation appears without moving anything */}
                <div className="flex min-h-6 items-center gap-2 text-[14px] font-semibold text-action-press" role="status" aria-live="polite">
                  {acceptedId === selected.id && selected.status === 'ACCEPTED' && (
                    <>
                      <SuccessCheck size={18} />
                      <span>{t('pOrders.orderAccepted', 'Order accepted')}</span>
                    </>
                  )}
                </div>
                {fullRecordHref && (
                  <Link
                    href={fullRecordHref(selected.id)}
                    className="ev-fill inline-flex min-h-11 items-center justify-center rounded-control border border-transparent bg-action px-3 text-center text-[14px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                  >
                    {t('pOrders.openFullRecord', 'Open full record')}
                  </Link>
                )}
                <Button variant={canAccept ? 'primary' : 'secondary'} loading={busy} disabled={!canAccept || busy} onClick={advance}>
                  {busy ? 'Accepting…' : canAccept ? t('pOrders.acceptOrder', 'Accept order') : t('pOrders.alreadyAccepted', 'Already accepted')}
                </Button>
                <p className="text-[12px] leading-snug text-muted">
                  {t('pOrders.statusChangesSyncDirectlyWith', 'Status changes sync directly with the full record.')}
                </p>
              </div>
            </div>
          ) : (
            <p className="p-3 text-[14px] text-muted">{t('pOrders.selectAnOrderToInspect', 'Select an order to inspect it.')}</p>
          )}
        </aside>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">{value}</p>
    </div>
  );
}
