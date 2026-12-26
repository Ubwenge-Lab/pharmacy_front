// frontend/src/app/patient/orders/[id]/page.tsx

'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@/lib/currency';
import api from '@/lib/api';
import type { Order } from '@/types';
import { getErrorMessage } from '@/lib/errorHandler';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import StatusBadge from '@/components/shared/StatusBadge';
import PrescriptionScanPanel from '@/components/shared/PrescriptionScanPanel';
import toast from 'react-hot-toast';
import { ArrowLeftIcon, MapPinIcon, PhoneIcon } from '@heroicons/react/24/outline';
import PageHeader from '@/components/shell/PageHeader';
import { paymentMethodLabel } from '@/lib/paymentLabel';
import { ONLINE_PAYMENTS_ENABLED } from '@/lib/payments';
import { Button, Panel, SuccessCheck, Tag } from '@/components/ui';

const STATUS_LABEL_KEYS: Record<string, string> = {
  PENDING: 'orders2.statusPending',
  ACCEPTED: 'orders2.statusAccepted',
  PREPARING: 'orders2.statusPreparing',
  OUT_FOR_DELIVERY: 'orders2.statusOutForDelivery',
  READY_FOR_PICKUP: 'orders2.statusReadyForPickup',
  DELIVERED: 'orders2.statusDelivered',
  CANCELLED: 'orders2.statusCancelled',
  COMPLETED: 'orders2.orderCompleted',
};

const PAYMENT_STATUS_KEYS: Record<string, string> = {
  COMPLETED: 'orders2.paymentStatusCompleted',
  PAID: 'orders2.paymentStatusPaid',
  PENDING: 'orders2.paymentStatusPending',
  FAILED: 'orders2.paymentStatusFailed',
};

export default function OrderDetailsPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [justPlaced, setJustPlaced] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');

  // Payment states
  const [phoneNumber, setPhoneNumber] = useState('');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [otp, setOtp] = useState('');
  const [paymentId, setPaymentId] = useState<string | null>(null);

  useEffect(() => { fetchOrderDetails(); }, [params.id]);

  // Arriving from checkout (?placed=1): show a quiet confirmation, then tidy the address bar.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('placed') === '1') {
      setJustPlaced(true);
      url.searchParams.delete('placed');
      window.history.replaceState(null, '', url.pathname + url.search);
    }
  }, []);

  const fetchOrderDetails = async () => {
    try {
      const res = await api.get(`/orders/${params.id}`);
      setOrder(res.data);
    } catch {
      toast.error(t('errors.failedToLoadOrder'));
    } finally {
      setLoading(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!cancellationReason.trim()) { toast.error(t('orders2.provideCancellationReason')); return; }
    if (!confirm(t('orders.confirmCancel'))) return;
    setCancelling(true);
    try {
      await api.patch(`/orders/${params.id}/cancel`, { cancellationReason: cancellationReason.trim() });
      toast.success(t('success.orderCancelled'));
      fetchOrderDetails();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally { setCancelling(false); }
  };

  const handlePayment = async () => {
    if (!order) return;
    if (['MTN_MOMO', 'AIRTEL_MONEY'].includes(order.paymentMethod) && !phoneNumber) {
      toast.error(t('orders.enterMobileNumber'));
      return;
    }
    setProcessingPayment(true);
    try {
      const res = await api.post('/payments/initiate', {
        orderId: order.id,
        phoneNumber,
      });
      // Handle the payment provider's response
      if (res.data.meta?.authorization?.mode === 'otp') {
        setShowOtpInput(true);
        setPaymentId(res.data.paymentId);
        toast.success(t('orders.enterOtpSent'));
      } else if (res.data?.data?.link) {
        // Card payment standard link
        window.open(res.data.data.link, '_blank');
        toast.success(t('orders.redirectingPayment'));
      } else {
        toast.success(t('Payment initiated. Check your phone to approve.'));
        // We can poll here or have user click a verify button.
        // In the interest of simplicity we let the user await the prompt.
      }
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp) return;
    setProcessingPayment(true);
    try {
      await api.post('/payments/validate-otp', {
        paymentId,
        otp,
      });
      toast.success(t('orders2.paymentCompleted'));
      setShowOtpInput(false);
      fetchOrderDetails();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setProcessingPayment(false);
    }
  };

  const canCancel = order && !['PREPARING', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP', 'DELIVERED', 'COMPLETED', 'CANCELLED'].includes(order.status);

  if (loading) return <div className="min-h-screen flex items-center justify-center"><LoadingSpinner /></div>;

  if (!order) return <div className="text-center py-12"><p className="text-muted">{t('orders.notFound')}</p></div>;

  const statusSteps = order.type === 'DELIVERY'
    ? ['PENDING', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']
    : ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'COMPLETED'];

  const getCurrentStatusIndex = () => {
    if (!order) return -1;
    if (order.status === 'COMPLETED') {
      return statusSteps.length - 1;
    }
    return statusSteps.indexOf(order.status);
  };

  const inputCls = 'min-h-[44px] w-full rounded-control border border-rule bg-tile px-3 py-2 text-[14px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 ';
  const itemCount = (order.orderItems ?? []).reduce((n: number, i: any) => n + Number(i.quantity ?? 0), 0);
  const paid = order.paymentStatus === 'COMPLETED' || order.paymentStatus === 'PAID';
  const sectionLabel = 'text-[12px] font-semibold uppercase tracking-[0.14em] text-muted';

  return (
    <div className="space-y-3">
      <button onClick={() => router.back()} className="flex min-h-[44px] items-center gap-1.5 text-[14px] text-muted transition-colors duration-100 hover:text-ink sm:min-h-0">
        <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden /> {t('common.back', 'Back')}
      </button>

      {justPlaced && (
        <div role="status" className="ev-pop flex items-center gap-3 rounded-tile border border-brass/40 bg-brass-wash p-3.5">
          <SuccessCheck />
          <div className="min-w-0">
            <p className="font-display text-[18px] leading-tight text-ink">{t('orders2.placedTitle', 'Order placed')}</p>
            <p className="text-[14px] text-muted">{t('orders2.placedBody', 'The pharmacy will confirm it shortly. You can follow it here.')}</p>
          </div>
        </div>
      )}

      <PageHeader
        eyebrow={t('ptOrdersId.patientOrders', 'Patient - Orders')}
        title={`${t('orders.orderNumber', 'Order')} #${order.orderNumber || order.id.slice(0, 8)}`}
        lede={new Date(order.createdAt).toLocaleString()}
        actions={<StatusBadge status={order.status} label={t(STATUS_LABEL_KEYS[order.status] ?? 'orders2.statusPending')} size="md" />}
        facts={[
          { label: t('ptOrdersId.pharmacy', 'Pharmacy'), value: order.pharmacy?.name ?? 'Not recorded' },
          { label: t('ptOrdersId.items', 'Items'), value: String(itemCount) },
          { label: t('ptOrdersId.total', 'Total'), value: formatCurrency(Number(order.total ?? 0)) },
          { label: t('ptOrdersId.payment', 'Payment'), value: paid ? 'Paid' : t(PAYMENT_STATUS_KEYS[order.paymentStatus ?? ''] ?? order.paymentStatus ?? 'Not recorded') },
        ]}
      />

      {order.status !== 'CANCELLED' ? (
        <Panel className="p-4">
          <ol className="flex items-start justify-between gap-1">
            {statusSteps.map((status, index) => {
              const currentIdx = getCurrentStatusIndex();
              const isComplete = currentIdx >= index;
              const isCurrent = order.status === status || (order.status === 'COMPLETED' && index === statusSteps.length - 1);
              return (
                <li key={status} className="flex flex-1 flex-col items-center gap-1.5 text-center" aria-current={isCurrent ? 'step' : undefined}>
                  <span className={`grid h-7 w-7 place-items-center rounded-full border text-[12px] font-semibold ${isComplete ? 'border-action bg-action text-white' : 'border-rule bg-canvas text-muted'} ${isCurrent ? 'ring-2 ring-action/30' : ''}`}>
                    {isComplete ? '\u2713' : index + 1}
                  </span>
                  <span className={`text-[12px] leading-tight ${isComplete ? 'font-semibold text-ink' : 'text-muted'}`}>{t(STATUS_LABEL_KEYS[status] ?? status)}</span>
                </li>
              );
            })}
          </ol>
        </Panel>
      ) : (
        order.cancellationReason && (
          <Panel className="border-accent/30 bg-accent-wash p-3.5">
            <p className="text-[14px] font-semibold text-alert">{t('orders2.cancellationReason', 'Cancellation reason')}</p>
            <p className="mt-0.5 text-[14px] text-ink">{order.cancellationReason}</p>
          </Panel>
        )
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="space-y-3">
          <Panel className="overflow-hidden p-0">
            <div className="border-b border-rule px-4 py-2"><h2 className={sectionLabel}>{t('orders.medications', 'Medicines')}</h2></div>
            <div className="divide-y divide-rule">
              {order.orderItems?.map((item: any) => (
                <div key={item.id} className="flex items-baseline justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-ink">{item.medication.name}</p>
                    <p className="text-[12px] text-muted">{t('orders.quantity', 'Qty')}: {item.quantity} x {formatCurrency(Number(item.price ?? 0))}</p>
                  </div>
                  <p className="shrink-0 text-[14px] font-semibold tabular-nums text-ink">{formatCurrency(Number(item.price ?? 0) * Number(item.quantity ?? 0))}</p>
                </div>
              ))}
            </div>
            <p className="border-t border-rule px-4 py-2 text-[12px] tabular-nums text-muted">{t('ptOrdersId.endOfItems', 'End of items -')} {order.orderItems?.length ?? 0} of {order.orderItems?.length ?? 0}</p>
          </Panel>

          <Panel className="p-4">
            <h2 className={sectionLabel}>{t('orders.pharmacyInfo', 'Pharmacy')}</h2>
            <p className="mt-1.5 text-[14px] font-semibold text-ink">{order.pharmacy?.name}</p>
            <p className="mt-1 flex items-start gap-2 text-[14px] text-muted"><MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {order.pharmacy?.address}</p>
            <p className="mt-1 flex items-center gap-2 text-[14px] text-muted"><PhoneIcon className="h-3.5 w-3.5 shrink-0" aria-hidden /> {order.pharmacy?.phone}</p>
          </Panel>

          {order.type === 'DELIVERY' && (
            <Panel className="p-4">
              <h2 className={sectionLabel}>{t('orders.deliveryInfo', 'Delivery')}</h2>
              <dl className="mt-1.5 space-y-1 text-[14px] text-ink">
                <div className="flex gap-2"><dt className="text-muted">{t('orders.address', 'Address')}:</dt><dd>{order.deliveryAddress}</dd></div>
                {order.deliveryZone && <div className="flex gap-2"><dt className="text-muted">{t('orders.zone', 'Zone')}:</dt><dd>{order.deliveryZone}</dd></div>}
                <div className="flex gap-2"><dt className="text-muted">{t('orders.fee', 'Fee')}:</dt><dd>{formatCurrency(Number(order.deliveryFee ?? 0))}</dd></div>
              </dl>
            </Panel>
          )}

          {order.prescription && (
            <Panel className="p-4">
              <h2 className={sectionLabel}>{t('orders2.prescriptionInfo', 'Prescription')}</h2>
              <div className="mt-1.5 flex items-center gap-2 text-[14px] text-ink">
                <StatusBadge status={order.prescription.status} />
              </div>
              <div className="mt-2">
                {order.prescription.id && <PrescriptionScanPanel prescriptionId={order.prescription.id} canUpload />}
              </div>
            </Panel>
          )}

          {canCancel && (
            <Panel className="space-y-2.5 p-4">
              <h2 className={sectionLabel}>{t('orders2.cancelOrder', 'Cancel this order')}</h2>
              <textarea
                value={cancellationReason}
                onChange={(e) => setCancellationReason(e.target.value)}
                placeholder={t('orders2.cancellationReason', 'Reason for cancelling')}
                aria-label={t('orders2.cancellationReason', 'Reason for cancelling')}
                className="w-full resize-none rounded-control border border-rule bg-tile px-3 py-2 text-[14px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30"
                rows={3}
              />
              <Button variant="danger" onClick={handleCancelOrder} disabled={cancelling || !cancellationReason.trim()} className="w-full">
                {cancelling ? t('orders.cancelling', 'Cancelling') : t('orders.cancelOrder', 'Cancel order')}
              </Button>
            </Panel>
          )}
        </div>

        <Panel className="space-y-2 p-4">
          <h2 className={sectionLabel}>{t('orders.paymentSummary', 'Payment')}</h2>
          <div className="space-y-1.5 text-[14px] text-ink">
            <div className="flex justify-between"><span className="text-muted">{t('orders.subtotal', 'Subtotal')}</span><span className="tabular-nums">{formatCurrency(Number(order.subtotal ?? 0))}</span></div>
            {(order.deliveryFee ?? 0) > 0 && (
              <div className="flex justify-between"><span className="text-muted">{t('orders.deliveryFee', 'Delivery')}</span><span className="tabular-nums">{formatCurrency(Number(order.deliveryFee ?? 0))}</span></div>
            )}
            {(order.insuranceCoverage ?? 0) > 0 && (
              <div className="flex justify-between text-action"><span>{t('orders.insuranceCoverage', 'Insurance')}</span><span className="tabular-nums">-{formatCurrency(Number(order.insuranceCoverage ?? 0))}</span></div>
            )}
            <div className="flex justify-between border-t border-rule pt-2 text-[14px] font-semibold">
              <span>{t('orders.total', 'Total')}</span>
              <span className="font-display text-[19px] tabular-nums text-action">{formatCurrency(Number(order.total ?? 0))}</span>
            </div>
          </div>
          <dl className="space-y-1.5 text-[14px]">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">{t('orders.paymentMethod', 'Method')}</dt>
              <dd className="text-ink">{paymentMethodLabel(order.paymentMethod, t)}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted">{t('orders2.paymentStatus', 'Status')}</dt>
              <dd>
                <Tag tone={paid ? 'positive' : order.paymentStatus === 'FAILED' ? 'alert' : 'caution'}>
                  <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${paid ? 'bg-action' : order.paymentStatus === 'FAILED' ? 'bg-alert' : 'bg-amber'}`} />
                  {t(PAYMENT_STATUS_KEYS[order.paymentStatus ?? ''] ?? order.paymentStatus ?? 'orders2.paymentStatusPending')}
                </Tag>
              </dd>
            </div>
          </dl>

          {order.paymentStatus === 'PENDING' && order.status !== 'CANCELLED' && !ONLINE_PAYMENTS_ENABLED && (
            <div className="space-y-1 border-t border-rule pt-3" data-testid="cash-at-pickup">
              <h3 className="text-[14px] font-semibold text-ink">
                {order.type === 'DELIVERY' ? t('payLabel.cashOnDeliveryTitle', 'Pay cash on delivery') : t('payLabel.cashAtPickupTitle', 'Pay cash at pickup')}
              </h3>
              <p className="text-[14px] text-muted">
                {order.type === 'DELIVERY'
                  ? t('payLabel.cashOnDeliveryNote', 'No online payment is needed. You pay the courier in cash when your order arrives.')
                  : t('payLabel.cashAtPickupNote', 'No online payment is needed. You pay the pharmacy at the counter when you collect.')}
              </p>
            </div>
          )}

          {order.paymentStatus === 'PENDING' && order.status !== 'CANCELLED' && ONLINE_PAYMENTS_ENABLED && (
            <div className="space-y-2.5 border-t border-rule pt-3">
              <h3 className="text-[14px] font-semibold text-ink">{t('orders2.completeYourPayment', 'Complete your payment')}</h3>
              {!showOtpInput ? (
                <>
                  {['MTN_MOMO', 'AIRTEL_MONEY'].includes(order.paymentMethod) && (
                    <div>
                      <label htmlFor="pay-phone" className="mb-1 block text-[14px] font-semibold text-ink">{t('orders2.paymentPhone', 'Phone number for the payment')}</label>
                      <input id="pay-phone" type="tel" autoComplete="tel" inputMode="tel" placeholder="078XXXXXXX" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className={inputCls} />
                    </div>
                  )}
                  <Button onClick={handlePayment} disabled={processingPayment} className="w-full">
                    {processingPayment ? t('orders.processing', 'Processing') : `${t('orders.payNow', 'Pay {amount}').replace('{amount}', formatCurrency(Number(order.total ?? 0)))}`}
                  </Button>
                </>
              ) : (
                <>
                  <div>
                    <label htmlFor="otp" className="mb-1 block text-[14px] font-semibold text-ink">{t('orders2.enterOtp', 'Enter the code')}</label>
                    <input id="otp" type="text" inputMode="numeric" placeholder="123456" value={otp} onChange={(e) => setOtp(e.target.value)} className={inputCls} />
                  </div>
                  <Button onClick={handleVerifyOtp} disabled={processingPayment || !otp} className="w-full">
                    {processingPayment ? t('orders.verifying', 'Verifying') : t('orders.submitOtp', 'Submit code')}
                  </Button>
                </>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
