'use client';

import { formatCurrency } from '@/lib/currency';
import { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircleIcon, ShieldCheckIcon, BanknotesIcon, DocumentTextIcon, ArrowPathIcon, XMarkIcon } from '@heroicons/react/24/outline';
import axios from 'axios';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';

interface OrderItem {
  quantity: number;
  price: number;
  medication: { name: string };
}

export interface CashierOrder {
  id: string;
  status: string;
  total: number;
  patientPayment?: number;
  patient: {
    firstName: string;
    lastName: string;
    phone?: string;
    user?: { phone?: string };
  };
  orderItems: OrderItem[];
}

type PaymentMethod = 'cash' | 'card' | 'mtn_momo' | 'airtel_money' | 'insurance';

interface ReceiptData {
  receiptNumber: string;
  amount: number;
  method: string;
  timestamp: string;
  reference?: string;
}

interface CashierPOSModalProps {
  open: boolean;
  onClose: () => void;
  order: CashierOrder | null;
  cashierName: string;
  onAdvance: (orderId: string) => void;
}

function fmt(n: number) {
  return `RWF ${Number(n ?? 0).toLocaleString()}`;
}

export default function CashierPOSModal({
  open,
  onClose,
  order,
  cashierName,
  onAdvance,
}: CashierPOSModalProps) {
  const { t } = useTranslation();

  const [tab, setTab] = useState<'verify' | 'record'>('verify');
  const [verifyStatus, setVerifyStatus] = useState<'idle' | 'loading' | 'confirmed'>('idle');
  const [confirming, setConfirming] = useState(false);

  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [amountReceived, setAmountReceived] = useState('');
  const [reference, setReference] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [insuranceProvider, setInsuranceProvider] = useState('');
  const [policyNumber, setPolicyNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => {
        setTab('verify');
        setVerifyStatus('idle');
        setMethod('cash');
        setAmountReceived('');
        setReference('');
        setPhoneNumber('');
        setInsuranceProvider('');
        setPolicyNumber('');
        setNotes('');
        setSubmitting(false);
        setReceipt(null);
        setConfirming(false);
      }, 200);
      return () => clearTimeout(timer);
    } else if (order) {
      setPhoneNumber(order.patient.phone || order.patient.user?.phone || '');
    }
  }, [open, order]);

  const totalDue = order ? (order.patientPayment ?? order.total) : 0;
  const change = useMemo(() => {
    if (method !== 'cash') return 0;
    const recv = Number(amountReceived);
    return isNaN(recv) ? 0 : Math.max(0, recv - totalDue);
  }, [amountReceived, method, totalDue]);

  if (!open || !order) return null;

  const handleVerify = async () => {
    setVerifyStatus('loading');
    try {
      // POST performs the provider check and settles the order. The read-only GET
      // on the same path only reports status and must never be used to confirm.
      const res = await api.post(`/payments/verify/${order.id}`);
      if (res?.data?.success === false) {
        // The payment has not completed yet: nothing was settled.
        toast(t('cashier.verifyStillPending'));
        setVerifyStatus('idle');
        return;
      }
      setVerifyStatus('confirmed');
      setReceipt({
        receiptNumber: `ONL-${order.id.slice(0, 8).toUpperCase()}`,
        amount: totalDue,
        method: t('cashier.onlinePayment'),
        timestamp: new Date().toLocaleString(),
        reference: order.id,
      });
    } catch (error: unknown) {
      const status = axios.isAxiosError(error) ? error.response?.status : undefined;
      if (status === 404) toast.error(t('cashier.verifyNotFound'));
      else if (status === 403) toast.error(t('cashier.verifyForbidden'));
      else if (status === 409) toast.error(t('cashier.verifyConflict'));
      else if (status === 400) toast.error(t('cashier.verifyProviderUnavailable'));
      else toast.error(getErrorMessage(error));
      setVerifyStatus('idle');
    }
  };

  const canConfirmRecord = (() => {
    if (method === 'cash') {
      const recv = Number(amountReceived);
      return !isNaN(recv) && recv >= totalDue;
    }
    if (method === 'insurance') {
      return insuranceProvider.trim().length > 0 && policyNumber.trim().length > 0;
    }
    if (method === 'mtn_momo' || method === 'airtel_money') {
      return phoneNumber.trim().length > 0;
    }
    return true;
  })();

  const handleRecord = async () => {
    if (!canConfirmRecord) return;
    setSubmitting(true);
    try {
      const payload = {
        orderId: order.id,
        paymentMethod: method.toUpperCase(),
        amountReceived: method === 'cash' ? Number(amountReceived) : totalDue,
        phoneNumber: (method === 'mtn_momo' || method === 'airtel_money') ? phoneNumber : undefined,
        insuranceProvider: method === 'insurance' ? insuranceProvider : undefined,
        insurancePolicyNumber: method === 'insurance' ? policyNumber : undefined,
        reference: reference || undefined,
        notes: notes || undefined,
      };
      const res = await api.post('/payments/record', payload);
      setReceipt({
        receiptNumber: res.data.receiptNumber,
        amount: totalDue,
        method:
          method === 'insurance'
            ? `${t('cashier.insurance')} · ${insuranceProvider}`
            : t(`cashier.method_${method}`),
        timestamp: new Date().toLocaleString(),
        reference: reference || undefined,
      });
      toast.success(t('sPos.paymentRecorded', 'Payment recorded'));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseAndAdvance = async () => {
    try {
      await api.patch(`/orders/${order.id}/status`, { status: 'COMPLETED' });
      toast.success(t('sPos.orderCompleted', 'Order completed'));
      onAdvance(order.id);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    }
    onClose();
  };

  const tabBtn = (key: 'verify' | 'record', icon: React.ReactNode, label: string) => (
    <button
      onClick={() => setTab(key)}
      className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium rounded-control transition-all ${
        tab === key ? 'bg-action-press text-white shadow-sm' : 'text-muted hover:text-ink bg-canvas'
      }`}
    >
      {icon}
      {label}
    </button>
  );

  const patientName = `${order.patient.firstName} ${order.patient.lastName}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative bg-tile rounded-tile shadow-sm w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-rule">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <DocumentTextIcon className="w-[18px] h-[18px] text-ink" />
              <h2 className="text-lg font-semibold text-ink">
                {t('cashier.processPaymentTitle')} — #{order.id.slice(0, 8)}
              </h2>
            </div>
            <p className="text-sm text-muted">
              {patientName} · {order.orderItems.length}{' '}
              {order.orderItems.length === 1 ? t('cashier.item') : t('cashier.items')} ·{' '}
              <span className="font-semibold text-ink">{formatCurrency(totalDue)}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-control hover:bg-canvas text-muted hover:text-muted transition-colors"
            aria-label={t('common.close') || t('sPos.close', 'Close')}
          >
            <XMarkIcon className="w-[18px] h-[18px]" />
          </button>
        </div>

        <div className="p-6">
          {confirming && !receipt ? (
            /* ── Confirmation step ── */
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center py-2">
                <div className="h-12 w-12 rounded-full flex items-center justify-center mb-3 bg-accent-wash">
                  <BanknotesIcon className="w-6 h-6 text-alert" />
                </div>
                <h3 className="text-base font-semibold text-ink">{t('cashier.confirmPaymentTitle', 'Confirm Payment')}</h3>
                <p className="text-sm text-muted mt-0.5">{t('cashier.confirmPaymentSubtitle', 'Please review the details before processing.')}</p>
              </div>

              <div className="rounded-control border border-rule bg-canvas p-4 space-y-2.5 text-sm">
                {[
                  [t('cashier.totalDue'),       fmt(totalDue)],
                  [t('cashier.paymentMethod'),  t(`cashier.method_${method}`)],
                  ...(method === 'cash'
                    ? [[t('cashier.amountReceived'), fmt(Number(amountReceived))],
                       [t('cashier.change'),         fmt(change)]]
                    : []),
                  ...(method === 'mtn_momo' || method === 'airtel_money'
                    ? [[t('cashier.phoneNumber') || t('sPos.phone', 'Phone'), phoneNumber]]
                    : []),
                  ...(method === 'insurance'
                    ? [[t('cashier.insuranceProvider'), insuranceProvider],
                       [t('cashier.policyNumber'),      policyNumber]]
                    : []),
                  ...(reference ? [[t('cashier.referenceNumber'), reference]] : []),
                  [t('cashier.cashierLabel'),   cashierName],
                ].map(([label, value], i) => (
                  <div key={i} className="flex justify-between">
                    <span className="text-muted">{label}</span>
                    <span className="font-medium text-ink">{value}</span>
                  </div>
                ))}
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setConfirming(false)}
                  className="flex-1 py-3 rounded-control border border-rule text-sm font-medium text-ink hover:bg-canvas transition-colors"
                >
                  {t('common.back', 'Back')}
                </button>
                <button
                  onClick={handleRecord}
                  disabled={submitting}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-control text-white text-sm font-medium transition-opacity hover:opacity-90 disabled:opacity-50 bg-action"
                >
                  {submitting ? (
                    <>
                      <ArrowPathIcon className="w-4 h-4 animate-spin" />
                      {t('cashier.processing')}
                    </>
                  ) : (
                    t('cashier.processPayment')
                  )}
                </button>
              </div>
            </div>
          ) : receipt ? (
            /* Receipt screen */
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center py-4">
                <div className="h-14 w-14 rounded-full flex items-center justify-center mb-3 bg-action/10">
                  <CheckCircleIcon className="w-8 h-8 text-action" />
                </div>
                <h3 className="text-lg font-semibold text-ink">
                  {t('cashier.paymentSuccessful')}
                </h3>
                <p className="text-sm text-muted">{t('cashier.receiptGenerated')}</p>
              </div>

              <div className="rounded-control border border-rule bg-tile p-5 space-y-3">
                {[
                  [t('cashier.receiptNumber'), receipt.receiptNumber, 'font-mono font-medium'],
                  [t('cashier.orderId'), `#${order.id.slice(0, 8)}`, 'font-mono'],
                  [t('cashier.amount'), fmt(receipt.amount), 'font-semibold'],
                  [t('cashier.method'), receipt.method, 'font-medium'],
                  ...(receipt.reference ? [[t('cashier.reference'), receipt.reference, 'font-mono text-xs']] : []),
                  ['', null, ''],
                  [t('cashier.cashierLabel'), cashierName, 'text-muted'],
                  [t('cashier.timestamp'), receipt.timestamp, 'text-muted'],
                ].map(([label, value, cls], i) =>
                  !value ? (
                    <hr key={i} className="border-rule" />
                  ) : (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="text-muted">{label}</span>
                      <span className={cls as string}>{value}</span>
                    </div>
                  )
                )}
              </div>

              <button
                onClick={handleCloseAndAdvance}
                className="w-full py-3 rounded-control text-white font-medium transition-opacity hover:opacity-90 bg-action"
              >
                {t('cashier.closeAndAdvance')}
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Tab switcher */}
              <div className="flex gap-2 p-1 bg-canvas rounded-control">
                {tabBtn('verify', <ShieldCheckIcon className="w-4 h-4" />, t('cashier.verifyTab'))}
                {tabBtn('record', <BanknotesIcon className="w-4 h-4" />, t('cashier.recordTab'))}
              </div>

              {/* Verify tab */}
              {tab === 'verify' && (
                <div className="space-y-4">
                  <div className="rounded-control border border-rule bg-canvas p-4 space-y-2">
                    <p className="text-sm font-semibold text-ink">
                      {t('cashier.orderSummary')}
                    </p>
                    <div className="space-y-1.5">
                      {order.orderItems.map((it, i) => (
                        <div key={i} className="flex justify-between text-sm">
                          <span className="text-ink">
                            {it.medication.name}{' '}
                            <span className="text-muted">× {it.quantity}</span>
                          </span>
                          <span className="font-medium">{fmt(it.price * it.quantity)}</span>
                        </div>
                      ))}
                    </div>
                    <div className="flex justify-between font-semibold text-sm pt-2 border-t border-rule">
                      <span>{t('cashier.totalDue')}</span>
                      <span className="text-ink">{formatCurrency(totalDue)}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-control border border-rule p-4">
                    <div>
                      <p className="text-sm font-medium">{t('cashier.onlinePaymentStatus')}</p>
                      <p className="text-xs text-muted">{t('cashier.onlineTransaction')}</p>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                        verifyStatus === 'confirmed'
                          ? 'bg-wash text-action-press'
                          : 'bg-accent-wash text-alert'
                      }`}
                    >
                      {verifyStatus === 'confirmed' ? t('cashier.confirmed') : t('cashier.pendingStatus')}
                    </span>
                  </div>

                  <button
                    onClick={handleVerify}
                    disabled={verifyStatus === 'loading' || verifyStatus === 'confirmed'}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-control text-white font-medium transition-opacity hover:opacity-90 disabled:opacity-50 bg-action-press"
                  >
                    {verifyStatus === 'loading' ? (
                      <>
                        <ArrowPathIcon className="w-4 h-4 animate-spin" />
                        {t('cashier.verifying')}
                      </>
                    ) : (
                      <>
                        <ShieldCheckIcon className="w-4 h-4" />
                        {t('cashier.verifyTransaction')}
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Record tab */}
              {tab === 'record' && (
                <div className="space-y-4">
                  <div className="rounded-control border border-rule bg-canvas px-4 py-3 flex justify-between text-sm">
                    <span className="text-muted">{t('cashier.totalDue')}</span>
                    <span className="font-semibold text-ink">{formatCurrency(totalDue)}</span>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="cashier-method" className="text-sm font-medium text-ink">{t('cashier.paymentMethod')}</label>
                    <select
                      id="cashier-method"
                      value={method}
                      onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3 py-2.5 rounded-control border border-rule text-sm focus:outline-none focus:ring-2 bg-tile"
                      style={{ '--tw-ring-color': 'var(--color-action)' } as React.CSSProperties}
                    >
                      <option value="cash">{t('cashier.method_cash')}</option>
                    </select>
                  </div>

                  {method === 'cash' && (
                    <div className="space-y-1.5">
                      <label htmlFor="cashier-received" className="text-sm font-medium text-ink">
                        {t('cashier.amountReceived')} <span className="text-alert">*</span>
                      </label>
                      <input
                        id="cashier-received"
                        type="number"
                        inputMode="numeric"
                        placeholder="0"
                        value={amountReceived}
                        onChange={(e) => setAmountReceived(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-control border border-rule text-sm focus:outline-none focus:ring-2"
                      />
                      <div className="flex justify-between text-sm rounded-control bg-canvas px-3 py-2">
                        <span className="text-muted">{t('cashier.change')}</span>
                        <span className={`font-semibold ${change > 0 ? 'text-action' : 'text-ink'}`}>
                          {formatCurrency(change)}
                        </span>
                      </div>
                    </div>
                  )}

                  {(method === 'mtn_momo' || method === 'airtel_money') && (
                    <div className="space-y-1.5">
                      <label htmlFor="cashier-phone" className="text-sm font-medium text-ink">
                        {t('cashier.phoneNumber') || t('sPos.phoneNumber', 'Phone Number')} <span className="text-alert">*</span>
                      </label>
                      <input
                        id="cashier-phone"
                        type="text"
                        placeholder={t('sPos.eG078xxxxxxx', 'e.g. 078XXXXXXX')}
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-control border border-rule text-sm focus:outline-none focus:ring-2"
                      />
                    </div>
                  )}

                  {method !== 'cash' && method !== 'insurance' && (
                    <div className="space-y-1.5">
                      <label htmlFor="cashier-reference" className="text-sm font-medium text-ink">{t('cashier.referenceNumber')}</label>
                      <input
                        id="cashier-reference"
                        type="text"
                        placeholder={t('cashier.referenceHint')}
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-control border border-rule text-sm focus:outline-none focus:ring-2"
                      />
                    </div>
                  )}

                  {method === 'insurance' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label htmlFor="cashier-insurer" className="text-sm font-medium text-ink">
                          {t('cashier.insuranceProvider')} <span className="text-alert">*</span>
                        </label>
                        <input
                          id="cashier-insurer"
                          type="text"
                          placeholder={t('sPos.eGRssbMmi', 'e.g. RSSB, MMI')}
                          value={insuranceProvider}
                          onChange={(e) => setInsuranceProvider(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-control border border-rule text-sm focus:outline-none focus:ring-2"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label htmlFor="cashier-policy" className="text-sm font-medium text-ink">
                          {t('cashier.policyNumber')} <span className="text-alert">*</span>
                        </label>
                        <input
                          id="cashier-policy"
                          type="text"
                          placeholder={t('cashier.policyHint')}
                          value={policyNumber}
                          onChange={(e) => setPolicyNumber(e.target.value)}
                          className="w-full px-3 py-2.5 rounded-control border border-rule text-sm focus:outline-none focus:ring-2"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="cashier-notes" className="text-sm font-medium text-ink">{t('cashier.notes')}</label>
                    <textarea
                      id="cashier-notes"
                      placeholder={t('cashier.notesPlaceholder')}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      rows={2}
                      className="w-full px-3 py-2.5 rounded-control border border-rule text-sm focus:outline-none focus:ring-2 resize-none"
                    />
                  </div>

                  <button
                    onClick={() => setConfirming(true)}
                    disabled={!canConfirmRecord}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-control text-white font-medium transition-opacity hover:opacity-90 disabled:opacity-50 bg-action"
                  >
                    {t('cashier.confirmPayment')}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
