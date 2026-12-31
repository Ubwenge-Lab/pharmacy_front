// frontend/src/app/patient/orders/page.tsx

'use client';

import { formatKigaliDate } from '@/lib/time';
import { uiLang } from '@/lib/tr';
import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import Link from 'next/link';
import { EmptyState, Button, SkeletonRows } from '@/components/ui';
import { paymentMethodLabel } from '@/lib/paymentLabel';
import StatusBadge from '@/components/shared/StatusBadge';
import {
  ClipboardDocumentListIcon,
  XMarkIcon,
  MapPinIcon,
  PhoneIcon,
  CheckCircleIcon,
  ClockIcon,
  ArchiveBoxIcon,
  ChevronRightIcon,
  CubeIcon,
  BanknotesIcon,
  TruckIcon,
  BuildingStorefrontIcon,
} from '@heroicons/react/24/outline';
import { CheckCircleIcon as CheckCircleSolid } from '@heroicons/react/24/solid';
import { formatCurrency } from '@/lib/currency';
import { PageHeading } from '@/components/patient/PatientShell';
import PageHeader from '@/components/shell/PageHeader';
import type { TFunction } from 'i18next';
import { fetchPage, countLabel } from '@/lib/paging';

type OrderStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'READY_FOR_PICKUP'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'CANCELLED';

type FilterType = 'all' | 'pending' | 'completed';

const COMPLETED_STATUSES: OrderStatus[] = ['DELIVERED', 'COMPLETED', 'CANCELLED'];
const PENDING_STATUSES: OrderStatus[] = [
  'PENDING',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'READY_FOR_PICKUP',
];

function getStatusMeta(status: OrderStatus, t: TFunction) {
  switch (status) {
    case 'PENDING':          return { label: t('orders2.statusPending'),         tone: 'alert' as const };
    case 'ACCEPTED':         return { label: t('orders2.statusAccepted'),        tone: 'action' as const };
    case 'PREPARING':        return { label: t('orders2.statusPreparing'),       tone: 'action' as const };
    case 'OUT_FOR_DELIVERY': return { label: t('orders2.statusOutForDelivery'),  tone: 'action' as const };
    case 'READY_FOR_PICKUP': return { label: t('orders2.statusReadyForPickup'),  tone: 'positive' as const };
    case 'DELIVERED':        return { label: t('orders2.statusDelivered'),       tone: 'positive' as const }
    case 'COMPLETED':        return { label: t('orders2.statusCompleted', 'Completed'), tone: 'positive' as const };
    case 'CANCELLED':        return { label: t('orders2.statusCancelled'),       tone: 'alert' as const };
    default:                 return { label: status,                             tone: 'neutral' as const };
  }
}

const TONE_BAR: Record<'alert' | 'action' | 'positive' | 'neutral', string> = {
  alert: 'bg-accent',
  action: 'bg-action',
  positive: 'bg-action',
  neutral: 'bg-muted',
};

/* ─── Order Detail Dialog ─── */
function OrderDetailDialog({ order, onClose }: { order: any; onClose: () => void }) {
  const { t } = useTranslation();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const statusMeta = getStatusMeta(order.status as OrderStatus, t);
  const orderDate = new Date(order.createdAt);

  const statusSteps: OrderStatus[] =
    order.type === 'DELIVERY'
      ? ['PENDING', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']
      : ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'DELIVERED'];

  const currentStepIndex = statusSteps.indexOf(order.status as OrderStatus);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      aria-modal="true"
      role="dialog"
    >
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative bg-tile  w-full sm:max-w-2xl sm:rounded-tile rounded-t-3xl shadow-sm flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden">

        {/* Header */}
        <div className="relative bg-action p-6 text-white shrink-0">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-tile/20 hover:bg-tile/30 transition-colors"
            aria-label={t('ptOrders.closeDialog', 'Close dialog')}
          >
            <XMarkIcon className="w-5 h-5 text-white" />
          </button>

          <div className="pr-10">
            <p className="text-xs font-semibold text-muted uppercase tracking-widest mb-1">{t('orders.orderDetails')}</p>
            <h2 className="font-display text-[19px] tracking-[-0.01em] mb-1">
              #{order.orderNumber || order.id?.slice(0, 8)}
            </h2>
            <p className="text-sm text-muted">
              {orderDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold bg-tile/20 text-white">
              <span className="w-2 h-2 rounded-full bg-tile inline-block" />
              {statusMeta.label}
            </span>
            {order.type && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-tile/20 text-white">
                {order.type === 'DELIVERY' ? <TruckIcon className="w-3.5 h-3.5" /> : <BuildingStorefrontIcon className="w-3.5 h-3.5" />}
                {order.type === 'DELIVERY' ? t('orders2.typeDelivery') : t('orders2.typePickup')}
              </span>
            )}
          </div>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 divide-y divide-rule ">

          {/* Progress tracker */}
          {order.status !== 'CANCELLED' && (
            <div className="px-6 py-5">
              <h3 className="text-xs font-bold text-muted uppercase tracking-widest mb-4">{t('orders.orderProgress')}</h3>
              <div className="relative">
                <div className="absolute top-4 left-4 right-4 h-0.5 bg-rule " />
                <div
                  className="absolute top-4 left-4 h-0.5 bg-action transition-all duration-700"
                  style={{ width: currentStepIndex >= 0 ? `${(currentStepIndex / (statusSteps.length - 1)) * (100 - 8)}%` : '0%' }}
                />
                <div className="relative flex justify-between">
                  {statusSteps.map((step, i) => {
                    const meta = getStatusMeta(step, t);
                    const done = i <= currentStepIndex;
                    const current = i === currentStepIndex;
                    return (
                      <div key={step} className="flex flex-col items-center flex-1">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                            done
                              ? 'bg-action border-transparent'
                              : 'bg-tile  border-rule-strong '
                          } ${current ? 'ring-4 ring-action/30 scale-110' : ''}`}
                        >
                          {done ? (
                            <CheckCircleSolid className="w-4 h-4 text-white" />
                          ) : (
                            <span className="text-xs text-muted font-bold">{i + 1}</span>
                          )}
                        </div>
                        <p
                          className={`text-center mt-2 leading-tight ${done ? 'text-ink  font-semibold' : 'text-muted'}`}
                          style={{ fontSize: '9px', maxWidth: '56px' }}
                        >
                          {meta.label}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {order.status === 'CANCELLED' && order.cancellationReason && (
            <div className="px-6 py-4">
              <div className="bg-accent-wash  border border-accent/30  rounded-tile p-4">
                <p className="text-xs font-bold text-alert  uppercase tracking-wide mb-1">{t('orders.cancellationReason')}</p>
                <p className="text-sm text-alert ">{order.cancellationReason}</p>
              </div>
            </div>
          )}

          {/* Pharmacy */}
          <div className="px-6 py-5">
            <h3 className="text-xs font-bold text-muted uppercase tracking-widest mb-3">{t('form.pharmacy')}</h3>
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 bg-action rounded-tile flex items-center justify-center shrink-0">
                <BuildingStorefrontIcon className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-ink  text-base">{order.pharmacy?.name}</p>
                {order.pharmacy?.address && (
                  <p className="text-sm text-muted  flex items-start gap-1.5 mt-1">
                    <MapPinIcon className="w-4 h-4 shrink-0 mt-0.5 text-action" />
                    {order.pharmacy.address}
                  </p>
                )}
                {order.pharmacy?.phone && (
                  <p className="text-sm text-muted  flex items-center gap-1.5 mt-1">
                    <PhoneIcon className="w-4 h-4 text-action" />
                    {order.pharmacy.phone}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Medications */}
          <div className="px-6 py-5">
            <h3 className="text-xs font-bold text-muted uppercase tracking-widest mb-3">
              {t('orders.medications')} ({order.orderItems?.length || 0} {t('orders2.items').toLowerCase()})
            </h3>
            <div className="space-y-3">
              {order.orderItems?.map((item: any) => (
                <div key={item.id} className="flex items-center gap-3 bg-canvas  rounded-tile p-3.5">
                  <div className="w-10 h-10 bg-wash   rounded-control flex items-center justify-center shrink-0">
                    <CubeIcon className="w-5 h-5 text-ink " />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-ink  text-sm">{item.medication?.name}</p>
                    {item.medication?.dosage && (
                      <p className="text-xs text-muted ">{item.medication.dosage}</p>
                    )}
                    <p className="text-xs text-muted  mt-0.5">
                      {t('orders.qty')}: {item.quantity} × {formatCurrency(Number(item.price ?? 0))}
                    </p>
                  </div>
                  <p className="font-bold text-ink  text-sm shrink-0">
                    {formatCurrency(Number(item.price ?? 0) * Number(item.quantity ?? 0))}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Delivery Info */}
          {order.type === 'DELIVERY' && (order.deliveryAddress || order.deliveryZone) && (
            <div className="px-6 py-5">
              <h3 className="text-xs font-bold text-muted uppercase tracking-widest mb-3">{t('orders.deliveryDetails')}</h3>
              <div className="bg-canvas  rounded-tile p-4 space-y-2">
                {order.deliveryAddress && (
                  <div className="flex items-start gap-2">
                    <MapPinIcon className="w-4 h-4 text-action shrink-0 mt-0.5" />
                    <p className="text-sm text-ink ">{order.deliveryAddress}</p>
                  </div>
                )}
                {order.deliveryZone && (
                  <p className="text-sm text-muted  pl-6">{t('orders.zone')}: {order.deliveryZone}</p>
                )}
                <p className="text-sm text-muted  pl-6">
                  {t('orders.deliveryFee')}: <span className="font-semibold">{formatCurrency(Number(order.deliveryFee ?? 0))}</span>
                </p>
              </div>
            </div>
          )}

          {/* Payment Summary */}
          <div className="px-6 py-5">
            <h3 className="text-xs font-bold text-muted uppercase tracking-widest mb-3">{t('orders.paymentSummary')}</h3>
            <div className="bg-canvas   rounded-tile p-4 space-y-2.5">
              <div className="flex justify-between items-center text-sm">
                <span className="text-muted ">{t('orders.subtotal')}</span>
                <span className="font-medium text-ink ">{formatCurrency(Number(order.subtotal ?? 0))}</span>
              </div>
              {(order.deliveryFee ?? 0) > 0 && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted ">{t('orders.deliveryFee')}</span>
                  <span className="font-medium text-ink ">{formatCurrency(Number(order.deliveryFee ?? 0))}</span>
                </div>
              )}
              {(order.insuranceCoverage ?? 0) > 0 && (
                <div className="flex justify-between items-center text-sm">
                  <span className="text-action ">{t('orders.insuranceCoverage')}</span>
                  <span className="font-medium text-action ">-{formatCurrency(Number(order.insuranceCoverage ?? 0))}</span>
                </div>
              )}
              <div className="border-t border-rule  pt-2.5 flex justify-between items-center">
                <span className="font-bold text-ink ">{t('common.total')}</span>
                <span className="text-xl font-extrabold text-action">
                  {formatCurrency(Number(order.total ?? 0))} RWF
                </span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <BanknotesIcon className="w-4 h-4 text-muted" />
                  <span className="text-xs text-muted ">{paymentMethodLabel(order.paymentMethod, t)}</span>
                </div>
                <span
                  className="text-xs font-bold px-2.5 py-1 rounded-full"
                  style={
                    order.paymentStatus === 'COMPLETED' || order.paymentStatus === 'PAID'
                      ? { backgroundColor: 'var(--color-wash)', color: 'var(--color-action-press)' }
                      : { backgroundColor: 'var(--color-accent-wash)', color: 'var(--color-accent)' }
                  }
                >
                  {order.paymentStatus}
                </span>
              </div>
            </div>
          </div>

          {/* Prescription */}
          {order.prescription && (
            <div className="px-6 py-5">
              <h3 className="text-xs font-bold text-muted uppercase tracking-widest mb-3">{t('prescriptions.prescriptionsTitle')}</h3>
              <div className="flex items-center justify-between bg-canvas  rounded-tile p-4">
                <span className="text-sm text-ink  inline-flex items-center gap-2">
                  {t('common.status')}:
                  <StatusBadge status={order.prescription.status} />
                </span>
                {order.prescription.fileUrl && (
                  <a
                    href={order.prescription.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-ink  hover:underline"
                  >
                    {t('common.view')} →
                  </a>
                )}
              </div>
            </div>
          )}

          <div className="h-4" />
        </div>

        {/* Footer */}
        <div className="shrink-0 p-4 border-t border-rule  bg-tile  flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-3.5 rounded-tile font-bold text-sm text-muted  bg-canvas  hover:bg-rule :bg-rule transition-colors"
          >
            {t('common.close')}
          </button>
          <Link
            href={`/patient/orders/${order.id}`}
            className="flex-1 py-3.5 rounded-tile font-bold text-sm text-white bg-action hover:opacity-90 transition-opacity text-center flex items-center justify-center"
          >
            {t('orders2.manageOrder', 'Manage Order')}
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ─── Main Page ─── */
export default function OrdersPage() {
  const { t } = useTranslation();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);

  const [total, setTotal] = useState<number | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);

  // The API returns the newest 100 orders per page; X-Next-Cursor leads to the rest.
  const fetchOrders = useCallback(async () => {
    try {
      const page = await fetchPage<any>(api, '/orders/my-orders');
      setOrders(page.items);
      setTotal(page.total);
      setNextCursor(page.nextCursor);
    } catch {
      setOrders([]);
      setTotal(null);
      setNextCursor(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    setLoadMoreFailed(false);
    try {
      const page = await fetchPage<any>(api, '/orders/my-orders', { cursor: nextCursor });
      setOrders((prev) => {
        const seen = new Set(prev.map((o) => o.id));
        return [...prev, ...page.items.filter((o) => !seen.has(o.id))];
      });
      if (page.total !== null) setTotal(page.total);
      setNextCursor(page.items.length ? page.nextCursor : null);
    } catch {
      setLoadMoreFailed(true);
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const hasMore = nextCursor !== null;
  // Total comes from X-Total-Count; the per-status counts only know the loaded orders, so they are a lower bound until everything is loaded.
  const allCountN = total ?? orders.length;
  const allCount = String(allCountN);
  const pendingCount = countLabel(orders.filter((o) => PENDING_STATUSES.includes(o.status)).length, hasMore);
  const completedCount = countLabel(orders.filter((o) => COMPLETED_STATUSES.includes(o.status)).length, hasMore);

  const filteredOrders = orders.filter((order) => {
    if (filter === 'pending') return PENDING_STATUSES.includes(order.status);
    if (filter === 'completed') return COMPLETED_STATUSES.includes(order.status);
    return true;
  });

  if (loading) {
    return (
      <div className="space-y-3 pb-4">
        <PageHeader
          eyebrow={t('ptOrders.patientOrders', 'Patient · orders')}
          title={t('orders2.myOrders', 'My orders')}
          lede={t('orders2.trackManage', 'Track and manage your medication orders.')}
        />
        <SkeletonRows rows={4} />
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3 pb-4">
        <PageHeader
          eyebrow={t('ptOrders.patientOrders', 'Patient · orders')}
          title={t('orders2.myOrders', 'My orders')}
          lede={t('orders2.trackManage', 'Track and manage your medication orders.')}
          facts={[
            { label: t('ptOrders.allOrders', 'All orders'), value: allCount },
            { label: t('ptOrders.inProgress', 'In progress'), value: pendingCount },
            { label: t('ptOrders.completed', 'Completed'), value: completedCount },
          ]}
        />

        {/* Filters — chips, not metric tiles: the facts strip above already
            carries the counts, so repeating them as large cards fights it. */}
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['all', `${t('orders2.orderAll', 'All')} ${allCount}`],
            ['pending', `${t('orders2.orderActive', 'Active')} ${pendingCount}`],
            ['completed', `${t('orders2.orderCompleted', 'Completed')} ${completedCount}`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`min-h-11 rounded-full border px-3.5 py-1 text-[14px] transition-colors duration-150 ${
                filter === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted'
              }`}
            >
              {label}
            </button>
          ))}
          <span className="ml-auto text-[12px] text-muted">
            {hasMore ? `${orders.length} of ${allCountN}` : orders.length} {t('ptOrders.ordersNewestFirst', 'orders · newest first')}
          </span>
        </div>

        {/* Section label */}
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink ">
            {filter === 'all' ? t('orders2.allOrders') : filter === 'pending' ? t('orders2.inProgressOrders') : t('orders2.completedOrders')}
            <span className="ml-2 text-sm font-normal text-muted">({filteredOrders.length})</span>
          </h2>
        </div>

        {/* Orders List */}
        {filteredOrders.length === 0 ? (
          <EmptyState
            icon={<ClipboardDocumentListIcon className="h-5 w-5" />}
            title={t('orders2.noOrdersFound')}
            description={
              filter === 'pending'
                ? t('orders2.noActiveOrders')
                : filter === 'completed'
                  ? t('orders2.noCompletedOrders')
                  : t('orders2.ordersWillAppearOnce')
            }
            action={
              <Link href="/patient/find">
                <Button>{t('payLabel.findMedicineCta', 'Find medicine')}</Button>
              </Link>
            }
            className="rounded-tile border border-rule bg-tile"
          />
        ) : (
          <div className="ev-stagger space-y-3">
            {filteredOrders.map((order: any) => {
              const meta = getStatusMeta(order.status as OrderStatus, t);
              const date = new Date(order.createdAt);
              return (
                <button
                  key={order.id}
                  onClick={() => setSelectedOrder(order)}
                  className="ev-card ev-card--link group w-full overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                >
                  <div className="flex">
                    <div className={`w-1.5 shrink-0 rounded-l-2xl ${TONE_BAR[meta.tone]}`} />
                    <div className="flex-1 p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex min-w-0 items-center gap-2 mb-1.5">
                            <p className="truncate whitespace-nowrap text-xs font-bold text-muted tracking-wide uppercase">
                              #{order.orderNumber || order.id?.slice(0, 8)}
                            </p>
                            <StatusBadge status={order.status} label={meta.label} />
                          </div>

                          <p className="font-bold text-ink  text-base leading-snug mb-1">
                            {order.pharmacy?.name}
                          </p>

                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {order.orderItems?.slice(0, 2).map((item: any) => (
                              <span
                                key={item.id}
                                className="text-xs bg-wash  text-ink  px-2.5 py-1 rounded-control font-medium"
                              >
                                {item.medication?.name} ×{item.quantity}
                              </span>
                            ))}
                            {(order.orderItems?.length ?? 0) > 2 && (
                              <span className="text-xs bg-canvas  text-muted  px-2.5 py-1 rounded-control font-medium">
                                +{order.orderItems.length - 2} more
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-4">
                            <p className="text-xs text-muted">
                              {formatKigaliDate(date, uiLang())}
                            </p>
                            {/* The list endpoint does not always carry line items. Saying "0 items"
                                when the count is unknown asserts something false about the order. */}
                            {(order.orderItems?.length ?? 0) > 0 && (
                              <>
                                <span className="text-xs text-muted">•</span>
                                <p className="text-xs font-semibold text-muted">
                                  {order.orderItems.length} item{order.orderItems.length !== 1 ? 's' : ''}
                                </p>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <p className="text-lg font-extrabold text-ink  leading-none">
                            {formatCurrency(Number(order.total ?? 0))}
                          </p>
                          <div className="w-8 h-8 rounded-full bg-canvas  group-hover:bg-action flex items-center justify-center transition-colors">
                            <ChevronRightIcon className="w-4 h-4 text-muted group-hover:text-white transition-colors" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {hasMore && (
          <div className="flex flex-col items-center gap-1 pt-1">
            <button
              type="button"
              onClick={loadMore}
              disabled={loadingMore}
              className="min-h-11 rounded-control border border-rule-strong bg-tile px-4 text-sm font-semibold text-action hover:bg-wash disabled:opacity-60"
            >
              {loadingMore ? t('common.loading', 'Loading…') : t('orders2.loadMore', 'Load more orders')}
            </button>
            {loadMoreFailed && <p role="alert" className="text-[12px] text-muted">{t('orders2.loadMoreFailed', 'Could not load more orders. Try again.')}</p>}
          </div>
        )}
      </div>

      {selectedOrder && (
        <OrderDetailDialog order={selectedOrder} onClose={() => setSelectedOrder(null)} />
      )}
    </>
  );
}
