// Pure logic for the /cashier counter till: cart maths, cash and change, and the
// keyboard-wedge barcode scanner detector. No React, no network: easy to test.

export interface CounterMedication {
  id: string;
  name: string;
  price: number;
  quantity: number;
  requiresPrescription?: boolean;
  category?: string;
  barcode?: string | null;
  sku?: string | null;
  code?: string | null;
}

export interface CounterLine {
  medication: CounterMedication;
  quantity: number;
}

/** Add one unit; never beyond the stock on hand. */
export function addToCart(lines: CounterLine[], medication: CounterMedication): CounterLine[] {
  if (medication.quantity <= 0) return lines;
  const existing = lines.find((l) => l.medication.id === medication.id);
  if (existing) {
    if (existing.quantity >= medication.quantity) return lines;
    return lines.map((l) => (l.medication.id === medication.id ? { ...l, quantity: l.quantity + 1 } : l));
  }
  return [...lines, { medication, quantity: 1 }];
}

/** Change a quantity by delta; a line that reaches 0 is removed; never beyond stock. */
export function changeQuantity(lines: CounterLine[], id: string, delta: number): CounterLine[] {
  return lines
    .map((l) => {
      if (l.medication.id !== id) return l;
      const next = l.quantity + delta;
      if (next > l.medication.quantity) return l;
      return { ...l, quantity: next };
    })
    .filter((l) => l.quantity > 0);
}

export const cartTotal = (lines: CounterLine[]): number =>
  lines.reduce((sum, l) => sum + l.medication.price * l.quantity, 0);

/** Parse what the cashier typed into the cash field ("12 500", "12,500", "12500.5"). */
export function parseTendered(raw: string): number {
  const n = Number(raw.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

export interface CashResult {
  /** Money to hand back (0 when short). */
  change: number;
  /** Money still to collect (0 when covered). */
  short: number;
  /** True when the cart is not empty and the cash covers the total. */
  canPay: boolean;
}

export function cashResult(total: number, tendered: number, hasItems = total > 0): CashResult {
  const diff = tendered - total;
  return { change: diff > 0 ? diff : 0, short: diff < 0 ? -diff : 0, canPay: hasItems && diff >= 0 };
}

/** Handy cash buttons: exact, then the total rounded up to common notes. */
export function quickTenders(total: number): number[] {
  if (total <= 0) return [];
  const out = new Set<number>([total]);
  for (const step of [500, 1000, 5000, 10000, 20000]) {
    const up = Math.ceil(total / step) * step;
    if (up >= total) out.add(up);
  }
  return [...out].sort((a, b) => a - b).slice(0, 4);
}

/** Find a product for a scanned code: id, barcode, sku or code field, else a single exact name. */
export function resolveScan(code: string, medications: CounterMedication[]): CounterMedication | null {
  const c = code.trim().toLowerCase();
  if (!c) return null;
  const same = (v?: string | null) => typeof v === 'string' && v.trim().toLowerCase() === c;
  return (
    medications.find((m) => same(m.id) || same(m.barcode) || same(m.sku) || same(m.code)) ??
    medications.find((m) => m.name.trim().toLowerCase() === c) ??
    null
  );
}

export interface ScanDetectorOptions {
  /** Largest gap between two keystrokes of one scan. Scanners type in ~5-30 ms; people take >100 ms. */
  maxGapMs?: number;
  /** Shortest code that counts as a scan. */
  minLength?: number;
}

/**
 * Tells a USB keyboard-wedge scanner from a person typing. Feed every printable key with its
 * timestamp; call finish() on Enter. A scan is a run of >= minLength characters whose gaps are all
 * <= maxGapMs and where Enter follows within maxGapMs.
 */
export function createScanDetector({ maxGapMs = 60, minLength = 4 }: ScanDetectorOptions = {}) {
  let chars: string[] = [];
  let last: number | null = null;

  const reset = () => {
    chars = [];
    last = null;
  };

  return {
    push(key: string, now: number) {
      if (key.length !== 1) return;
      if (last !== null && now - last > maxGapMs) chars = [];
      chars.push(key);
      last = now;
    },
    /** Called on Enter: returns the scanned code, or null when this was a person typing. */
    finish(now: number): string | null {
      const fast = last !== null && now - last <= maxGapMs;
      const code = chars.join('');
      reset();
      return fast && code.length >= minLength ? code : null;
    },
    reset,
    /** Number of characters in the current burst (for tests / debugging). */
    get length() {
      return chars.length;
    },
  };
}

/** Print widths the till supports. */
export type PaperWidth = '58' | '80';
export const PAPER_WIDTHS: PaperWidth[] = ['58', '80'];
export const paperClass = (w: PaperWidth) => `paper-${w}`;
