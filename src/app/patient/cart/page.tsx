// frontend/src/app/patient/cart/page.tsx

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { useCart } from '@/context/CartContext';
import { MinusIcon, PlusIcon, ShoppingBagIcon, TrashIcon } from '@heroicons/react/24/outline';
import { formatCurrency } from '@/lib/currency';
import { Button, Dialog, EmptyState, Panel } from '@/components/ui';
import { PageHeading } from '@/components/patient/PatientShell';

/**
 * The cart.
 *
 * Three corrections beyond the paint:
 *
 *  1. It added a flat 1,000 RWF delivery fee and called the result the total.
 *     Nothing on this screen knows whether the patient will collect or ask for
 *     delivery, so the fee was invented and the "total" was wrong for anyone
 *     collecting. The cart now shows the subtotal and says delivery is priced at
 *     checkout, where the address is actually known.
 *  2. Clearing the cart happened on a single tap with no confirmation.
 *  3. The page title and its subtitle were the same string, so it said "Cart"
 *     twice.
 */

export default function CartPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { items, removeFromCart, updateQuantity, getTotal, clearCart } = useCart();
  const [confirmClear, setConfirmClear] = useState(false);

  if (items.length === 0) {
    return (
      <div className="space-y-3">
        <PageHeading title={t('cart.title', 'Cart')} />
        <Panel>
          <EmptyState
          icon={<ShoppingBagIcon className="h-7 w-7" aria-hidden />}
          title={t('cart.empty', 'Your cart is empty')}
          description={t('dashboard.startShopping', 'Add medications from a pharmacy to get started.')}
          action={
            <Button onClick={() => router.push('/patient/search')}>
              {t('checkout2.browseMedications', 'Browse medications')}
            </Button>
          }
          />
        </Panel>
      </div>
    );
  }

  const pharmacyName = items[0]?.pharmacyName;
  const subtotal = getTotal();
  const itemCount = items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div className="space-y-3">
      <PageHeading
        eyebrow={t('ptCart.patientCare', 'Patient - Care')}
        facts={[
          { label: t('ptCart.items', 'Items'), value: String(itemCount) },
          { label: t('ptCart.pharmacy', 'Pharmacy'), value: pharmacyName ?? 'None' },
          { label: t('ptCart.subtotal', 'Subtotal'), value: formatCurrency(subtotal) },
        ]}
        title={t('cart.title', 'Cart')}
        lede={
          `${itemCount} ${itemCount === 1 ? t('cart.item', 'item') : t('cart.items', 'items')}` +
          (pharmacyName ? ` · ${pharmacyName}` : '')
        }
        action={
          <Button size="sm" variant="quiet" onClick={() => setConfirmClear(true)}>
            <TrashIcon className="h-3.5 w-3.5" aria-hidden />
            {t('cart.clearCart', 'Clear cart')}
          </Button>
        }
      />

      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
        <Panel className="divide-y divide-rule overflow-hidden">
          {items.map((item) => (
            <div key={item.medicationId} className="p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] font-semibold text-ink">{item.name}</p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {formatCurrency(item.price)} {t('cart.each', 'each')}
                  </p>
                  {item.requiresPrescription && (
                    <p className="mt-1 inline-block rounded-full bg-wash px-2 py-0.5 text-[12px] font-semibold text-action">
                      {t('medications.prescriptionRequired', 'Prescription required')}
                    </p>
                  )}
                </div>

                <p className="shrink-0 text-[14px] font-semibold tabular-nums text-ink">
                  {formatCurrency(item.price * item.quantity)}
                </p>
              </div>

              <div className="mt-2.5 flex items-center justify-between">
                <div className="flex items-center overflow-hidden rounded-control border border-rule-strong">
                  <button
                    onClick={() => updateQuantity(item.medicationId, item.quantity - 1)}
                    className="grid h-10 w-10 place-items-center text-muted transition-colors hover:bg-canvas hover:text-ink"
                    aria-label={t('ptCart.decreaseQty', 'Decrease quantity of {{name}}', { name: item.name })}
                  >
                    <MinusIcon className="h-4 w-4" aria-hidden />
                  </button>
                  <span className="min-w-[2.5rem] text-center text-[14px] font-semibold tabular-nums text-ink">
                    {item.quantity}
                  </span>
                  <button
                    onClick={() => updateQuantity(item.medicationId, item.quantity + 1)}
                    className="grid h-10 w-10 place-items-center text-muted transition-colors hover:bg-canvas hover:text-ink"
                    aria-label={t('ptCart.increaseQty', 'Increase quantity of {{name}}', { name: item.name })}
                  >
                    <PlusIcon className="h-4 w-4" aria-hidden />
                  </button>
                </div>

                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => removeFromCart(item.medicationId)}
                  aria-label={t('ptCart.removeItem', 'Remove {{name}} from cart', { name: item.name })}
                >
                  <TrashIcon className="h-3.5 w-3.5" aria-hidden />
                  {t('common.remove', 'Remove')}
                </Button>
              </div>
            </div>
          ))}
        </Panel>

        <Panel className="p-3.5 lg:sticky lg:top-3">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
            {t('orders.paymentSummary', 'Summary')}
          </h2>

          <div className="mt-2 space-y-1.5 text-[14px]">
            <div className="flex justify-between text-muted">
              <span>{t('cart.subtotal', 'Subtotal')}</span>
              <span className="tabular-nums text-ink">{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>{t('cart.delivery', 'Delivery')}</span>
              <span>{t('cart.deliveryAtCheckout', 'priced at checkout')}</span>
            </div>
            <div className="flex justify-between border-t border-rule pt-1.5 text-[14px] font-semibold text-ink">
              <span>{t('cart.total', 'Total')}</span>
              <span className="tabular-nums">{formatCurrency(subtotal)}</span>
            </div>
          </div>

          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            {t(
              'cart.deliveryNote',
              'Delivery depends on your address, so it is added on the next screen. Collecting is free.',
            )}
          </p>

          <div className="mt-3 space-y-1.5">
            <Button className="w-full" onClick={() => router.push('/patient/checkout')}>
              {t('cart.proceedToCheckout', 'Go to checkout')}
            </Button>
            <Link href="/patient/search" className="block">
              <Button variant="secondary" className="w-full">
                <ShoppingBagIcon className="h-4 w-4" aria-hidden />
                {t('cart.continueShopping', 'Continue shopping')}
              </Button>
            </Link>
          </div>
        </Panel>
      </div>

      <Dialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        title={t('cart.clearConfirmTitle', 'Empty your cart?')}
        description={t('cart.clearConfirmBody', 'Every item is removed. This cannot be undone.')}
        footer={
          <>
            <Button variant="quiet" onClick={() => setConfirmClear(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                clearCart();
                setConfirmClear(false);
              }}
            >
              {t('cart.clearCart', 'Clear cart')}
            </Button>
          </>
        }
      />
    </div>
  );
}
