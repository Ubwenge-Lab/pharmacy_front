'use client';

/**
 * /branch/pos — Point of Sale (Uganda)
 * Walk-in counter sales module.
 * Staff can add items from branch inventory, set payment method,
 * and complete the sale. A printable receipt is shown on completion.
 */

import { POS_PAYMENT_METHODS } from '@/lib/payments';
import { useCallback, useEffect, useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { Skeleton, SuccessCheck } from '@/components/ui';
import { posMethodLabel } from '@/lib/posMethodLabel';
import { PosCapSetting } from '@/components/pos/PosCapSetting';
import { DiscountField } from '@/components/pos/DiscountField';
import { PosGateDialog } from '@/components/pos/PosGateDialog';
import { usePosGate, type SaleExtra } from '@/hooks/usePosGate';
import { usePosSettings } from '@/hooks/usePosSettings';
import { useAuth } from '@/context/AuthContext';
import { SELF_DISCOUNT_ROLES } from '@/lib/posRules';
import {
  MagnifyingGlassIcon,
  PlusIcon,
  MinusIcon,
  TrashIcon,
  ShoppingCartIcon,
  PrinterIcon,
  CheckCircleIcon,
  BanknotesIcon,
  ArrowPathIcon,
  QrCodeIcon,
  HashtagIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

// ─── Types ──────────────────────────────────────────────────────────────────

interface Medication {
  id: string;
  name: string;
  category: string;
  price: number;
  quantity: number;
  requiresPrescription: boolean;
}

interface CartItem {
  medication: Medication;
  qty: number;
}

type PaymentMethod = 'CASH' | 'MTN_MOMO' | 'AIRTEL_MONEY' | 'CARD' | 'INSURANCE';

interface Receipt {
  receiptNumber: string;
  receiptType?: string;
  date: string;
  pharmacy: { name: string; address: string; phone: string };
  customer: { name: string; phone: string };
  items: { name: string; qty: number; unitPrice: number; total: number }[];
  subtotal: number;
  discount: number;
  total: number;
  taxRate?: number;
  taxAmount?: number;
  paymentMethod: string;
  amountReceived: number;
  change: number;
}

interface DailySummary {
  date: string;
  branchId?: string;
  totalRevenue: number;
  totalTransactions: number;
  totalItemsSold: number;
  byPaymentMethod: Record<string, { count: number; amount: number }>;
}

// ─── Payment labels ──────────────────────────────────────────────────────────

const PM_LABELS: Record<PaymentMethod, string> = {
  CASH: posMethodLabel('CASH'),
  MTN_MOMO: posMethodLabel('MTN_MOMO'),
  AIRTEL_MONEY: posMethodLabel('AIRTEL_MONEY'),
  CARD: posMethodLabel('CARD'),
  INSURANCE: posMethodLabel('INSURANCE'),
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function POSPage() {
  const { t } = useTranslation();
  const receiptRef = useRef<HTMLDivElement>(null);

  // Inventory
  const fetchMedications = useCallback(async (signal: AbortSignal) => {
  const res = await api.get('/medications/pharmacy/my-medications', { signal });
  return (Array.isArray(res.data) ? res.data : res.data?.data ?? []) as Medication[];
  }, []);
  const { data: meds, loading: medsLoading, error: medsError } = useFetch<Medication[]>(fetchMedications, []);
  useEffect(() => { if (medsError) toast.error(t('sPos.failedToLoadInventory', 'Failed to load inventory')); }, [medsError]);

  // Summary
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const loadSummary = useCallback(async () => {
  try {
  const res = await api.get('/pos/sales/summary');
  setSummary(res.data);
  } catch { /* silent */ }
  }, []);
  useEffect(() => { loadSummary(); }, [loadSummary]);

  // Cart state
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const { user } = useAuth();
  const { capPercent } = usePosSettings();
  const [discountText, setDiscountText] = useState('');
  const [discountReason, setDiscountReason] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [amountReceived, setAmountReceived] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  // Scan Rx (prescription QR / ID) + branch QR
  const [prescriptionId, setPrescriptionId] = useState<string | null>(null);
  const [scanModal, setScanModal] = useState(false);
  const [scanInput, setScanInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [qrModal, setQrModal] = useState(false);
  const [qrData, setQrData] = useState<{ deepLink: string; qrDataUrl: string; branchName: string } | null>(null);
  const [qrLoading, setQrLoading] = useState(false);

  const medications = meds ?? [];
  const filtered = medications.filter(m =>
  m.quantity > 0 &&
  (m.name.toLowerCase().includes(search.toLowerCase()) ||
  m.category.toLowerCase().includes(search.toLowerCase()))
  );

  // Cart math
  const subtotal = cart.reduce((s, i) => s + i.medication.price * i.qty, 0);
  const discount = Math.min(Number(discountText) || 0, subtotal);
  const discountedTotal = Math.max(0, subtotal - discount);
  const discountReady = discount <= 0 || discountReason.trim().length >= 3;
  const rxPending = !prescriptionId && cart.some(i => i.medication.requiresPrescription);
  const change = Math.max(0, parseFloat(amountReceived || '0') - discountedTotal);

  // ── Cart actions ─────────────────────────────────────────────────────────

  const addToCart = (med: Medication) => {
  setCart(prev => {
  const existing = prev.find(i => i.medication.id === med.id);
  if (existing) {
  if (existing.qty >= med.quantity) {
  toast.error(t('sPos.onlyUnitsAvailable', { defaultValue: 'Only {{count}} units available', count: med.quantity }));
  return prev;
  }
  return prev.map(i => i.medication.id === med.id ? { ...i, qty: i.qty + 1 } : i);
  }
  return [...prev, { medication: med, qty: 1 }];
  });
  };

  const updateQty = (medId: string, delta: number) => {
  setCart(prev =>
  prev.flatMap(i => {
  if (i.medication.id !== medId) return [i];
  const newQty = i.qty + delta;
  if (newQty <= 0) return [];
  if (newQty > i.medication.quantity) {
  toast.error(t('sPos.onlyUnitsAvailable', { defaultValue: 'Only {{count}} units available', count: i.medication.quantity }));
  return [i];
  }
  return [{ ...i, qty: newQty }];
  })
  );
  };

  const clearCart = () => {
  setCart([]);
  setDiscountText('');
  setDiscountReason('');
  setAmountReceived('');
  setPatientName('');
  setPatientPhone('');
  setNotes('');
  setReceipt(null);
  setPrescriptionId(null);
  };

  // ── Scan Rx: verify a prescription (by ID or QR payload) and prefill the cart ──

  const handleScanRx = async () => {
  const input = scanInput.trim();
  if (!input) { toast.error(t('sPos.pasteThePrescriptionIdOr', 'Paste the prescription ID or QR payload')); return; }
  setScanning(true);
  try {
  const res = await api.post('/prescriptions/verify', { qrCodePayload: input });
  const rx = res.data;
  if (rx.status !== 'APPROVED') {
  toast.error(t('sTpl.prescriptionIsStatusOnlyApproved', { defaultValue: 'Prescription is {{status}}. only APPROVED prescriptions can be dispensed', status: rx.status }));
  return;
  }
  const meds = (rx.prescriptionMedications ?? [])
  .filter((m: any) => m.matchedMedication)
  .map((m: any) => ({
  medication: {
  id: m.matchedMedication.id,
  name: m.matchedMedication.name,
  category: '',
  price: Number(m.matchedMedication.price),
  quantity: m.matchedMedication.quantity,
  requiresPrescription: true,
  },
  qty: m.quantity,
  }));
  if (meds.length === 0) {
  toast.error(t('sPos.noMatchedMedicationsOnThis', 'No matched medications on this prescription'));
  return;
  }
  setCart(meds);
  setPrescriptionId(rx.id);
  setScanModal(false);
  setScanInput('');
  toast.success(t('sTpl.prescriptionVLoadedLengthItem', { defaultValue: 'Prescription {{v}}… loaded ({{length}} item(s))', v: rx.id.slice(0, 8), length: meds.length }));
  } catch (e) {
  toast.error(getErrorMessage(e));
  } finally {
  setScanning(false);
  }
  };

  // ── Branch QR: patient scans to open this branch in the portal ────────────

  const handleShowQr = async () => {
  setQrModal(true);
  if (qrData) return;
  setQrLoading(true);
  try {
  const branchId = summary?.branchId;
  if (!branchId) { toast.error(t('sPos.branchNotResolvedCheckThe', 'Branch not resolved. check the daily summary')); return; }
  const res = await api.get(`/branches/${branchId}/qr`);
  setQrData(res.data);
  } catch (e) {
  toast.error(getErrorMessage(e));
  } finally {
  setQrLoading(false);
  }
  };

  // ── Process sale ─────────────────────────────────────────────────────────

  const send = async (extra: SaleExtra) => {
  const res = await api.post('/pos/sales', {
  items: cart.map(i => ({ medicationId: i.medication.id, quantity: i.qty })),
  paymentMethod,
  amountReceived: parseFloat(amountReceived || '0'),
  ...(discount > 0 ? { discount, discountReason: discountReason.trim() } : {}),
  patientName: patientName || undefined,
  patientPhone: patientPhone || undefined,
  prescriptionId: prescriptionId || undefined,
  notes: notes || undefined,
  ...extra,
  });
  setReceipt(res.data.receipt);
  toast.success(t('sTpl.saleSalenumberCompleted', { defaultValue: 'Sale {{saleNumber}} completed!', saleNumber: res.data.saleNumber }));
  loadSummary();
  };

  const gate = usePosGate({ role: user?.role, send, rxPending });

  const handleSale = async () => {
  if (cart.length === 0) { toast.error(t('sPos.cartIsEmpty', 'Cart is empty')); return; }
  const received = parseFloat(amountReceived || '0');
  if (received < discountedTotal) {
  toast.error(t('sTpl.amountReceivedVIsLess', { defaultValue: 'Amount received ({{v}}) is less than total ({{v2}})', v: received.toLocaleString(), v2: discountedTotal.toLocaleString() }));
  return;
  }
  if (!discountReady) { toast.error(t('posRules.errReason', 'Add a reason for the discount (at least 3 letters).')); return; }
  setProcessing(true);
  try {
  await gate.run();
  } finally {
  setProcessing(false);
  }
  };

  const handlePrint = () => {
  if (!receiptRef.current) return;
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.write(`
  <html><head><title>Receipt</title>
  <style>
  @page { size: 80mm auto; margin: 4mm; }
  body { font-family: monospace; font-size: 12px; padding: 8px; max-width: 72mm; margin: 0 auto; }
  h2 { text-align: center; margin: 0 0 4px; font-size: 15px; }
  .center { text-align: center; }
  table { width: 100%; border-collapse: collapse; }
  td, th { padding: 2px 4px; }
  .right { text-align: right; }
  hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
  .total { font-weight: bold; font-size: 14px; }
  .muted { font-size: 11px; }
  </style>
  </head><body>
  ${receiptRef.current.innerHTML}
  </body></html>
  `);
  w.print();
  w.close();
  };

  // ── Receipt panel ─────────────────────────────────────────────────────────

  if (receipt) {
  return (
  <div className="max-w-lg mx-auto py-8 px-4">
  <div className="bg-wash border border-action/30 rounded-tile p-6 mb-6 flex items-center gap-3">
  <SuccessCheck size={36} />
  <div>
  <p className="font-semibold text-action">{t('sPos.saleCompleted2', 'Sale Completed')}</p>
  <p className="text-action text-sm">{receipt.receiptNumber}</p>
  </div>
  </div>

  {/* Printable receipt */}
  <div ref={receiptRef} className="bg-tile border border-rule rounded-control p-6 text-sm font-mono mb-6">
  <h2 className="text-center text-base font-bold">{receipt.pharmacy.name}</h2>
  <p className="text-center text-xs text-muted">{receipt.pharmacy.address}</p>
  <p className="text-center text-xs text-muted">{receipt.pharmacy.phone}</p>
  <hr className="my-3 border-dashed" />
  <div className="text-xs text-muted mb-1 flex justify-between">
  <span>{t('sPos.receipt', 'Receipt:')} <b>{receipt.receiptNumber}</b></span>
  <span className="font-bold text-action">{t('sPos.walkInPos', 'WALK-IN POS')}</span>
  </div>
  <div className="text-xs text-muted mb-1">{t('sPos.dateV', { defaultValue: 'Date: {{v}}', v: new Date(receipt.date).toLocaleString() })}</div>
  {receipt.customer.name && receipt.customer.name !== 'Walk-in Customer' && (
  <div className="text-xs text-muted">{t('sPos.customerNamePhone', { defaultValue: 'Customer: {{name}} {{phone}}', name: receipt.customer.name, phone: receipt.customer.phone })}</div>
  )}
  <hr className="my-3 border-dashed" />
  <table className="w-full text-xs">
  <thead>
  <tr className="border-b border-dashed">
  <th className="text-left py-1">{t('sPos.item', 'Item')}</th>
  <th className="text-right">{t('sPos.qty', 'Qty')}</th>
  <th className="text-right">{t('sPos.price', 'Price')}</th>
  <th className="text-right">{t('sPos.total', 'Total')}</th>
  </tr>
  </thead>
  <tbody>
  {receipt.items.map((item, i) => (
  <tr key={i} className="border-b border-dotted">
  <td className="py-1">{item.name}</td>
  <td className="text-right">{item.qty}</td>
  <td className="text-right">{item.unitPrice.toLocaleString()}</td>
  <td className="text-right">{item.total.toLocaleString()}</td>
  </tr>
  ))}
  </tbody>
  </table>
  <hr className="my-3 border-dashed" />
  <div className="flex justify-between"><span>{t('sPos.subtotal', 'Subtotal')}</span><span>{receipt.subtotal.toLocaleString()}</span></div>
  {receipt.discount > 0 && (
  <div className="flex justify-between text-action"><span>{t('sPos.discount', 'Discount')}</span><span>-{receipt.discount.toLocaleString()}</span></div>
  )}
  <div className="flex justify-between font-bold text-base mt-1"><span>{t('sPos.total2', 'TOTAL')}</span><span>{receipt.total.toLocaleString()} RWF</span></div>
  {(receipt.taxAmount ?? 0) > 0 && (
  <div className="flex justify-between text-xs text-muted">
  <span>{t('sPos.inclTax', { defaultValue: 'incl. Tax ({{rate}}%)', rate: (receipt.taxRate ?? 0) * 100 })}</span><span>{receipt.taxAmount!.toLocaleString()}</span>
  </div>
  )}
  <div className="flex justify-between mt-1"><span>{t('sPos.payment', 'Payment')}</span><span>{posMethodLabel(receipt.paymentMethod, t)}</span></div>
  <div className="flex justify-between"><span>{t('sPos.received', 'Received')}</span><span>{receipt.amountReceived.toLocaleString()}</span></div>
  {receipt.change > 0 && (
  <div className="flex justify-between font-semibold text-action"><span>{t('sPos.change', 'Change')}</span><span>{receipt.change.toLocaleString()}</span></div>
  )}
  <hr className="my-3 border-dashed" />
  <p className="text-center text-xs text-muted">{t('sPos.thankYouForYourPurchase', 'Thank you for your purchase!')}</p>
  </div>

  <div className="flex gap-3">
  <button onClick={handlePrint}
  className="flex-1 flex items-center justify-center gap-2 bg-ink hover:bg-action-press text-white py-3 rounded-control font-medium transition-colors">
  <PrinterIcon className="w-5 h-5" /> {t('sPos.printReceipt', 'Print Receipt')}
  </button>
  <button onClick={clearCart}
  className="flex-1 flex items-center justify-center gap-2 bg-action hover:bg-action/90 text-white py-3 rounded-control font-medium transition-colors">
  <ArrowPathIcon className="w-5 h-5" /> {t('sPos.newSale', 'New Sale')}
  </button>
  </div>
  </div>
  );
  }

  // ── Main POS UI ──────────────────────────────────────────────────────────

  return (
  <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-80px)]">

  {/* Left: Inventory search */}
  <div className="flex-1 flex flex-col min-w-0">
  {/* Header + summary */}
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
  <div>
  <p className="ev-eyebrow">{t('sPos.branchCounter', 'Branch · counter')}</p>
  <h1 className="mt-1.5 font-display text-[26px] leading-[1.15] tracking-[-0.022em] text-ink sm:text-[30px]">{t('sPos.pointOfSale2', 'Point of Sale')}</h1>
  {summary && !Array.isArray(summary) && (
  <p className="mt-1 text-[14px] text-muted">
  {t('sPos.todayColon', 'Today:')} <b>{Number(summary.totalTransactions ?? 0)}</b> {t('sPos.salesDot', 'sales ·')} <b>{Number(summary.totalRevenue ?? 0).toLocaleString()} RWF</b>
  </p>
  )}
  <PosCapSetting className="w-full" />
  </div>
  <div className="flex gap-2">
  {prescriptionId && (
  <span className="text-xs bg-wash text-action px-2.5 py-1.5 rounded-full flex items-center gap-1">
  {t('sPos.rx', 'Rx')} {prescriptionId.slice(0, 8)}… <button onClick={() => setPrescriptionId(null)} aria-label={t('sPos.removePrescription', 'Remove prescription')} className="flex h-12 w-12 items-center justify-center"><XMarkIcon className="w-4 h-4" /></button>
  </span>
  )}
  <button
  onClick={() => setScanModal(true)}
  className="flex min-h-12 items-center gap-1.5 rounded-control border border-action px-4 text-[14px] font-semibold text-action transition-colors hover:bg-wash"
  >
  <HashtagIcon className="w-4 h-4" /> {t('sPos.scanRx', 'Scan Rx')}
  </button>
  <button
  onClick={handleShowQr}
  className="flex min-h-12 items-center gap-1.5 rounded-control border border-rule-strong px-4 text-[14px] font-semibold text-muted transition-colors hover:border-action hover:text-action"
  >
  <QrCodeIcon className="w-4 h-4" /> {t('sPos.branchQr', 'Branch QR')}
  </button>
  </div>
  </div>

  {/* Search */}
  <div className="relative mb-4">
  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
  <input
  type="text"
  placeholder={t('sPos.searchMedications', 'Search medications...')}
  value={search}
  onChange={e => setSearch(e.target.value)}
  className="min-h-12 w-full rounded-control border border-rule-strong bg-tile pl-10 pr-4 text-[14px] focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]"
  />
  </div>

  {/* Medication grid */}
  {medsLoading ? (
  <div className="grid flex-1 grid-cols-2 content-start gap-3 md:grid-cols-3 xl:grid-cols-4" role="status" aria-busy="true"><span className="sr-only">{t('sPos.loadingMedications', 'Loading medications')}</span>{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[96px] rounded-control" />)}</div>
  ) : (
  <div role="region" aria-label={t('sPos.medications', 'Medications')} tabIndex={0} className="flex-1 overflow-y-auto grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 content-start focus-visible:outline-2 focus-visible:outline-action">
  {filtered.length === 0 ? (
  <div className="col-span-full text-center text-muted py-16">{t('sPos.noMedicationsFound', 'No medications found')}</div>
  ) : filtered.map(med => (
  <button
  key={med.id}
  onClick={() => addToCart(med)}
  className="ev-card ev-card--link min-h-[96px] p-3 text-left group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
  >
  <p className="font-medium text-sm text-ink truncate group-hover:text-action">{med.name}</p>
  <p className="text-xs text-muted mt-0.5 truncate">{med.category}</p>
  <div className="flex items-center justify-between mt-2">
  <span className="text-sm font-bold text-action">{med.price.toLocaleString()} RWF</span>
  <span className={`text-xs ${med.quantity <= 5 ? 'text-alert' : 'text-muted'}`}>
  {t('sPos.quantityLeft', { defaultValue: '{{quantity}} left', quantity: med.quantity })}
  </span>
  </div>
  {med.requiresPrescription && (
  <span className="text-xs bg-accent-wash text-alert px-1.5 py-0.5 rounded mt-1 inline-block">{t('sPos.rx', 'Rx')}</span>
  )}
  </button>
  ))}
  </div>
  )}
  </div>

  {/* Right: Cart + checkout */}
  <div className="w-full lg:w-96 flex flex-col bg-tile rounded-tile border border-rule overflow-hidden">

  {/* Cart header */}
  <div className="flex items-center justify-between px-5 py-4 border-b border-rule">
  <div className="flex items-center gap-2">
  <ShoppingCartIcon className="w-5 h-5 text-action" />
  <span className="font-semibold text-ink">{t('sPos.cart', 'Cart')}</span>
  {cart.length > 0 && (
  <span className="bg-action text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
  {cart.reduce((s, i) => s + i.qty, 0)}
  </span>
  )}
  </div>
  {cart.length > 0 && (
  <button onClick={clearCart} className="flex min-h-12 items-center gap-1 px-2 text-[14px] font-semibold text-alert hover:bg-accent-wash rounded-control">
  <TrashIcon className="w-4 h-4" /> {t('sPos.clear', 'Clear')}
  </button>
  )}
  </div>

  {/* Cart items */}
  <div role="region" aria-label={t('sPos.cartItems', 'Cart items')} tabIndex={0} className="flex-1 overflow-y-auto focus-visible:outline-2 focus-visible:outline-action">
  {cart.length === 0 ? (
  <div className="flex flex-col items-center justify-center h-32 text-muted">
  <ShoppingCartIcon className="w-10 h-10 mb-2" />
  <p className="text-sm">{t('sPos.tapAMedicationToAdd', 'Tap a medication to add')}</p>
  </div>
  ) : (
  <div className="divide-y divide-rule">
  {cart.map(({ medication: med, qty }) => (
  <div key={med.id} className="px-4 py-3 flex items-center gap-3">
  <div className="flex-1 min-w-0">
  <p className="text-sm font-medium text-ink truncate">{med.name}</p>
  <p className="text-xs text-muted">{t('sPos.vRwfEach', { defaultValue: '{{v}} RWF each', v: med.price.toLocaleString() })}</p>
  </div>
  <div className="flex items-center gap-1.5">
  <button onClick={() => updateQty(med.id, -1)} aria-label={t('sTpl.removeOneName', { defaultValue: 'Remove one {{name}}', name: med.name })}
  className="flex h-12 w-12 items-center justify-center rounded-full bg-canvas transition-colors hover:bg-rule">
  <MinusIcon className="w-3.5 h-3.5 text-muted" />
  </button>
  <span className="text-sm font-semibold w-6 text-center">{qty}</span>
  <button onClick={() => updateQty(med.id, 1)} aria-label={t('sTpl.addOneName', { defaultValue: 'Add one {{name}}', name: med.name })}
  className="flex h-12 w-12 items-center justify-center rounded-full bg-canvas transition-colors hover:bg-rule">
  <PlusIcon className="w-3.5 h-3.5 text-muted" />
  </button>
  </div>
  <span className="text-sm font-bold text-action w-20 text-right">
  {(med.price * qty).toLocaleString()}
  </span>
  </div>
  ))}
  </div>
  )}
  </div>

  {/* Checkout section */}
  <div className="border-t border-rule px-5 py-4 space-y-3">

  {/* Customer (optional) */}
  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
  <input
  placeholder={t('sPos.customerNameOpt', 'Customer name (opt.)')}
  value={patientName}
  onChange={e => setPatientName(e.target.value)}
  className="min-h-12 rounded-control border border-rule-strong bg-canvas px-3 text-[14px] text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]"
  />
  <input
  placeholder={t('sPos.phoneOpt', 'Phone (opt.)')}
  value={patientPhone}
  onChange={e => setPatientPhone(e.target.value)}
  className="min-h-12 rounded-control border border-rule-strong bg-canvas px-3 text-[14px] text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]"
  />
  </div>

  {/* Discount */}
  <DiscountField
  subtotal={subtotal}
  amount={discountText}
  reason={discountReason}
  capPercent={capPercent}
  selfApprove={user?.role !== undefined && SELF_DISCOUNT_ROLES.includes(user.role)}
  onAmount={setDiscountText}
  onReason={setDiscountReason}
  />

  {/* Totals */}
  <div className="bg-canvas rounded-control p-3 space-y-1">
  <div className="flex justify-between text-sm text-muted">
  <span>{t('sPos.subtotal', 'Subtotal')}</span><span>{subtotal.toLocaleString()} RWF</span>
  </div>
  {discount > 0 && (
  <div className="flex justify-between text-sm text-action">
  <span>{t('sPos.discount', 'Discount')}</span><span>-{discount.toLocaleString()} RWF</span>
  </div>
  )}
  <div className="flex justify-between text-base font-bold text-ink pt-1 border-t border-rule">
  <span>{t('sPos.total', 'Total')}</span><span>{discountedTotal.toLocaleString()} RWF</span>
  </div>
  </div>

  {/* Payment method */}
  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="group" aria-label={t('sPos.paymentMethod', 'Payment method')}>
  {(Object.entries(PM_LABELS) as [PaymentMethod, string][]).filter(([pm]) => (POS_PAYMENT_METHODS as readonly string[]).includes(pm)).map(([pm]) => (
  <button
  key={pm}
  onClick={() => setPaymentMethod(pm)}
  aria-pressed={paymentMethod === pm}
  className={`min-h-12 rounded-control px-2 py-1.5 text-[14px] font-semibold leading-tight transition-colors duration-150 ${
  paymentMethod === pm
  ? 'bg-action text-white'
  : 'bg-canvas text-muted hover:bg-rule'
  }`}
  >
  {posMethodLabel(pm, t)}
  </button>
  ))}
  </div>

  {/* Amount received */}
  <div className="flex items-center gap-2">
  <BanknotesIcon className="w-5 h-5 text-muted shrink-0" />
  <input
  type="number"
  min="0"
  aria-label={t('sPos.amountReceived', 'Amount received')}
  placeholder={t('sPos.amountReceived', 'Amount received')}
  value={amountReceived}
  onChange={e => setAmountReceived(e.target.value)}
  className="min-h-12 flex-1 rounded-control border border-rule-strong bg-tile px-3 text-[14px] font-semibold text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]"
  />
  </div>

  {change > 0 && (
  <div className="bg-wash border border-action/30 rounded-control px-4 py-2.5 flex justify-between">
  <span className="text-sm text-action">{t('sPos.change', 'Change')}</span>
  <span className="text-sm font-bold text-action">{change.toLocaleString()} RWF</span>
  </div>
  )}

  {/* Confirm sale */}
  <button
  onClick={handleSale}
  disabled={processing || cart.length === 0}
  className="ev-fill flex min-h-14 w-full items-center justify-center gap-2 rounded-control border border-transparent bg-action text-[15px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
  >
  {processing ? (
  <>
  <ArrowPathIcon className="w-5 h-5 animate-spin" /> {t('sPos.processing', 'Processing...')}
  </>
  ) : (
  <>
  <CheckCircleIcon className="w-5 h-5" /> {t('sPos.completeSale', 'Complete Sale')}
  </>
  )}
  </button>
  </div>
  </div>

  {/* Scan Rx modal */}
  {scanModal && (
  <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setScanModal(false)}>
  <div className="bg-tile rounded-tile p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
  <div className="flex items-center justify-between mb-4">
  <h2 className="font-semibold text-ink flex items-center gap-2">
  <HashtagIcon className="w-5 h-5 text-action" /> {t('sPos.scanPrescription', 'Scan Prescription')}
  </h2>
  <button onClick={() => setScanModal(false)} aria-label={t('sPos.close', 'Close')} className="flex h-12 w-12 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-ink"><XMarkIcon className="w-5 h-5" /></button>
  </div>
  <p className="text-xs text-muted mb-3">
  {t('sPos.pasteThePrescriptionIdOr2', 'Paste the prescription ID or the scanned QR payload. Only APPROVED prescriptions can be dispensed.')}
  </p>
  <textarea
  rows={3}
  value={scanInput}
  onChange={e => setScanInput(e.target.value)}
  placeholder={t('sPos.idHashOrPrescriptionId', '{"id":"…","hash":"…"} or prescription id')}
  className="w-full px-3 py-2 rounded-control border border-rule bg-canvas text-sm font-mono focus:outline-none focus:ring-2 focus:ring-action"
  />
  <button
  onClick={handleScanRx}
  disabled={scanning}
  className="ev-fill mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-control border border-transparent bg-action text-sm font-semibold text-white disabled:opacity-50"
  >
  {scanning ? <ArrowPathIcon className="w-5 h-5 animate-spin" /> : <HashtagIcon className="w-5 h-5" />}
  {t('sPos.loadIntoCart', 'Load into Cart')}
  </button>
  </div>
  </div>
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

  {/* Branch QR modal */}
  {qrModal && (
  <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setQrModal(false)}>
  <div className="bg-tile rounded-tile p-6 w-full max-w-sm text-center" onClick={e => e.stopPropagation()}>
  <div className="flex items-center justify-between mb-3">
  <h2 className="font-semibold text-ink flex items-center gap-2">
  <QrCodeIcon className="w-5 h-5 text-action" /> {t('sPos.branchQr', 'Branch QR')}
  </h2>
  <button onClick={() => setQrModal(false)} aria-label={t('sPos.close', 'Close')} className="flex h-12 w-12 items-center justify-center rounded-control text-muted hover:bg-canvas hover:text-ink"><XMarkIcon className="w-5 h-5" /></button>
  </div>
  {qrLoading ? (
  <div className="flex justify-center py-10"><LoadingSpinner /></div>
  ) : qrData ? (
  <>
  <img src={qrData.qrDataUrl} alt={t('sPos.branchQr', 'Branch QR')} className="mx-auto w-48 h-48 rounded-control border border-rule" />
  <p className="text-sm font-medium text-ink mt-3">{qrData.branchName}</p>
  <p className="text-xs text-muted mt-1 break-all">{qrData.deepLink}</p>
  <p className="text-xs text-muted mt-2">
  {t('sPos.patientScansToOpenThis', 'Patient scans to open this branch and order. print it and place it at the counter.')}
  </p>
  </>
  ) : (
  <p className="text-sm text-muted py-8">{t('sPos.couldNotLoadTheQr', 'Could not load the QR code.')}</p>
  )}
  </div>
  </div>
  )}
  </div>
  );
}
