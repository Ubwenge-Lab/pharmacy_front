// src/app/staff/pos/page.tsx

'use client';

import { receiptLines, type RawReceiptItem } from '@/lib/posReceipt';
import { useCallback, useMemo, useState } from 'react';
import { MagnifyingGlassIcon, MinusIcon, PlusIcon, TrashIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api, { unwrapData } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';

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

const METHODS: Array<{ id: Method; label: string }> = [
  { id: 'CASH', label: 'Cash' },
  { id: 'MTN_MOMO', label: 'Mobile money' },
  { id: 'AIRTEL_MONEY', label: 'Mobile money (other network)' },
  { id: 'CARD', label: 'Card' },
  { id: 'INSURANCE', label: 'Insurance' },
];

const money = (value: number) => formatCurrency(Number(value ?? 0));

export default function PosPage() {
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

  const total = cart.reduce((sum, line) => sum + line.medication.price * line.quantity, 0);
  const receivedNumber = Number(received || 0);
  const change = method === 'CASH' ? receivedNumber - total : 0;
  const canPay = cart.length > 0 && (method !== 'CASH' || receivedNumber >= total);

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

  const complete = async () => {
    if (!canPay) return;
    setBusy(true);
    try {
      const res = await api.post('/pos/sales', {
        items: cart.map((line) => ({ medicationId: line.medication.id, quantity: line.quantity })),
        paymentMethod: method,
        amountReceived: method === 'CASH' ? receivedNumber : total,
        ...(patientName.trim() ? { patientName: patientName.trim() } : {}),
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
      toast.success('Sale completed');
      refetch();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">The till did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-104px)] min-h-[620px] flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <div className="flex items-baseline gap-3">
          <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">Point of sale</h1>
          <span className="text-[11px] text-muted">{catalogue.length} products</span>
        </div>
        <label className="relative">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search medicine…"
            className="w-[240px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
          />
        </label>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_320px_260px]">
        {/* CATALOGUE */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile">
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Catalogue</span>
            <span className="text-[10px] text-muted">tap to add</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading && [0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="mx-3 my-2 h-10 animate-pulse rounded bg-canvas" />)}
            {!loading && catalogue.length === 0 && (
              <p className="px-3 py-6 text-[11.5px] text-muted">No medicine matches that search.</p>
            )}
            {catalogue.map((medication) => {
              const out = medication.quantity <= 0;
              return (
                <button
                  key={medication.id}
                  onClick={() => add(medication)}
                  disabled={out}
                  className="flex w-full items-center justify-between gap-3 border-b border-rule px-3 py-2.5 text-left hover:bg-canvas disabled:opacity-40"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-[11.5px] font-semibold text-ink">{medication.name}</span>
                    <span className="block text-[10px] text-muted">
                      {out ? 'Out of stock' : `${medication.quantity} in stock`}
                      {medication.requiresPrescription ? ' · Rx' : ''}
                    </span>
                  </span>
                  <span className="shrink-0 text-[11px] tabular-nums text-ink">{money(medication.price)}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* CART */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile">
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Cart</span>
            <span className="text-[10px] tabular-nums text-muted">{cart.length} lines</span>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {cart.length === 0 ? (
              <p className="px-3 py-8 text-center text-[11.5px] leading-relaxed text-muted">
                Nothing in the cart. Pick a medicine on the left.
              </p>
            ) : (
              cart.map((line) => (
                <div key={line.medication.id} className="border-b border-rule px-3 py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 truncate text-[11.5px] font-semibold text-ink">{line.medication.name}</p>
                    <button onClick={() => changeQty(line.medication.id, -line.quantity)} aria-label="Remove line" className="shrink-0 text-muted hover:text-accent">
                      <TrashIcon className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => changeQty(line.medication.id, -1)}
                        aria-label="Decrease"
                        className="rounded border border-rule p-0.5 text-muted hover:text-ink"
                      >
                        <MinusIcon className="h-3 w-3" aria-hidden />
                      </button>
                      <span className="w-6 text-center text-[11.5px] tabular-nums text-ink">{line.quantity}</span>
                      <button
                        onClick={() => changeQty(line.medication.id, 1)}
                        aria-label="Increase"
                        className="rounded border border-rule p-0.5 text-muted hover:text-ink"
                      >
                        <PlusIcon className="h-3 w-3" aria-hidden />
                      </button>
                    </div>
                    <span className="text-[11.5px] tabular-nums text-ink">
                      {money(line.medication.price * line.quantity)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-rule px-3 py-2.5">
            <div className="flex items-baseline justify-between text-[12.5px] font-semibold text-ink">
              <span>Total</span>
              <span className="tabular-nums">{money(total)}</span>
            </div>
          </div>
        </section>

        {/* PAYMENT */}
        <aside className="flex min-h-0 flex-col overflow-y-auto rounded-tile border border-rule bg-tile">
          <div className="border-b border-rule px-3 py-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Payment</span>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-3">
            <div>
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Method</p>
              <div className="mt-1 grid grid-cols-2 gap-1">
                {METHODS.map((option) => (
                  <button
                    key={option.id}
                    onClick={() => setMethod(option.id)}
                    className={`rounded-control border px-2 py-1.5 text-[10.5px] ${
                      method === option.id ? 'border-action bg-wash font-semibold text-action' : 'border-rule text-muted'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {method === 'CASH' && (
              <div>
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Received</p>
                <input
                  value={received}
                  onChange={(event) => setReceived(event.target.value.replace(/[^0-9.]/g, ''))}
                  inputMode="decimal"
                  placeholder="0"
                  className="mt-1 w-full rounded-control border border-rule bg-tile px-2 py-1.5 text-[13px] tabular-nums text-ink"
                />
                <div className="mt-1 flex items-baseline justify-between text-[11px]">
                  <span className="text-muted">Change</span>
                  <span className={`tabular-nums ${change < 0 ? 'text-accent' : 'text-ink'}`}>
                    {change < 0 ? `short ${money(Math.abs(change))}` : money(change)}
                  </span>
                </div>
              </div>
            )}

            <div>
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Walk-in name (optional)</p>
              <input
                value={patientName}
                onChange={(event) => setPatientName(event.target.value)}
                placeholder="Not registered"
                className="mt-1 w-full rounded-control border border-rule bg-tile px-2 py-1.5 text-[11.5px] text-ink"
              />
            </div>

            <div className="mt-auto flex flex-col gap-2 border-t border-rule pt-3">
              <button
                onClick={complete}
                disabled={!canPay || busy}
                className="rounded-control bg-action px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40"
              >
                {busy ? 'Recording…' : `Complete sale · ${money(total)}`}
              </button>
              <p className="text-[9.5px] leading-snug text-muted">
                Stock and totals are computed by the API; this screen only sends the lines and the payment.
              </p>
            </div>

            {lastSale && (
              <div className="rounded-control border border-rule bg-canvas/60 p-2">
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Last sale</p>
                <p className="mt-0.5 text-[11.5px] text-ink">
                  {money(lastSale.total)} · change {money(lastSale.change)}
                </p>
                <p className="text-[10px] text-muted">Ref {lastSale.id.slice(-8)}</p>
              </div>
            )}
          </div>
        </aside>
      </div>

      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 no-print">
          <div className="w-full max-w-[340px] rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-start justify-between">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Receipt</p>
              <button onClick={() => setReceipt(null)} className="text-[11px] text-muted" aria-label="Close receipt">
                Close
              </button>
            </div>

            <div id="receipt-print" className="mt-3 border-t border-dashed border-rule pt-3">
              <p className="text-center font-display text-[15px] text-ink">E-Vuze Pharmacy</p>
              <p className="mt-0.5 text-center text-[10px] text-muted">
                {receipt.saleNumber ?? receipt.id.slice(-8)} ·{' '}
                {receipt.createdAt
                  ? new Date(receipt.createdAt).toLocaleString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : ''}
              </p>

              <div className="mt-3 border-t border-dashed border-rule pt-2">
                {receiptLines(receipt.items).map((line) => (
                  <div key={line.key} className="py-0.5 text-[11px]">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="min-w-0 truncate text-ink">{line.name}</span>
                      <span className="shrink-0 tabular-nums text-ink">{money(line.lineTotal)}</span>
                    </div>
                    <p className="text-[10px] tabular-nums text-muted">
                      {line.quantity} × {money(line.unitPrice)}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-2 border-t border-dashed border-rule pt-2 text-[11px]">
                <Row label="Subtotal" value={money(Number(receipt.subtotal ?? receipt.total ?? 0))} />
                {Number(receipt.discount ?? 0) > 0 && <Row label="Discount" value={`−${money(Number(receipt.discount))}`} />}
                <div className="mt-1 flex items-baseline justify-between text-[12px] font-semibold text-ink">
                  <span>Total</span>
                  <span className="tabular-nums">{money(Number(receipt.total ?? 0))}</span>
                </div>
                <div className="mt-1">
                  <Row label={human(receipt.paymentMethod)} value={money(Number(receipt.amountReceived ?? 0))} />
                  <Row label="Change" value={money(Number(receipt.change ?? 0))} />
                </div>
              </div>

              {receipt.patientName && <p className="mt-2 text-[10px] text-muted">Patient: {receipt.patientName}</p>}
              <p className="mt-3 text-center text-[9.5px] text-muted">Thank you.</p>
            </div>

            <div className="mt-3 flex gap-2 no-print">
              <button
                onClick={() => window.print()}
                className="flex-1 rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white"
              >
                Print
              </button>
              <button
                onClick={() => setReceipt(null)}
                className="flex-1 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between text-muted">
      <span>{label}</span>
      <span className="tabular-nums text-ink">{value}</span>
    </div>
  );
}

function human(value?: string) {
  return (value ?? '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}
