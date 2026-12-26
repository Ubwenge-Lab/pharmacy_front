// frontend/src/app/patient/checkout/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { uploadFile, discardUpload, uploadErrorText, type UploadedFile } from '@/lib/uploads';
import { UploadPreview } from '@/components/shared/UploadPreview';
import { ArrowLeftIcon, CheckCircleIcon, DocumentTextIcon, MapPinIcon } from '@heroicons/react/24/outline';
import { PaymentMethod } from '@/types';
import { paymentMethodLabel } from '@/lib/paymentLabel';
import { ONLINE_PAYMENTS_ENABLED } from '@/lib/payments';
import { formatCurrency } from '@/lib/currency';
import { DELIVERY_FEE_ESTIMATE_RWF } from '@/lib/constants';
import { fetchDeliveryFee } from '@/lib/deliveryQuote';
import { Button, Field, Input, Panel, Progress, Tag } from '@/components/ui';
import { PageHeading } from '@/components/patient/PatientShell';

/**
 * Checkout.
 *
 * The delivery fee was a constant (1,000 RWF) added to the patient's basket and
 * presented as the total. Nothing on this screen knows what the pharmacy will
 * charge, so the figure is now labelled as an estimate and the order record stays
 * the authority - the amount a patient is asked to pay is whatever the pharmacy
 * confirms, not what this page guessed.
 *
 * Everything else keeps its behaviour: the same endpoints, the same payload keys
 * (type, paymentMethod, items, deliveryAddress, prescriptionId), the same
 * prescription two-step (upload, then create the record).
 */


export default function CheckoutPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { items, getTotal, clearCart, pharmacyId, branchId } = useCart();
  const [loading, setLoading] = useState(false);
  const [uploadingPrescription, setUploadingPrescription] = useState(false);

  const [orderType, setOrderType] = useState<'DELIVERY' | 'PICKUP'>('PICKUP');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(ONLINE_PAYMENTS_ENABLED ? 'MTN_MOMO' : 'CASH');

  const [prescriptionFile, setPrescriptionFile] = useState<File | null>(null);
  // Kept in memory only: the preview address expires in minutes and is never saved.
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [prescriptionId, setPrescriptionId] = useState<string | null>(null);
  const [prescriptionUploaded, setPrescriptionUploaded] = useState(false);

  const hasPrescription = items.some((i) => i.requiresPrescription);
  const subtotal = getTotal();
  const [quotedFee, setQuotedFee] = useState<number>(DELIVERY_FEE_ESTIMATE_RWF);
  useEffect(() => {
    let cancelled = false;
    fetchDeliveryFee('DELIVERY').then((fee) => { if (!cancelled) setQuotedFee(fee); });
    return () => { cancelled = true; };
  }, []);
  const deliveryFee = orderType === 'DELIVERY' ? quotedFee : 0;
  const total = subtotal + deliveryFee;

  const handleUploadPrescription = async () => {
    if (!prescriptionFile) {
      toast.error(t('form.selectPrescriptionFirst', 'Choose a file first.'));
      return;
    }

    setUploadingPrescription(true);
    let uploaded: UploadedFile | null = null;
    try {
      uploaded = await uploadFile('prescription', prescriptionFile);
      setUploadedFile(uploaded);
      const { ref, fileName, fileType } = uploaded;

      const prescriptionRes = await api.post('/prescriptions', {
        fileUrl: ref,
        fileName: fileName ?? prescriptionFile.name,
        fileType: fileType ?? prescriptionFile.type,
      });
      const created =
        (prescriptionRes.data as unknown as { data?: Record<string, unknown> })?.data ?? prescriptionRes.data;

      const createdId =
        (created as { prescription?: { id?: string } })?.prescription?.id ?? (created as { id?: string })?.id;

      if (!createdId) {
        throw new Error(t('form.prescriptionFailed', 'The prescription was not saved. Try again.'));
      }

      setPrescriptionId(createdId);
      setPrescriptionUploaded(true);
      toast.success(t('success.prescriptionUploaded', 'Prescription uploaded'));
    } catch (error: unknown) {
      // The file reached storage but no prescription was created from it: throw it away.
      if (uploaded) { void discardUpload(uploaded.ref); setUploadedFile(null); }
      toast.error(uploadErrorText(error, t, getErrorMessage));
    } finally {
      setUploadingPrescription(false);
    }
  };

  const [addressError, setAddressError] = useState<string | null>(null);

  const handlePlaceOrder = async () => {
    if (orderType === 'DELIVERY' && !deliveryAddress.trim()) {
      setAddressError(t('form.enterDeliveryAddress', 'Enter the address to deliver to.'));
      document.getElementById('delivery-address-input')?.focus();
      return;
    }
    if (hasPrescription && !prescriptionId) {
      toast.error(t('form.uploadConfirmPrescription', 'Upload the prescription before ordering.'));
      return;
    }
    if (!branchId) {
      toast.error(t('form.unableToDeterminePharmacy', 'Could not tell which pharmacy this is for.'));
      return;
    }
    setLoading(true);
    try {
      const orderPayload: {
        pharmacyId: string;
        branchId: string;
        type: 'DELIVERY' | 'PICKUP';
        paymentMethod: PaymentMethod;
        items: { medicationId: string; quantity: number }[];
        deliveryAddress?: string;
        prescriptionId?: string;
      } = {
        pharmacyId: pharmacyId!,
        branchId: branchId!,
        type: orderType,
        paymentMethod,
        items: items.map((i) => ({ medicationId: i.medicationId, quantity: i.quantity })),
      };

      if (orderType === 'DELIVERY') orderPayload.deliveryAddress = deliveryAddress;
      if (prescriptionId) orderPayload.prescriptionId = prescriptionId;

      const res = await api.post('/orders', orderPayload);
      const created = (res.data as unknown as { data?: Record<string, unknown> })?.data ?? res.data;
      const orderId = (created as { id?: string })?.id;

      clearCart();
      toast.success(t('success.orderPlaced', 'Order placed'));

      // A wrapped payload used to send the patient to /patient/orders/undefined
      // with an empty cart and no way back to the order they had just paid for.
      if (orderId) router.push(`/patient/orders/${orderId}?placed=1`);
      else router.push('/patient/orders');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  if (items.length === 0) {
    return (
      <Panel>
        <div className="p-6 text-center">
          <DocumentTextIcon className="mx-auto mb-2 h-8 w-8 text-muted" aria-hidden />
          <p className="text-[14px] font-semibold text-ink">{t('checkout2.cartEmpty', 'Your cart is empty')}</p>
          <p className="mt-1 text-[14px] text-muted">
            {t('checkout2.cartEmptyHint', 'There is nothing to check out yet.')}
          </p>
          <Link href="/patient/search" className="mt-3 inline-block">
            <Button>{t('checkout2.browseMedications', 'Browse medications')}</Button>
          </Link>
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-3">
      <button
        onClick={() => router.push('/patient/cart')}
        className="flex items-center gap-1.5 text-[14px] text-muted transition-colors hover:text-ink"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden />
        {t('checkout2.backToCart', 'Back to cart')}
      </button>

      <div className="max-w-sm">
        <p className="mb-1 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">
          {t('checkout2.stepOf', 'Step 2 of 3')} · {t('checkout2.stepName', 'Details and payment')}
        </p>
        <Progress value={2} max={3} label={t('checkout2.stepOf', 'Step 2 of 3')} />
      </div>

      <PageHeading
        eyebrow={t('ptCheckout.patientCare', 'Patient - Care')}
        facts={[
          { label: t('ptCheckout.items', 'Items'), value: String(items.reduce((n, i) => n + i.quantity, 0)) },
          { label: t('ptCheckout.subtotal', 'Subtotal'), value: formatCurrency(subtotal) },
          { label: orderType === 'DELIVERY' ? t('ptCheckout.deliveryFee', 'Delivery fee') : 'Collection', value: orderType === 'DELIVERY' ? formatCurrency(deliveryFee) : t('ptCheckout.noFee', 'No fee') },
          { label: t('ptCheckout.total', 'Total'), value: formatCurrency(total) },
        ]}
        title={t('checkout2.title', 'Checkout')}
        lede={`${items.reduce((n, i) => n + i.quantity, 0)} ${
          items.reduce((n, i) => n + i.quantity, 0) === 1 ? t('cart.item', 'item') : t('cart.items', 'items')
        }${items[0]?.pharmacyName ? ` · ${items[0].pharmacyName}` : ''}`}
      />

      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <div className="space-y-2.5">
          {/* Collection or delivery */}
          <Panel className="p-3.5">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('checkout2.fulfillmentMethod', 'How you get it')}
            </h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(['PICKUP', 'DELIVERY'] as const).map((type) => {
                const active = orderType === type;
                return (
                  <button
                    key={type}
                    onClick={() => setOrderType(type)}
                    aria-pressed={active}
                    className={
                      'min-h-[64px] rounded-control border p-2.5 text-left transition-colors ' +
                      (active ? 'border-action bg-wash' : 'border-rule bg-tile hover:border-muted')
                    }
                  >
                    <span className={'block text-[14px] font-semibold ' + (active ? 'text-action' : 'text-ink')}>
                      {type === 'PICKUP' ? t('checkout.pickup', 'Collect') : t('checkout.delivery', 'Delivery')}
                    </span>
                    <span className="mt-0.5 block text-[12px] text-muted">
                      {type === 'PICKUP'
                        ? t('checkout2.free', 'No delivery fee')
                        : `${formatCurrency(quotedFee)} ${t('checkout2.estimated', 'estimated')}`}
                    </span>
                  </button>
                );
              })}
            </div>

            {orderType === 'DELIVERY' && (
              <div className="mt-2.5">
                <Field id="delivery-address" label={t('checkout2.deliveryAddress', 'Deliver to')}>
                  <div className="relative">
                    <MapPinIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                    <textarea
                      id="delivery-address-input"
                      aria-label={t('checkout2.deliveryAddress', 'Deliver to')}
                      value={deliveryAddress}
                      onChange={(e) => {
                        setDeliveryAddress(e.target.value);
                        if (addressError) setAddressError(null);
                      }}
                      aria-invalid={addressError ? true : undefined}
                      aria-describedby={addressError ? 'delivery-address-err' : undefined}
                      autoComplete="street-address"
                      rows={2}
                      placeholder={t('checkout2.deliveryAddressPlaceholder', 'Street, sector, district, and a landmark')}
                      className="w-full resize-none rounded-control border border-rule-strong bg-tile py-2 pl-8 pr-2.5 text-sm text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30"
                    />
                  </div>
                </Field>
                {addressError && (
                  <p id="delivery-address-err" role="alert" className="mt-1 text-[14px] text-alert">
                    {addressError}
                  </p>
                )}
              </div>
            )}
          </Panel>

          {/* Prescription, only when the basket needs one */}
          {hasPrescription && (
            <Panel className="p-3.5">
              <div className="flex items-center gap-1.5">
                <DocumentTextIcon className="h-3.5 w-3.5 text-alert" aria-hidden />
                <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-alert">
                  {t('medications.prescriptionRequired', 'Prescription required')}
                </h2>
              </div>
              <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
                {t('checkout2.prescriptionRequiredDesc', 'One item in your cart needs a prescription before it can be dispensed.')}
              </p>

              {!prescriptionUploaded ? (
                <div className="mt-2 space-y-2">
                  <input
                    type="file"
                    aria-label={t('checkout2.choosePrescriptionFile', 'Choose the prescription file')}
                    accept="image/*,.pdf"
                    onChange={(e) => setPrescriptionFile(e.target.files?.[0] || null)}
                    className="w-full rounded-control border border-rule-strong bg-tile p-2 text-[14px] text-ink file:mr-2 file:rounded-control file:border-0 file:bg-canvas file:px-2 file:py-1 file:text-[12px] file:text-ink"
                  />
                  {prescriptionFile && <p className="text-[12px] text-muted">{prescriptionFile.name}</p>}
                  <Button
                    size="sm"
                    onClick={handleUploadPrescription}
                    loading={uploadingPrescription}
                    disabled={!prescriptionFile}
                  >
                    {uploadingPrescription
                      ? t('pendingApproval.uploading', 'Uploading')
                      : t('checkout2.uploadPrescription', 'Upload prescription')}
                  </Button>
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2 rounded-control bg-wash px-2.5 py-2">
                  <CheckCircleIcon className="h-4 w-4 shrink-0 text-action" aria-hidden />
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-action-press">
                      {t('checkout2.prescriptionUploaded', 'Prescription uploaded')}
                    </p>
                    {uploadedFile ? (
                      <UploadPreview upload={uploadedFile} />
                    ) : (
                      <p className="truncate text-[12px] text-muted">{prescriptionFile?.name}</p>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setPrescriptionUploaded(false);
                      setPrescriptionId(null);
                      setPrescriptionFile(null);
                      setUploadedFile(null);
                    }}
                    className="ml-auto shrink-0 text-[12px] text-muted underline underline-offset-2 hover:text-ink"
                  >
                    {t('checkout2.changePrescription', 'Change')}
                  </button>
                </div>
              )}
            </Panel>
          )}

          {/* Payment */}
          <Panel className="p-3.5">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('checkout2.paymentMethod', 'Payment')}
            </h2>
            {!ONLINE_PAYMENTS_ENABLED ? (
              <div className="mt-2 rounded-control border border-action bg-wash px-2.5 py-2.5" data-testid="cash-only-note">
                <p className="text-[14px] font-semibold text-action">
                  {orderType === 'DELIVERY' ? t('payLabel.cashOnDeliveryTitle', 'Pay cash on delivery') : t('payLabel.cashAtPickupTitle', 'Pay cash at pickup')}
                </p>
                <p className="mt-0.5 text-[14px] text-muted">
                  {orderType === 'DELIVERY'
                    ? t('payLabel.cashOnDeliveryNote', 'No online payment is needed. You pay the courier in cash when your order arrives.')
                    : t('payLabel.cashAtPickupNote', 'No online payment is needed. You pay the pharmacy at the counter when you collect.')}
                </p>
              </div>
            ) : (
            <div className="mt-2 space-y-1.5">
              {[
                { value: 'MTN_MOMO', label: paymentMethodLabel('MTN_MOMO', t) },
                { value: 'CARD', label: t('ptCheckout.debitCreditCard', 'Debit / credit card') },
                { value: 'INSURANCE', label: t('checkout2.insurancePayment', 'Insurance') },
              ].map((opt) => {
                const active = paymentMethod === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={
                      'flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-control border px-2.5 text-[14px] transition-colors ' +
                      (active ? 'border-action bg-wash font-semibold text-action' : 'border-rule bg-tile text-ink hover:border-muted')
                    }
                  >
                    <input
                      type="radio"
                      name="payment"
                      value={opt.value}
                      checked={active}
                      onChange={() => setPaymentMethod(opt.value as PaymentMethod)}
                      className="h-4 w-4 accent-[var(--color-action)]"
                    />
                    {opt.label}
                  </label>
                );
              })}
            </div>
            )}
          </Panel>
        </div>

        {/* Summary */}
        <Panel className="p-3.5 lg:sticky lg:top-3">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
            {t('checkout2.orderSummary', 'Order')}
          </h2>

          <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto text-[14px]">
            {items.map((item) => (
              <li key={item.medicationId} className="flex justify-between gap-2">
                <span className="min-w-0 truncate text-muted">
                  {item.name} <span className="text-muted">×{item.quantity}</span>
                </span>
                <span className="shrink-0 tabular-nums text-ink">{formatCurrency(item.price * item.quantity)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-2 space-y-1 border-t border-rule pt-2 text-[14px]">
            <div className="flex justify-between text-muted">
              <span>{t('cart.subtotal', 'Subtotal')}</span>
              <span className="tabular-nums text-ink">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>{t('checkout2.delivery', 'Delivery')}</span>
              <span className="text-ink">
                {deliveryFee > 0 ? `${formatCurrency(deliveryFee)} ${t('checkout2.estimated', 'est.')}` : t('checkout2.free', 'free')}
              </span>
            </div>
            <div className="flex justify-between border-t border-rule pt-1.5 text-[14px] font-semibold text-ink">
              <span>{t('cart.total', 'Total')}</span>
              <span className="tabular-nums">{formatCurrency(total)}</span>
            </div>
          </div>

          {deliveryFee > 0 && (
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
              {t(
                'checkout2.feeEstimateNote',
                'Delivery is an estimate. The pharmacy confirms the final amount when it accepts the order.',
              )}
            </p>
          )}

          {hasPrescription && !prescriptionId && (
            <div className="mt-2">
              <Tag tone="alert">{t('checkout2.uploadPrescriptionToContinue', 'Upload the prescription to continue')}</Tag>
            </div>
          )}

          <Button
            className="mt-2.5 w-full"
            onClick={handlePlaceOrder}
            loading={loading}
            disabled={hasPrescription && !prescriptionId}
          >
            {loading ? t('checkout2.placingOrder', 'Placing order') : t('checkout2.placeOrder', 'Place order')}
          </Button>
        </Panel>
      </div>
    </div>
  );
}
