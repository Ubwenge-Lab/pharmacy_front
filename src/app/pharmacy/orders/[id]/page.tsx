// frontend/src/app/pharmacy/orders/[id]/page.tsx
'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import type { Order } from '@/types';
import toast from 'react-hot-toast';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { ArrowLeftIcon, MapPinIcon, PhoneIcon, DocumentTextIcon } from '@heroicons/react/24/outline';
import { getErrorMessage } from '@/lib/errorHandler';
import { formatCurrency } from '@/lib/currency';
import { Button, Dialog, EmptyState, Panel, Table, Tag, Td, Th, Tr } from '@/components/ui';

/**
 * One order, and the single decision it is waiting on.
 *
 * The next step is a filled button and the cancel path is quiet - they were
 * previously two equally loud coloured buttons, and the step forward was
 * labelled with the status enum when it had no translation.
 *
 * Money comes from formatCurrency throughout; the old page printed raw
 * toLocaleString() with "RWF" appended, which read differently in each cell.
 */

const STATUS_FLOW = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'COMPLETED'];
const DELIVERY_STATUS_FLOW = ['PENDING', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'COMPLETED'];

const statusLabel = (s: string) => s.replace(/_/g, ' ').toLowerCase();

function statusTone(s: string): 'neutral' | 'positive' | 'alert' | 'action' {
  if (s === 'PENDING') return 'action';
  if (s === 'COMPLETED' || s === 'DELIVERED') return 'positive';
  if (s === 'CANCELLED' || s === 'REJECTED') return 'alert';
  return 'neutral';
}

export default function PharmacyOrderDetailPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);

  const fetchOrder = useCallback(async () => {
    try {
      const res = await api.get(`/orders/${params.id}`);
      setOrder(res.data?.data ?? res.data);
    } catch {
      toast.error(t('errors.failedToLoadOrder', 'Could not load this order.'));
    } finally {
      setLoading(false);
    }
  }, [params.id, t]);

  useEffect(() => {
    fetchOrder();
  }, [fetchOrder]);

  const handleUpdateStatus = async (status: string, label: string) => {
    setActionLoading(true);
    try {
      await api.patch(`/orders/${params.id}/status`, { status });
      toast.success(label);
      fetchOrder();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectReason.trim()) {
      toast.error(t('form.provideReason', 'Give a reason - the customer sees it.'));
      return;
    }
    setActionLoading(true);
    try {
      await api.patch(`/orders/${params.id}/cancel`, { cancellationReason: rejectReason });
      toast.success(t('success.orderCancelled2', 'Order cancelled'));
      setShowReject(false);
      fetchOrder();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <LoadingSpinner />
      </div>
    );
  }

  if (!order) {
    return (
      <Panel>
        <EmptyState
          title={t('orders2.notFound', 'This order no longer exists')}
          description={t('orders2.notFoundHint', 'It may have been removed. Go back to the list.')}
          action={
            <Button variant="secondary" onClick={() => router.push('/pharmacy/orders')}>
              {t('orders2.backToOrders', 'Back to orders')}
            </Button>
          }
        />
      </Panel>
    );
  }

  const flow = order.type === 'DELIVERY' ? DELIVERY_STATUS_FLOW : STATUS_FLOW;
  const currentIdx = flow.indexOf(order.status);
  const closed = order.status === 'CANCELLED' || order.status === 'COMPLETED';
  const next = !closed && currentIdx >= 0 && currentIdx < flow.length - 1 ? flow[currentIdx + 1] : null;

  const nextLabel: Record<string, string> = {
    ACCEPTED: t('pharmacyOwner.acceptOrder', 'Accept order'),
    PREPARING: t('pharmacyOwner.startPreparing', 'Start preparing'),
    READY_FOR_PICKUP: t('pharmacyOwner.markReadyForPickup', 'Mark ready for pickup'),
    OUT_FOR_DELIVERY: t('pharmacyOwner.dispatchForDelivery', 'Dispatch for delivery'),
    COMPLETED: t('pharmacyOwner.markCompleted', 'Mark completed'),
    DELIVERED: t('pharmacyOwner.markDelivered', 'Mark delivered'),
  };

  return (
    <div className="space-y-3">
      <button
        onClick={() => router.push('/pharmacy/orders')}
        className="flex items-center gap-1.5 text-[11.5px] text-muted transition-colors hover:text-ink"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden />
        {t('orders2.backToOrders', 'Back to orders')}
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[20px] leading-tight tracking-[-0.02em] text-ink">
            {[order.patient?.firstName, order.patient?.lastName].filter(Boolean).join(' ') || 'Walk-in customer'}
          </h1>
          <p className="mt-0.5 text-[11.5px] text-muted">
            <span className="font-mono text-[11px] text-ink">{order.orderNumber || `#${order.id?.slice(0, 8)}`}</span>
            {' · '}
            {new Date(order.createdAt).toLocaleString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
            {' · '}
            {(order.type ?? 'pickup').toLowerCase()}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Tag tone={statusTone(order.status)}>{statusLabel(order.status)}</Tag>
          {next && (
            <Button
              size="sm"
              loading={actionLoading}
              onClick={() => handleUpdateStatus(next, nextLabel[next] ?? statusLabel(next))}
            >
              {nextLabel[next] ?? statusLabel(next)}
            </Button>
          )}
          {!closed && (
            <Button size="sm" variant="quiet" onClick={() => setShowReject(true)} disabled={actionLoading}>
              {t('orders2.rejectOrder', 'Cancel order')}
            </Button>
          )}
        </div>
      </div>

      {/* Progress — the states this order still has to pass through */}
      {order.status !== 'CANCELLED' && (
        <Panel className="px-3.5 py-3">
          <ol className="flex items-center gap-1 overflow-x-auto">
            {flow.map((s, i) => {
              const done = i <= currentIdx;
              return (
                <li key={s} className="flex shrink-0 items-center gap-1">
                  <div className="flex flex-col items-center gap-1">
                    <span
                      className={
                        'grid h-5 w-5 place-items-center rounded-full text-[9px] font-bold ' +
                        (done ? 'bg-action text-white' : 'border border-rule bg-canvas text-muted')
                      }
                      aria-hidden
                    >
                      {done ? '✓' : i + 1}
                    </span>
                    <span
                      className={
                        'max-w-[76px] text-center text-[9.5px] leading-tight ' +
                        (done ? 'font-semibold text-ink' : 'text-muted')
                      }
                    >
                      {statusLabel(s)}
                    </span>
                  </div>
                  {i < flow.length - 1 && (
                    <span className={'mb-3 h-px w-6 ' + (i < currentIdx ? 'bg-action' : 'bg-rule')} aria-hidden />
                  )}
                </li>
              );
            })}
          </ol>
        </Panel>
      )}

      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <Panel className="overflow-hidden">
          <div className="border-b border-rule px-3.5 py-2.5">
            <h2 className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('orders2.items', 'Medications')}
            </h2>
          </div>

          {order.orderItems?.length ? (
            <>
              <Table>
                <thead>
                  <tr>
                    <Th>{t('orders2.item', 'Item')}</Th>
                    <Th className="text-center">Qty</Th>
                    <Th className="text-right">{t('orders2.unitPrice', 'Unit price')}</Th>
                    <Th className="text-right">{t('cart.total', 'Total')}</Th>
                  </tr>
                </thead>
                <tbody>
                  {order.orderItems.map((item: any) => (
                    <Tr key={item.id}>
                      <Td>
                        <p className="text-[12.5px] font-medium text-ink">{item.medication?.name ?? 'Unknown item'}</p>
                        {item.medication?.requiresPrescription && (
                          <span className="text-[10px] uppercase tracking-[0.06em] text-accent">prescription</span>
                        )}
                      </Td>
                      <Td className="text-center tabular-nums">{item.quantity}</Td>
                      <Td className="text-right tabular-nums">{formatCurrency(Number(item.unitPrice || item.price))}</Td>
                      <Td className="text-right font-semibold tabular-nums text-ink">
                        {formatCurrency(Number(item.unitPrice || item.price) * item.quantity)}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>

              <div className="space-y-1 border-t border-rule px-3.5 py-2.5 text-[12px]">
                <div className="flex justify-between text-muted">
                  <span>{t('orders2.subtotal', 'Subtotal')}</span>
                  <span className="tabular-nums">{formatCurrency(Number(order.subtotal || 0))}</span>
                </div>
                {(order.deliveryFee ?? 0) > 0 && (
                  <div className="flex justify-between text-muted">
                    <span>{t('orders2.deliveryFee', 'Delivery fee')}</span>
                    <span className="tabular-nums">{formatCurrency(Number(order.deliveryFee ?? 0))}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-rule pt-1.5 text-[13px] font-semibold text-ink">
                  <span>{t('cart.total', 'Total')}</span>
                  <span className="tabular-nums">{formatCurrency(Number(order.total || 0))}</span>
                </div>
              </div>
            </>
          ) : (
            <EmptyState
              title={t('orders2.noItems', 'No items on this order')}
              description={t('orders2.noItemsHint', 'The order was saved without line items.')}
            />
          )}
        </Panel>

        <div className="space-y-2.5">
          <Panel className="p-3.5">
            <h2 className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('orders2.patientInfo', 'Customer')}
            </h2>
            <div className="mt-2 space-y-1.5 text-[12px]">
              <p className="font-semibold text-ink">
                {[order.patient?.firstName, order.patient?.lastName].filter(Boolean).join(' ') || 'Walk-in customer'}
              </p>
              {(order.patient?.user?.email || order.patient?.email) && (
                <p className="truncate text-muted">{order.patient?.user?.email || order.patient?.email}</p>
              )}
              {order.patient?.phone && (
                <p className="flex items-center gap-1.5 text-muted">
                  <PhoneIcon className="h-3.5 w-3.5" aria-hidden />
                  {order.patient.phone}
                </p>
              )}
              {order.type === 'DELIVERY' && order.deliveryAddress && (
                <p className="flex items-start gap-1.5 text-muted">
                  <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span>{order.deliveryAddress}</span>
                </p>
              )}
            </div>
          </Panel>

          <Panel className="p-3.5">
            <h2 className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('orders2.payment', 'Payment')}
            </h2>
            <div className="mt-2 flex items-center justify-between gap-2 text-[12px]">
              <span className="text-muted">{order.paymentMethod?.replace(/_/g, ' ').toLowerCase() ?? 'not recorded'}</span>
              <Tag tone={order.paymentStatus === 'PAID' ? 'positive' : 'neutral'}>
                {order.paymentStatus?.toLowerCase() ?? 'unknown'}
              </Tag>
            </div>
          </Panel>

          <Panel className="p-3.5">
            <h2 className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('orders2.prescription', 'Prescription')}
            </h2>
            {order.prescription ? (
              <div className="mt-2 space-y-2">
                <Tag tone={statusTone(order.prescription.status)}>{statusLabel(order.prescription.status)}</Tag>
                {order.prescription.fileUrl && (
                  <a
                    href={order.prescription.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-[12px] text-action underline-offset-2 hover:underline"
                  >
                    <DocumentTextIcon className="h-3.5 w-3.5" aria-hidden />
                    {t('orders2.viewPrescription', 'View prescription')}
                  </a>
                )}
              </div>
            ) : (
              <p className="mt-2 text-[11.5px] text-muted">
                {t('orders2.noPrescriptionAttached', 'None attached to this order.')}
              </p>
            )}
          </Panel>
        </div>
      </div>

      <Dialog
        open={showReject}
        onClose={() => setShowReject(false)}
        title={t('orders2.rejectOrder', 'Cancel this order?')}
        description={t(
          'orders2.rejectHint',
          'The customer sees the reason. Stock stays untouched until you cancel from the order record.',
        )}
        footer={
          <>
            <Button variant="quiet" onClick={() => setShowReject(false)}>
              {t('common.cancel', 'Back')}
            </Button>
            <Button variant="danger" onClick={handleReject} loading={actionLoading} disabled={!rejectReason.trim()}>
              {t('staffPages.confirmRejection', 'Confirm cancellation')}
            </Button>
          </>
        }
      >
        <label htmlFor="cancel-reason" className="text-[11px] font-semibold text-ink">
          {t('orders2.reason', 'Reason')}
        </label>
        <textarea
          id="cancel-reason"
          value={rejectReason}
          onChange={(e) => setRejectReason(e.target.value)}
          rows={3}
          placeholder={t('checkout2.rejectReasonPlaceholder', 'Explain why, so the customer understands.')}
          className="mt-1 w-full resize-none rounded-control border border-rule-strong bg-tile px-2.5 py-2 text-[12px] text-ink placeholder:text-muted/70 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
        />
      </Dialog>
    </div>
  );
}
