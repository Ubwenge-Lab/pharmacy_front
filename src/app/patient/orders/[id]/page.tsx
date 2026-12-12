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
import toast from 'react-hot-toast';
import { ArrowLeftIcon, MapPinIcon, PhoneIcon } from '@heroicons/react/24/outline';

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

const PAYMENT_METHOD_KEYS: Record<string, string> = {
  MTN_MOMO: 'cashier.method_mtn_momo',
  AIRTEL_MONEY: 'cashier.method_airtel_money',
  CASH: 'cashier.method_cash',
  CARD: 'cashier.method_card',
  INSURANCE: 'cashier.method_insurance',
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
  const [cancelling, setCancelling] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');

  // Payment states
  const [phoneNumber, setPhoneNumber] = useState('');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [showOtpInput, setShowOtpInput] = useState(false);
  const [otp, setOtp] = useState('');
  const [paymentId, setPaymentId] = useState<string | null>(null);

  useEffect(() => { fetchOrderDetails(); }, [params.id]);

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
      // Handle Flutterwave responses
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

  return (
    <div className="max-w-4xl mx-auto space-y-6">
    <button onClick={() => router.back()} className="flex items-center gap-1.5 text-[11.5px] text-muted transition-colors hover:text-ink">
      <ArrowLeftIcon className="w-5 h-5" /> {t('common.back')}
      </button>

    {/* Order Header */}
      <div className="bg-linear-to-r from-action-press to-action rounded-tile shadow-xl p-8 text-white">
      <div className="flex justify-between items-start flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold mb-2">
            {t('orders.orderNumber')}: #{order.orderNumber || order.id.slice(0, 8)}
            </h1>
          <p className="text-muted">{new Date(order.createdAt).toLocaleString()}</p>
        </div>
        <StatusBadge status={order.status} label={t(STATUS_LABEL_KEYS[order.status] ?? 'orders2.statusPending')} size="md" />
      </div>

      {order.status !== 'CANCELLED' && (
          <div className="mt-8">
          <div className="flex justify-between items-center">
            {statusSteps.map((status, index) => {
                const currentIdx = getCurrentStatusIndex();
                const isComplete = currentIdx >= index;
                const isCurrent = order.status === status || (order.status === 'COMPLETED' && index === statusSteps.length - 1);
                return (
                  <div key={status} className="flex flex-col items-center flex-1">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold transition-all ${isComplete ? 'bg-tile text-ink shadow-lg' : 'bg-tile/30 text-white/70'} ${isCurrent ? 'ring-4 ring-white/50 scale-110' : ''}`}>
                    {isComplete ? '✓' : index + 1}
                    </div>
                  <p className="text-xs mt-2 text-center text-white/90 font-medium">{t(STATUS_LABEL_KEYS[status] ?? status)}</p>
                </div>
              );
              })}
            </div>
        </div>
      )}

        {order.status === 'CANCELLED' && order.cancellationReason && (
          <div className="mt-6 bg-accent-wash0/20 backdrop-blur-sm rounded-control p-4 border border-red-300/30">
          <p className="text-sm font-semibold mb-1">{t('orders2.cancellationReason')}</p>
          <p className="text-sm text-white/90">{order.cancellationReason}</p>
        </div>
      )}
      </div>

    {/* Pharmacy Info */}
      <div className="bg-tile rounded-tile shadow-lg p-6">
      <h2 className="font-bold text-xl mb-4 text-ink ">{t('orders.pharmacyInfo')}</h2>
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-action-press/10 rounded-control flex items-center justify-center"></div>
          <p className="font-semibold text-ink ">{order.pharmacy.name}</p>
        </div>
        <div className="flex items-start gap-3 text-muted ">
          <MapPinIcon className="w-5 h-5 mt-0.5 shrink-0" />
          <span>{order.pharmacy.address}</span>
        </div>
        <div className="flex items-center gap-3 text-muted ">
          <PhoneIcon className="w-5 h-5 shrink-0" />
          <span>{order.pharmacy.phone}</span>
        </div>
      </div>
    </div>

    {/* Medications */}
      <div className="bg-tile rounded-tile shadow-lg p-6">
      <h2 className="font-bold text-xl mb-4 text-ink ">{t('orders.medications')}</h2>
      <div className="space-y-4">
        {order.orderItems?.map((item: any) => (
            <div key={item.id} className="flex justify-between items-center border-b border-rule pb-4 last:border-0">
            <div className="flex-1">
              <p className="font-semibold text-ink ">{item.medication.name}</p>
              <p className="text-sm text-muted ">
                {t('orders.quantity')}: {item.quantity} × {formatCurrency(Number(item.price ?? 0))}
                </p>
            </div>
            <p className="font-bold text-lg bg-linear-to-r from-action-press to-action bg-clip-text text-transparent">
              {formatCurrency(Number(item.price ?? 0) * Number(item.quantity ?? 0))}
              </p>
          </div>
        ))}
        </div>
    </div>

    {/* Delivery Info */}
      {order.type === 'DELIVERY' && (
        <div className="bg-tile rounded-tile shadow-lg p-6">
        <h2 className="font-bold text-xl mb-4 text-ink ">{t('orders.deliveryInfo')} </h2>
        <div className="space-y-2 text-ink ">
          <p><strong>{t('orders.address')}:</strong> {order.deliveryAddress}</p>
          {order.deliveryZone && <p><strong>{t('orders.zone')}:</strong> {order.deliveryZone}</p>}
            <p><strong>{t('orders.fee')}:</strong> {formatCurrency(Number(order.deliveryFee ?? 0))}</p>
        </div>
      </div>
    )}

      {/* Payment Summary */}
      <div className="bg-linear-to-br from-action-press/5 to-action/5  rounded-tile shadow-lg p-6">
      <h2 className="font-bold text-xl mb-4 text-ink ">{t('orders.paymentSummary')}</h2>
      <div className="space-y-3">
        <div className="flex justify-between text-ink ">
          <span>{t('orders.subtotal')}</span><span>{formatCurrency(Number(order.subtotal ?? 0))}</span>
        </div>
        {(order.deliveryFee ?? 0) > 0 && (
            <div className="flex justify-between text-ink ">
            <span>{t('orders.deliveryFee')}</span><span>{formatCurrency(Number(order.deliveryFee ?? 0))}</span>
          </div>
        )}
          {(order.insuranceCoverage ?? 0) > 0 && (
            <div className="flex justify-between text-action ">
            <span>{t('orders.insuranceCoverage')}</span><span>-{formatCurrency(Number(order.insuranceCoverage ?? 0))}</span>
          </div>
        )}
          <div className="border-t-2 border-rule-strong pt-3 flex justify-between font-bold text-xl">
          <span className="text-ink ">{t('orders.total')}</span>
          <span className="bg-linear-to-r from-action-press to-action bg-clip-text text-transparent">
            {formatCurrency(Number(order.total ?? 0))}
            </span>
        </div>
        <p className="text-sm text-muted pt-2">
          {t('orders.paymentMethod')}: {t(PAYMENT_METHOD_KEYS[order.paymentMethod] ?? order.paymentMethod)}
          </p>
        <p className="text-sm text-muted ">
          {t('orders2.paymentStatus')}: <span className={`font-semibold ${order.paymentStatus === 'COMPLETED' || order.paymentStatus === 'PAID' ? 'text-action' : 'text-accent'}`}>{t(PAYMENT_STATUS_KEYS[order.paymentStatus ?? ''] ?? order.paymentStatus ?? '')}</span>
        </p>

        {order.paymentStatus === 'PENDING' && order.status !== 'CANCELLED' && (
          <div className="mt-4 pt-4 border-t border-action/20 ">
            <h3 className="font-semibold text-ink mb-3 flex items-center gap-2">
              <span className="text-xl">💳</span> {t('orders2.completeYourPayment')}
            </h3>
            
            {!showOtpInput ? (
              <div className="space-y-3">
                {['MTN_MOMO', 'AIRTEL_MONEY'].includes(order.paymentMethod) && (
                  <div>
                    <label className="block text-xs font-semibold text-ink mb-1">{t('orders2.mobileMoneyNumber')}</label>
                    <input
                      type="text"
                      placeholder="e.g. 078XXXXXXX"
                      value={phoneNumber}
                      onChange={(e) => setPhoneNumber(e.target.value)}
                      className="w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                    />
                  </div>
                )}
                
                <button
                  onClick={handlePayment}
                  disabled={processingPayment}
                  className="w-full bg-action text-white py-2.5 rounded-control font-semibold hover:bg-action-press text-sm shadow transition-all disabled:opacity-50"
                >
                  {processingPayment ? t('orders.processing') : `${t('orders.payNow').replace('{amount}', formatCurrency(Number(order.total ?? 0)))}`}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-ink mb-1">{t('orders2.enterOtp')}</label>
                  <input
                    type="text"
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                  />
                </div>
                <button
                  onClick={handleVerifyOtp}
                  disabled={processingPayment || !otp}
                  className="w-full bg-action text-white py-2.5 rounded-control font-semibold hover:bg-action-press text-sm shadow transition-all disabled:opacity-50"
                >
                  {processingPayment ? t('orders.verifying') : t('orders.submitOtp')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>

    {/* Prescription Info */}
      {order.prescription && (
        <div className="bg-tile rounded-tile shadow-lg p-6">
        <h2 className="font-bold text-xl mb-4 text-ink ">{t('orders2.prescriptionInfo')}</h2>
        <div className="space-y-2 text-ink ">
          <p className="flex items-center gap-2"><strong>{t('orders2.status')}</strong> <StatusBadge status={order.prescription.status} /></p>
          {order.prescription.fileUrl && (
              <a href={order.prescription.fileUrl} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-ink hover:text-action underline">
              {t('orders2.viewPrescription')}
              </a>
          )}
          </div>
      </div>
    )}

      {/* Cancel Order */}
      {canCancel && (
        <div className="bg-tile rounded-tile shadow-lg p-6 space-y-4">
        <h3 className="font-bold text-lg text-ink ">{t('orders2.cancelOrder')}</h3>
        <textarea
            value={cancellationReason}
            onChange={(e) => setCancellationReason(e.target.value)}
            placeholder={t('orders2.cancellationReason')}
            className="w-full px-4 py-3 border-2 border-rule-strong   rounded-control focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition-all resize-none"
            rows={3}
          />
        <button
            onClick={handleCancelOrder}
            disabled={cancelling || !cancellationReason.trim()}
            className="w-full bg-accent hover:bg-accent/90 text-white py-4 rounded-control font-bold transition-all shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
          {cancelling ? t('orders.cancelling') : t('orders.cancelOrder')}
          </button>
      </div>
    )}
    </div>
);
}