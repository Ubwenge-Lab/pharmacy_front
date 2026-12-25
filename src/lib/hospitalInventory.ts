/**
 * Hospital drug stock: what the reception of `GET /hospitals/:id/drug-stock`
 * looks like, and the rules the inventory page uses (stock state, expiry,
 * filtering, summary, update payload). Kept out of the page so they can be
 * tested without a browser.
 */
import { intlLocale } from '@/lib/tr';

export interface StockDrug {
  brandName?: string | null;
  genericName?: string | null;
  dosageStrength?: string | null;
  dosageForm?: string | null;
}

export interface HospitalStockItem {
  hospitalId: string;
  drugId: string;
  quantity: number;
  unitPrice: number | string;
  expiryDate: string;
  reorderLevel: number;
  lastUpdated: string;
  lowStockAlert?: boolean;
  drug?: StockDrug | null;
}

export type StockState = 'ok' | 'low' | 'out';
export type StockFilter = 'all' | 'low' | 'out' | 'expiring';

/** How many days before expiry an item counts as expiring soon. */
export const EXPIRY_WINDOW_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export function stockState(item: Pick<HospitalStockItem, 'quantity' | 'reorderLevel'>): StockState {
  if (item.quantity <= 0) return 'out';
  if (item.quantity <= item.reorderLevel) return 'low';
  return 'ok';
}

/** Whole days until expiry (negative when already expired), or null for a bad date.
 *
 * Counted between UTC calendar days, so an item that expires later today is 0
 * ("Expires today") rather than 1 ("tomorrow").
 */
export function daysUntilExpiry(iso: string, now: Date = new Date()): number | null {
  const e = new Date(iso);
  if (Number.isNaN(e.getTime())) return null;
  const expiryDay = Date.UTC(e.getUTCFullYear(), e.getUTCMonth(), e.getUTCDate());
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((expiryDay - today) / DAY_MS);
}

export function isExpiringSoon(item: Pick<HospitalStockItem, 'expiryDate'>, now: Date = new Date(), days = EXPIRY_WINDOW_DAYS): boolean {
  const left = daysUntilExpiry(item.expiryDate, now);
  return left !== null && left <= days;
}

/** Short expiry note for the table, or '' when it is further out than the window. */
export function expiryNote(iso: string, now: Date = new Date(), days = EXPIRY_WINDOW_DAYS): string {
  const left = daysUntilExpiry(iso, now);
  if (left === null || left > days) return '';
  if (left < 0) return left === -1 ? 'Expired yesterday' : `Expired ${-left} days ago`;
  if (left === 0) return 'Expires today';
  if (left === 1) return 'Expires tomorrow';
  return `Expires in ${left} days`;
}

/** `21 Dec 2026` in UTC so a date never slips a day in another timezone. */
export function formatStockDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  return d.toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function drugLabel(item: Pick<HospitalStockItem, 'drug'>): string {
  const d = item.drug;
  const name = d?.brandName || d?.genericName || 'Unnamed drug';
  return name;
}

export function drugDetail(item: Pick<HospitalStockItem, 'drug'>): string {
  const d = item.drug;
  if (!d) return '';
  return [d.genericName && d.genericName !== d.brandName ? d.genericName : null, d.dosageStrength, d.dosageForm]
    .filter(Boolean)
    .join(' \u00b7 ');
}

export function filterStock(
  items: HospitalStockItem[],
  filter: StockFilter,
  search: string,
  now: Date = new Date(),
): HospitalStockItem[] {
  const q = search.trim().toLowerCase();
  return items.filter((item) => {
    if (filter === 'low' && stockState(item) !== 'low') return false;
    if (filter === 'out' && stockState(item) !== 'out') return false;
    if (filter === 'expiring' && !isExpiringSoon(item, now)) return false;
    if (!q) return true;
    return `${item.drug?.brandName ?? ''} ${item.drug?.genericName ?? ''} ${item.drug?.dosageStrength ?? ''} ${item.drug?.dosageForm ?? ''}`
      .toLowerCase()
      .includes(q);
  });
}

export interface StockSummary {
  total: number;
  units: number;
  low: number;
  out: number;
  expiring: number;
}

export function summarize(items: HospitalStockItem[], now: Date = new Date()): StockSummary {
  let units = 0;
  let low = 0;
  let out = 0;
  let expiring = 0;
  for (const item of items) {
    units += Math.max(0, item.quantity);
    const state = stockState(item);
    if (state === 'low') low += 1;
    if (state === 'out') out += 1;
    if (isExpiringSoon(item, now)) expiring += 1;
  }
  return { total: items.length, units, low, out, expiring };
}

/** What is wrong with the two stock inputs, or null. */
export function stockUpdateError(qtyOnHand: string, reorderLevel: string): string | null {
  for (const [label, raw] of [['Quantity on hand', qtyOnHand], ['Reorder level', reorderLevel]] as const) {
    const value = raw.trim();
    if (value === '') return `${label} is required.`;
    if (!/^\d+$/.test(value)) return `${label} must be a whole number of 0 or more.`;
  }
  return null;
}

/** Body of PATCH /hospitals/:id/drug-stock/:drugId (the DTO is qtyOnHand/reorderLevel). */
export function buildStockUpdatePayload(qtyOnHand: string, reorderLevel: string): { qtyOnHand: number; reorderLevel: number } {
  return { qtyOnHand: Number(qtyOnHand.trim()), reorderLevel: Number(reorderLevel.trim()) };
}
