'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  ArrowRightOnRectangleIcon,
  CameraIcon,
  MagnifyingGlassIcon,
  MinusIcon,
  PlusCircleIcon,
  PlusIcon,
  PrinterIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';
import api, { unwrapData } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import HelpButton from '@/components/help/HelpButton';
import { useAuth } from '@/context/AuthContext';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { BrandMark } from '@/components/brand/BrandMark';
import ReceiptSlip, { type SaleReceipt } from '@/components/counter/ReceiptSlip';
import CameraScan, { cameraScanSupported } from '@/components/counter/CameraScan';
import { DiscountField } from '@/components/pos/DiscountField';
import { PosGateDialog } from '@/components/pos/PosGateDialog';
import { usePosGate, type SaleExtra } from '@/hooks/usePosGate';
import { usePosSettings } from '@/hooks/usePosSettings';
import { SELF_DISCOUNT_ROLES } from '@/lib/posRules';
import {
  PAPER_WIDTHS,
  addToCart,
  cartTotal,
  cashResult,
  changeQuantity,
  createScanDetector,
  paperClass,
  parseTendered,
  quickTenders,
  resolveScan,
  type CounterLine,
  type CounterMedication,
  type PaperWidth,
} from '@/lib/counterPos';

const money = (n: number) => formatCurrency(n);
const PAPER_KEY = 'evuze.counter.paper';

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action';
const BTN_ICON = `inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-control border border-rule-strong bg-tile text-ink hover:bg-wash disabled:opacity-40 ${FOCUS}`;

/**
 * The counter till: one full-screen screen for walk-in cash sales.
 * Same endpoints as the staff and branch POS: GET /medications/pharmacy/my-medications,
 * POST /pos/sales, GET /pos/sales/:id. The server owns stock and totals.
 */
export default function CounterPOS() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();

  const searchRef = useRef<HTMLInputElement>(null);
  const detector = useRef(createScanDetector());

  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CounterLine[]>([]);
  const [tendered, setTendered] = useState('');
  const [name, setName] = useState('');
  const [discountText, setDiscountText] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<SaleReceipt | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [canCamera, setCanCamera] = useState(false);
  const [online, setOnline] = useState(true);
  const [paper, setPaper] = useState<PaperWidth>('80');
  const [lastScan, setLastScan] = useState<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get('/medications/pharmacy/my-medications', { signal });
    return unwrapData<CounterMedication>(res.data);
  }, []);
  const { data, loading, error, refetch } = useFetch(load, []);
  const medications = useMemo(() => data ?? [], [data]);

  const catalogue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medications
      .filter((m) => (q ? m.name.toLowerCase().includes(q) || (m.category ?? '').toLowerCase().includes(q) : true))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [medications, search]);

  const subtotal = cartTotal(cart);
  const discount = Math.min(Number(discountText) || 0, subtotal);
  const total = Math.max(0, subtotal - discount);
  const { capPercent } = usePosSettings();
  const discountReady = discount <= 0 || discountReason.trim().length >= 3;
  const received = parseTendered(tendered);
  const cash = cashResult(total, received, cart.length > 0 && discountReady);
  const tenders = quickTenders(total);

  const focusSearch = useCallback(() => {
    // after a tap on a button the field is focused again, so the next scan always lands in it
    requestAnimationFrame(() => searchRef.current?.focus());
  }, []);

  const add = useCallback(
    (med: CounterMedication) => {
      setCart((lines) => addToCart(lines, med));
      focusSearch();
    },
    [focusSearch],
  );

  const handleScan = useCallback(
    (code: string) => {
      setSearch('');
      const hit = resolveScan(code, medications);
      if (hit && hit.quantity > 0) {
        add(hit);
        setLastScan(null);
      } else if (hit) {
        toast.error(t('counter.outOfStock', 'Out of stock'));
      } else {
        // the API sends no barcode field yet: show the code in the search box so a name match still works
        setSearch(code);
        setLastScan(code);
      }
    },
    [medications, add, t],
  );
  const scanRef = useRef(handleScan);
  useEffect(() => {
    scanRef.current = handleScan;
  });

  // One document-level listener feeds the scan detector. The cash and name fields opt out.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-no-scan]')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter') {
        const code = detector.current.finish(performance.now());
        if (code) {
          e.preventDefault();
          scanRef.current(code);
        }
        return;
      }
      if (e.key.length === 1) {
        detector.current.push(e.key, performance.now());
        // typing with focus elsewhere (a button just tapped) goes to the search field
        const tag = target?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !target?.isContentEditable) {
          searchRef.current?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, []);

  useEffect(() => {
    searchRef.current?.focus();
    setCanCamera(cameraScanSupported());
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    try {
      const saved = localStorage.getItem(PAPER_KEY);
      if (saved === '58' || saved === '80') setPaper(saved);
    } catch {
      /* storage blocked */
    }
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  // The print stylesheet reads the paper width from a class on <body> while a receipt is open.
  useEffect(() => {
    if (!receipt) return;
    document.body.classList.add(paperClass(paper));
    return () => document.body.classList.remove(paperClass(paper));
  }, [receipt, paper]);

  const choosePaper = (w: PaperWidth) => {
    setPaper(w);
    try {
      localStorage.setItem(PAPER_KEY, w);
    } catch {
      /* storage blocked */
    }
  };

  const newSale = () => {
    setCart([]);
    setTendered('');
    setName('');
    setDiscountText('');
    setDiscountReason('');
    setSearch('');
    setReceipt(null);
    setLastScan(null);
    setCameraOpen(false);
    focusSearch();
  };

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setSearch('');
    } else if (e.key === 'Enter' && !e.defaultPrevented) {
      // a person pressed Enter: take the only match, if there is exactly one
      if (catalogue.length === 1 && catalogue[0].quantity > 0) {
        add(catalogue[0]);
        setSearch('');
      }
    }
  };

  const rxPending = cart.some((l) => l.medication.requiresPrescription);

  const send = async (extra: SaleExtra) => {
    const lines = cart;
    const res = await api.post('/pos/sales', {
      items: lines.map((l) => ({ medicationId: l.medication.id, quantity: l.quantity })),
      paymentMethod: 'CASH',
      amountReceived: received,
      ...(discount > 0 ? { discount, discountReason: discountReason.trim() } : {}),
      ...(name.trim() ? { patientName: name.trim() } : {}),
      ...extra,
    });
    const sale = res.data as { id?: string; total?: number; change?: number };
    let slip: SaleReceipt | null = null;
    if (sale?.id) {
      try {
        slip = (await api.get<SaleReceipt>(`/pos/sales/${sale.id}`)).data;
      } catch {
        /* fall back to what was just sent */
      }
    }
    setReceipt(
      slip ?? {
        id: sale?.id ?? 'sale',
        total: sale?.total ?? total,
        subtotal,
        discount,
        paymentMethod: 'CASH',
        amountReceived: received,
        change: sale?.change ?? cash.change,
        patientName: name.trim() || null,
        createdAt: new Date().toISOString(),
        items: lines.map((l) => ({ name: l.medication.name, quantity: l.quantity, unitPrice: l.medication.price })),
      },
    );
    toast.success(t('counter.saleDone', 'Sale completed'));
    refetch();
  };

  const gate = usePosGate({ role: user?.role, send, rxPending });

  const complete = async () => {
    if (!cash.canPay || busy || !online) return;
    setBusy(true);
    try {
      await gate.run();
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await logout();
    router.push('/login');
  };

  const portalHref = user?.role === 'BRANCH_MANAGER' ? '/branch/dashboard' : '/staff/dashboard';

  return (
    <div className="counter-root flex h-full min-h-0 flex-col bg-canvas text-ink">
      {/* TOP BAR */}
      <header className="no-print flex shrink-0 flex-wrap items-center gap-2 border-b border-rule bg-tile px-3 py-2 md:px-4">
        <span className="flex items-center gap-2 font-display text-[18px] text-action">
          <BrandMark className="h-8 w-8" />
          {t('counter.title', 'E-Vuze Counter')}
        </span>
        <span className="ml-1 hidden text-[14px] text-muted lg:inline">{user?.email}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <HelpButton role="cashier" />
          {!online && (
            <span role="status" className="rounded-control border border-accent/50 bg-accent-wash px-3 py-2 text-[14px] font-semibold text-alert">
              {t('counter.offline', 'Offline: sales need a connection')}
            </span>
          )}
          <button
            type="button"
            onClick={newSale}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-control bg-action px-4 text-[15px] font-semibold text-white hover:bg-action-press ${FOCUS}`}
          >
            <PlusCircleIcon className="h-5 w-5" aria-hidden />
            {t('counter.newSale', 'New walk-in sale')}
          </button>
          {canCamera && (
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-control border border-rule-strong bg-tile px-4 text-[15px] font-semibold text-action hover:bg-wash ${FOCUS}`}
            >
              <CameraIcon className="h-5 w-5" aria-hidden />
              {t('counter.scanCamera', 'Scan with camera')}
            </button>
          )}
          <LanguageSwitcher touch />
          <Link href={portalHref} className={`inline-flex min-h-[48px] items-center rounded-control px-3 text-[14px] font-semibold text-action hover:bg-wash ${FOCUS}`}>
            {t('counter.portal', 'Portal')}
          </Link>
          <button type="button" onClick={signOut} className={`inline-flex min-h-[48px] items-center gap-2 rounded-control px-3 text-[14px] font-semibold text-muted hover:bg-wash ${FOCUS}`}>
            <ArrowRightOnRectangleIcon className="h-5 w-5" aria-hidden />
            {t('common.logout', 'Sign out')}
          </button>
        </div>
      </header>

      {error ? (
        <div className="no-print m-4 rounded-tile border border-rule bg-tile p-6">
          <p className="text-[16px] font-semibold text-ink">{t('counter.loadFailed', 'The till did not load.')}</p>
          <p className="mt-1 text-[14px] text-muted">{error}</p>
          <button type="button" onClick={refetch} className={`mt-3 min-h-[48px] rounded-control border border-rule-strong px-4 text-[15px] font-semibold text-action ${FOCUS}`}>
            {t('counter.retry', 'Try again')}
          </button>
        </div>
      ) : (
        <main className="counter-main no-print grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 md:grid-cols-[minmax(0,1fr)_380px] md:overflow-hidden md:p-4 lg:grid-cols-[minmax(0,1fr)_420px]">
          {/* CATALOGUE */}
          <section aria-label={t('counter.catalogue', 'Medicines')} className="flex min-h-[420px] min-w-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile md:min-h-0">
            <div className="border-b border-rule p-3">
              <label className="relative block">
                <span className="sr-only">{t('counter.search', 'Scan or search medicine')}</span>
                <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  ref={searchRef}
                  type="search"
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={onSearchKeyDown}
                  placeholder={t('counter.search', 'Scan or search medicine')}
                  className={`h-14 w-full rounded-control border border-rule-strong bg-canvas pl-11 pr-3 text-[16px] text-ink placeholder:text-muted ${FOCUS}`}
                />
              </label>
              <p className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[14px] text-muted" aria-live="polite">
                <span>{t('counter.products', '{{n}} products', { n: catalogue.length })}</span>
                {lastScan && (
                  <span className="text-alert">{t('counter.unknownCode', 'No product has the code {{code}}', { code: lastScan })}</span>
                )}
              </p>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {loading && [0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="mx-3 my-2 h-14 animate-pulse rounded bg-canvas" />)}
              {!loading && catalogue.length === 0 && (
                <p className="px-4 py-8 text-[15px] text-muted">{t('counter.noMatch', 'No medicine matches that search.')}</p>
              )}
              <ul className="grid grid-cols-1 xl:grid-cols-2">
                {catalogue.map((m) => {
                  const out = m.quantity <= 0;
                  return (
                    <li key={m.id} className="border-b border-rule">
                      <button
                        type="button"
                        onClick={() => add(m)}
                        disabled={out}
                        className={`flex min-h-[64px] w-full items-center justify-between gap-3 px-4 py-2 text-left hover:bg-wash disabled:opacity-40 ${FOCUS}`}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[16px] font-semibold text-ink">{m.name}</span>
                          <span className="block text-[14px] text-muted">
                            {out ? t('counter.outOfStock', 'Out of stock') : t('counter.inStock', '{{n}} in stock', { n: m.quantity })}
                            {m.requiresPrescription ? ' · Rx' : ''}
                          </span>
                        </span>
                        <span className="shrink-0 text-[16px] font-semibold tabular-nums text-ink">{money(m.price)}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>

          {/* CART + CASH */}
          <aside aria-label={t('counter.cart', 'Cart')} className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile">
            <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
              <h1 className="text-[14px] font-semibold uppercase tracking-[0.12em] text-muted">{t('counter.cart', 'Cart')}</h1>
              <span className="text-[14px] tabular-nums text-muted">{t('counter.lines', '{{n}} lines', { n: cart.length })}</span>
            </div>

            <div className="min-h-[120px] flex-1 overflow-y-auto">
              {cart.length === 0 ? (
                <p className="px-4 py-8 text-center text-[15px] leading-relaxed text-muted">
                  {t('counter.cartEmpty', 'Scan a barcode or tap a medicine to start a sale.')}
                </p>
              ) : (
                <ul>
                  {cart.map((line) => (
                    <li key={line.medication.id} className="border-b border-rule px-4 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="min-w-0 break-words text-[16px] font-semibold text-ink">{line.medication.name}</p>
                        <span className="shrink-0 text-[16px] font-semibold tabular-nums text-ink">{money(line.medication.price * line.quantity)}</span>
                      </div>
                      <div className="mt-1 flex items-center justify-between">
                        <div className="flex items-center gap-1">
                          <button type="button" className={BTN_ICON} aria-label={t('counter.decrease', 'Fewer')} onClick={() => setCart((l) => changeQuantity(l, line.medication.id, -1))}>
                            <MinusIcon className="h-5 w-5" aria-hidden />
                          </button>
                          <span className="w-10 text-center text-[18px] font-semibold tabular-nums" aria-live="polite">{line.quantity}</span>
                          <button
                            type="button"
                            className={BTN_ICON}
                            aria-label={t('counter.increase', 'More')}
                            disabled={line.quantity >= line.medication.quantity}
                            onClick={() => setCart((l) => changeQuantity(l, line.medication.id, 1))}
                          >
                            <PlusIcon className="h-5 w-5" aria-hidden />
                          </button>
                        </div>
                        <button type="button" className={`${BTN_ICON} text-alert`} aria-label={t('counter.remove', 'Remove')} onClick={() => setCart((l) => changeQuantity(l, line.medication.id, -line.quantity))}>
                          <TrashIcon className="h-5 w-5" aria-hidden />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="shrink-0 space-y-3 border-t border-rule p-4">
              {cart.length > 0 && (
                <DiscountField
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
              <div className="flex items-baseline justify-between">
                <span className="text-[16px] font-semibold text-ink">{t('counter.total', 'Total')}</span>
                <span className="text-[28px] font-semibold tabular-nums text-ink" data-testid="counter-total">{money(total)}</span>
              </div>

              <div>
                <label htmlFor="counter-cash" className="text-[14px] font-semibold text-muted">{t('counter.cashReceived', 'Cash received')}</label>
                <input
                  id="counter-cash"
                  data-no-scan
                  value={tendered}
                  onChange={(e) => setTendered(e.target.value.replace(/[^0-9.]/g, ''))}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="0"
                  className={`mt-1 h-14 w-full rounded-control border border-rule-strong bg-canvas px-3 text-[22px] tabular-nums text-ink ${FOCUS}`}
                />
                {tenders.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {tenders.map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => {
                          setTendered(String(v));
                          focusSearch();
                        }}
                        className={`min-h-[48px] rounded-control border border-rule-strong bg-tile px-3 text-[15px] font-semibold tabular-nums text-action hover:bg-wash ${FOCUS}`}
                      >
                        {v === total ? t('counter.exact', 'Exact') : money(v)}
                      </button>
                    ))}
                  </div>
                )}
                <p className="mt-2 flex items-baseline justify-between text-[16px]" aria-live="polite">
                  {cash.short > 0 ? (
                    <>
                      <span className="text-alert">{t('counter.short', 'Still to pay')}</span>
                      <span className="font-semibold tabular-nums text-alert" data-testid="counter-short">{money(cash.short)}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-muted">{t('counter.change', 'Change')}</span>
                      <span className="text-[22px] font-semibold tabular-nums text-ink" data-testid="counter-change">{money(cash.change)}</span>
                    </>
                  )}
                </p>
              </div>

              <div>
                <label htmlFor="counter-name" className="text-[14px] font-semibold text-muted">{t('counter.walkInName', 'Customer name (optional)')}</label>
                <input
                  id="counter-name"
                  data-no-scan
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="off"
                  placeholder={t('counter.notRegistered', 'Not registered')}
                  className={`mt-1 h-12 w-full rounded-control border border-rule-strong bg-canvas px-3 text-[16px] text-ink ${FOCUS}`}
                />
              </div>

              <button
                type="button"
                onClick={complete}
                disabled={!cash.canPay || busy || !online}
                className={`min-h-[56px] w-full rounded-control bg-action px-4 text-[17px] font-semibold text-white hover:bg-action-press disabled:opacity-40 ${FOCUS}`}
              >
                {busy ? t('counter.recording', 'Recording…') : `${t('counter.completeSale', 'Complete sale')} · ${money(total)}`}
              </button>
            </div>
          </aside>
        </main>
      )}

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

      {cameraOpen && (
        <CameraScan
          onCode={(code) => {
            handleScan(code);
          }}
          onClose={() => {
            setCameraOpen(false);
            focusSearch();
          }}
        />
      )}

      {receipt && (
        <div className="receipt-layer fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-ink/50 p-4" role="dialog" aria-modal="true" aria-label={t('counter.receipt', 'Receipt')}>
          <div className="w-full max-w-[420px] rounded-tile border border-rule bg-tile p-4">
            <div className="no-print mb-3 flex items-center justify-between gap-2">
              <p className="text-[14px] font-semibold uppercase tracking-[0.12em] text-muted">{t('counter.receipt', 'Receipt')}</p>
              <div className="flex items-center gap-1" role="group" aria-label={t('counter.paperWidth', 'Paper width')}>
                {PAPER_WIDTHS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={paper === w}
                    onClick={() => choosePaper(w)}
                    className={`min-h-[44px] min-w-[64px] rounded-control border px-3 text-[14px] font-semibold ${FOCUS} ${paper === w ? 'border-action bg-wash text-action' : 'border-rule-strong text-muted'}`}
                  >
                    {w} mm
                  </button>
                ))}
              </div>
            </div>
            <ReceiptSlip receipt={receipt} />
            <div className="no-print mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => window.print()} className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-control border border-rule-strong bg-tile px-3 text-[16px] font-semibold text-action hover:bg-wash ${FOCUS}`}>
                <PrinterIcon className="h-5 w-5" aria-hidden />
                {t('counter.print', 'Print receipt')}
              </button>
              <button type="button" onClick={newSale} className={`min-h-[52px] rounded-control bg-action px-3 text-[16px] font-semibold text-white hover:bg-action-press ${FOCUS}`}>
                {t('counter.newSale', 'New walk-in sale')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
