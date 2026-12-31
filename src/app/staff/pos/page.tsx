// src/app/staff/pos/page.tsx

'use client';

import { POS_PAYMENT_METHODS } from '@/lib/payments';
import type { RawReceiptItem } from '@/lib/posReceipt';
import { Button, Skeleton, EmptyState, SuccessCheck } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import { posMethodLabel } from '@/lib/posMethodLabel';
import ReceiptSlip from '@/components/counter/ReceiptSlip';
import { useCallback, useMemo, useState } from 'react';
import { MagnifyingGlassIcon, MinusIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api, { unwrapData } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import { useTranslation } from 'react-i18next';
import { DiscountField } from '@/components/pos/DiscountField';
import { PosGateDialog } from '@/components/pos/PosGateDialog';
import { usePosGate, type SaleExtra } from '@/hooks/usePosGate';
import { usePosSettings } from '@/hooks/usePosSettings';
import { useAuth } from '@/context/AuthContext';
import { SELF_DISCOUNT_ROLES } from '@/lib/posRules';

/**
 * Point of sale — family C for money.
 *
 * Catalogue · cart · payment, on one screen. The sale is one POST to
 * /pos/sales with items, a method and the amount received; the server owns
 * stock and totals, so this screen never invents a price.
 *
 * Deliberately no "print receipt": nothing in the API returns a receipt
 * document yet, and a fake one is worse than none.
 */

interface Medication {
  id: string;
  name: string;
  price: number;
  quantity: number;
  requiresPrescription?: boolean;
}

interface CartLine {
  medication: Medication;
  quantity: number;
}

interface Receipt {
  id: string;
  saleNumber?: string;
  total?: number | string;
  subtotal?: number | string;
  discount?: number | string;
  paymentMethod?: string;
  amountReceived?: number | string;
  change?: number | string;
  patientName?: string | null;
  createdAt?: string;
  items?: RawReceiptItem[];
}

type Method = 'MTN_MOMO' | 'AIRTEL_MONEY' | 'CARD' | 'INSURANCE' | 'CASH';

const METHODS: Array<{ id: Method; label: string }> = (POS_PAYMENT_METHODS as readonly Method[]).map((id) => ({
  id,
  label: posMethodLabel(id),
}));

const money = (value: number) => formatCurrency(Number(value ?? 0));

export default function PosPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { capPercent } = usePosSettings();
  const [discountText, setDiscountText] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [method, setMethod] = useState<Method>('CASH');
  const [received, setReceived] = useState('');
  const [patientName, setPatientName] = useState('');
  const [busy, setBusy] = useState(false);
  const [lastSale, setLastSale] = useState<{ id: string; total: number; change: number } | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get('/medications/pharmacy/my-medications', { signal });
    return { medications: unwrapData<Medication>(res.data) };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);
  const medications = data?.medications ?? [];

  const catalogue = useMemo(() => {
    const query = search.trim().toLowerCase();
    return medications
      .filter((med) => (query ? med.name.toLowerCase().includes(query) : true))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [medications, search]);

  const subtotal = cart.reduce((sum, line) => sum + line.medication.price * line.quantity, 0);
  const discount = Math.min(Number(discountText) || 0, subtotal);
  const total = Math.max(0, subtotal - discount);
  const discountReady = discount <= 0 || discountReason.trim().length >= 3;
  const rxPending = cart.some((line) => line.medication.requiresPrescription);
  const receivedNumber = Number(received || 0);
  const change = method === 'CASH' ? receivedNumber - total : 0;
  const canPay = cart.length > 0 && discountReady && (method !== 'CASH' || receivedNumber >= total);

  const add = (medication: Medication) => {
    setLastSale(null);
    setCart((lines) => {
      const existing = lines.find((line) => line.medication.id === medication.id);
      if (existing) {
        if (existing.quantity >= medication.quantity) return lines;
        return lines.map((line) =>
          line.medication.id === medication.id ? { ...line, quantity: line.quantity + 1 } : line,
        );
      }
      return [...lines, { medication, quantity: 1 }];
    });
  };

  const changeQty = (id: string, delta: number) => {
    setCart((lines) =>
      lines
        .map((line) => {
          if (line.medication.id !== id) return line;
          const next = line.quantity + delta;
          if (next > line.medication.quantity) return line;
          return { ...line, quantity: next };
        })
        .filter((line) => line.quantity > 0),
    );
  };

  const send = async (extra: SaleExtra) => {
    const res = await api.post('/pos/sales', {
      items: cart.map((line) => ({ medicationId: line.medication.id, quantity: line.quantity })),
      paymentMethod: method,
      amountReceived: method === 'CASH' ? receivedNumber : total,
      ...(discount > 0 ? { discount, discountReason: discountReason.trim() } : {}),
      ...(patientName.trim() ? { patientName: patientName.trim() } : {}),
      ...extra,
    });
    const sale = res.data as { id?: string; total?: number; change?: number };
    setLastSale({
      id: sale?.id ?? 'sale recorded',
      total: Number(sale?.total ?? total),
      change: Number(sale?.change ?? Math.max(0, change)),
    });
    // the created sale, read back from the API, is what the receipt prints
    if (sale?.id) {
      try {
        const detail = await api.get<Receipt>(`/pos/sales/${sale.id}`);
        setReceipt(detail.data);
      } catch {
        /* the toast still confirms the sale; the receipt can be reopened later */
      }
    }
    setCart([]);
    setReceived('');
    setPatientName('');
    setDiscountText('');
    setDiscountReason('');
    toast.success(t('sPos.saleCompleted', 'Sale completed'));
    refetch();
  };

  const gate = usePosGate({ role: user?.role, send, rxPending });

  const complete = async () => {
    if (!canPay) return;
    setBusy(true);
    try {
      await gate.run();
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('sPos.theTillDidNotLoad', 'The till did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <Button variant="secondary" className="mt-3 min-h-12" onClick={refetch}>{t('sPos.tryAgain', 'Try again')}</Button>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-104px)] min-h-[620px] flex-col">
      <div className="pb-3">
        <PageHeader
          eyebrow={t('sPos.staffCounter', 'Staff · counter')}
          title={t('sPos.pointOfSale', 'Point of sale')}
          lede={t('sTpl.lengthProducts', { defaultValue: '{{length}} products', length: catalogue.length })}
          actions={
            <label className="relative block basis-full sm:basis-auto">
              <span className="sr-only">{t('sPos.searchMedicine', 'Search medicine')}</span>
              <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('sPos.searchMedicine2', 'Search medicine…')}
                className="min-h-12 w-full rounded-control border border-rule-strong bg-tile py-2 pl-9 pr-3 text-[14px] text-ink placeholder:text-muted focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)] sm:w-[260px]"
              />
            </label>
          }
        />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_320px] lg:grid-rows-[minmax(0,0.8fr)_minmax(0,1.2fr)] xl:grid-cols-[minmax(0,1fr)_320px_280px] xl:grid-rows-1">
        {/* CATALOGUE */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile lg:row-span-2 xl:row-span-1">
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.catalogue', 'Catalogue')}</span>
            <span className="text-[12px] text-muted">{t('sPos.tapToAdd', 'tap to add')}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto" role="region" tabIndex={0} aria-label={t('sPos.catalogue', 'Catalogue')}>
            {loading && [0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex h-14 items-center justify-between gap-3 border-b border-rule px-3">
                <div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-1/4" /></div><Skeleton className="h-4 w-14" />
              </div>
            ))}
            {!loading && catalogue.length === 0 && (
              <EmptyState
                title={t('sPos.noMedicineMatchesThatSearch', 'No medicine matches that search.')}
                description={t('sPos.checkTheSpellingOrClear', 'Check the spelling, or clear the search to see the whole catalogue.')}
                action={search ? <Button variant="secondary" className="min-h-12" onClick={() => setSearch('')}>{t('sPos.clearSearch', 'Clear search')}</Button> : undefined}
              />
            )}
            {catalogue.map((medication) => {
              const out = medication.quantity <= 0;
              return (
                <button
                  key={medication.id}
                  onClick={() => add(medication)}
                  disabled={out}
                  className="flex min-h-14 w-full items-center justify-between gap-3 border-b border-rule px-3 py-2.5 text-left transition-colors duration-150 hover:bg-wash active:bg-wash disabled:opacity-40"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold text-ink">{medication.name}</span>
                    <span className="block text-[12px] text-muted">
                      {out ? t('sPos.outOfStock', 'Out of stock') : t('sTpl.quantityInStock', { defaultValue: '{{quantity}} in stock', quantity: medication.quantity })}
                      {medication.requiresPrescription ? ' · Rx' : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-[14px] font-semibold tabular-nums text-ink">{money(medication.price)}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* CART */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile">
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.cart', 'Cart')}</span>
            <span className="text-[12px] tabular-nums text-muted">{t('sPos.lengthLines', { defaultValue: '{{length}} lines', length: cart.length })}</span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto" role="region" tabIndex={0} aria-label={t('sPos.cart', 'Cart')}>
            {cart.length === 0 ? (
              <p className="px-3 py-8 text-center text-[14px] leading-relaxed text-muted">
                {t('sPos.nothingInTheCartPick', 'Nothing in the cart. Pick a medicine on the left.')}
              </p>
            ) : (
              cart.map((line) => (
                <div key={line.medication.id} className="border-b border-rule px-3 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-[14px] font-semibold text-ink">{line.medication.name}</p>
                    <button onClick={() => changeQty(line.medication.id, -line.quantity)} aria-label={t('sTpl.removeName', { defaultValue: 'Remove {{name}}', name: line.medication.name })} className="-my-2 -mr-2 flex h-12 w-12 shrink-0 items-center justify-center rounded-control text-muted hover:bg-accent-wash hover:text-alert">
                      <TrashIcon className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => changeQty(line.medication.id, -1)}
                        aria-label={t('sTpl.removeOneName', { defaultValue: 'Remove one {{name}}', name: line.medication.name })}
                        className="flex h-12 w-12 items-center justify-center rounded-control border border-rule-strong text-muted transition-colors hover:bg-wash hover:text-ink"
                      >
                        <MinusIcon className="h-4 w-4" aria-hidden />
                      </button>
                      <span className="w-8 text-center text-[16px] font-semibold tabular-nums text-ink">{line.quantity}</span>
                      <button
                        onClick={() => changeQty(line.medication.id, 1)}
                        aria-label={t('sTpl.addOneName', { defaultValue: 'Add one {{name}}', name: line.medication.name })}
                        className="flex h-12 w-12 items-center justify-center rounded-control border border-rule-strong text-muted transition-colors hover:bg-wash hover:text-ink"
                      >
                        <PlusIcon className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                    <span className="text-[14px] tabular-nums text-ink">
                      {money(line.medication.price * line.quantity)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-rule px-3 py-2.5">
            {cart.length > 0 && (
              <DiscountField
                className="mb-3"
                subtotal={subtotal}
                amount={discountText}
                reason={discountReason}
                capPercent={capPercent}
                selfApprove={user?.role !== undefined && SELF_DISCOUNT_ROLES.includes(user.role)}
                onAmount={setDiscountText}
                onReason={setDiscountReason}
              />
            )}
            {discount > 0 && (
              <div className="flex items-baseline justify-between text-[14px] text-muted">
                <span>{t('counter.subtotal', 'Subtotal')}</span>
                <span className="tabular-nums">{money(subtotal)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between text-[14px] font-semibold text-ink">
              <span>{t('sPos.total', 'Total')}</span>
              <span className="tabular-nums">{money(total)}</span>
            </div>
          </div>
        </section>

        {/* PAYMENT */}
        <aside className="flex min-h-0 flex-col overflow-y-auto rounded-tile border border-rule bg-tile">
          <div className="border-b border-rule px-3 py-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.payment', 'Payment')}</span>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-3">
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.method', 'Method')}</p>
              <div className="mt-1 grid grid-cols-2 gap-2" role="group" aria-label={t('sPos.paymentMethod', 'Payment method')}>
                {METHODS.map((option) => (
                  <button
                    key={option.id}
                    onClick={() => setMethod(option.id)}
                    aria-pressed={method === option.id}
                    className={`min-h-12 rounded-control border px-2 text-[14px] transition-colors duration-150 ${
                      method === option.id ? 'border-action bg-wash font-semibold text-action' : 'border-rule-strong text-muted hover:border-action'
                    }`}
                  >
                    {posMethodLabel(option.id, t)}
                  </button>
                ))}
              </div>
            </div>

            {method === 'CASH' && (
              <div>
                <label htmlFor="pos-received" className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.receivedRwf', 'Received (RWF)')}</label>
                <input
                  id="pos-received"
                  value={received}
                  onChange={(event) => setReceived(event.target.value.replace(/[^0-9.]/g, ''))}
                  inputMode="decimal"
                  placeholder="0"
                  className="mt-1 min-h-12 w-full rounded-control border border-rule-strong bg-tile px-3 text-[16px] tabular-nums text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]"
                />
                <div className="mt-1.5 flex items-baseline justify-between text-[14px]">
                  <span className="text-muted">{t('sPos.change', 'Change')}</span>
                  <span className={`tabular-nums ${change < 0 ? 'text-alert' : 'text-ink'}`}>
                    {change < 0 ? t('sTpl.shortMoney', { defaultValue: 'short {{money}}', money: money(Math.abs(change)) }) : money(change)}
                  </span>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="pos-walkin" className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.walkInNameOptional', 'Walk-in name (optional)')}</label>
              <input
                id="pos-walkin"
                value={patientName}
                onChange={(event) => setPatientName(event.target.value)}
                placeholder={t('sPos.notRegistered', 'Not registered')}
                className="mt-1 min-h-12 w-full rounded-control border border-rule-strong bg-tile px-3 text-[14px] text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]"
              />
            </div>

            <div className="sticky bottom-0 -mx-3 mt-auto flex flex-col gap-2 border-t border-rule bg-tile px-3 pb-2 pt-3">
              <Button className="min-h-14 text-[15px]" onClick={complete} disabled={!canPay || busy} loading={busy}>
                {busy ? t('sMore.recording', 'Recording…') : t('sTpl.completeSaleMoney', { defaultValue: 'Complete sale · {{money}}', money: money(total) })}
              </Button>
              <p className="text-[12px] leading-snug text-muted">
                {t('sPos.stockAndTotalsAreComputed', 'Stock and totals are computed by the API; this screen only sends the lines and the payment.')}
              </p>
            </div>

            {lastSale && (
              <div className="rounded-control border border-rule bg-canvas/60 p-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.lastSale', 'Last sale')}</p>
                <p className="mt-0.5 text-[14px] text-ink">
                  {t('sPos.moneyChangeMoney2', { defaultValue: '{{money}} · change {{money2}}', money: money(lastSale.total), money2: money(lastSale.change) })}
                </p>
                <p className="text-[12px] text-muted">{t('sPos.refV', { defaultValue: 'Ref {{v}}', v: lastSale.id.slice(-8) })}</p>
              </div>
            )}
          </div>
        </aside>
      </div>

      {gate.gate && (
        <PosGateDialog
          open
          purpose={gate.gate.purpose}
          mode={gate.gate.mode}
          capPercent={gate.gate.capPercent}
          requestedPercent={gate.gate.requestedPercent}
          items={gate.gate.items}
          busy={gate.busy}
          error={gate.error}
          onSubmit={gate.submit}
          onCancel={gate.cancel}
        />
      )}

      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4">
          <div className="w-full max-w-[340px] rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-start justify-between">
              <p className="flex items-center gap-2 text-[14px] font-semibold text-action-press">
                <SuccessCheck size={24} /> {t('sPos.saleCompleted', 'Sale completed')}
              </p>
              <button onClick={() => setReceipt(null)} className="-mr-2 -mt-2 flex min-h-12 items-center px-3 text-[14px] font-semibold text-muted hover:text-ink" aria-label={t('sPos.closeReceipt', 'Close receipt')}>
                {t('sPos.close', 'Close')}
              </button>
            </div>

            <div className="mt-3 border-t border-dashed border-rule pt-3">
              <ReceiptSlip receipt={receipt} />
            </div>

            <div className="mt-3 flex gap-2 no-print">
              <Button className="min-h-12 flex-1" onClick={() => window.print()}>{t('sPos.print', 'Print')}</Button>
              <Button variant="secondary" className="min-h-12 flex-1" onClick={() => setReceipt(null)}>{t('sPos.done', 'Done')}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
