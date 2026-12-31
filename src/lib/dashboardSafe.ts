/**
 * Null-safe readers for dashboard payloads.
 *
 * The API documents most dashboard routes without a schema, and a route can answer with an empty body,
 * an array where an object is expected, or leave an optional field out (a fresh pharmacy has no branches,
 * a staff member may have no shift yet). A dashboard must still draw: missing numbers read as 0, missing
 * lists as empty, missing names as a neutral fallback. Nothing here changes what a complete payload shows.
 */

type Rec = Record<string, unknown>;

export const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
export const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
export const num = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
export const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** "READY_FOR_PICKUP" -> "Ready for pickup"; a missing value reads "Unknown", never throws. */
export function humanize(value: unknown, fallback = 'Unknown'): string {
  const s = typeof value === 'string' ? value : '';
  if (!s) return fallback;
  return s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

/** Rows that are not objects with an id are dropped; a missing status becomes ''. */
export function cleanOrders<T extends { id: string; status: string }>(rows: unknown): T[] {
  return list(rows)
    .filter((r): r is Rec => isRec(r) && typeof r.id === 'string' && r.id !== '')
    .map((r) => ({ ...r, status: str(r.status) }) as unknown as T);
}

export interface TodayPayload {
  date: string;
  pharmacy: { id: string; name: string; branches: number };
  orders: { total: number; settled: number; waiting: number; cancelled: number; revenue: number; averageBasket: number };
  paymentMix: Array<{ method: string; count: number; amount: number }>;
  branches: Array<{ id: string; name: string; orders: number; revenue: number }>;
  stock: {
    lines: number; healthy: number; zero: number; low: number;
    zeroLines: Array<{ id: string; name: string; quantity: number; threshold: number }>;
  };
  recent: unknown[];
}

/** Owner dashboard "today" payload with every field present, whatever came back. */
export function normalizeToday(raw: unknown): TodayPayload {
  const r = isRec(raw) ? raw : {};
  const ph = isRec(r.pharmacy) ? r.pharmacy : {};
  const o = isRec(r.orders) ? r.orders : {};
  const st = isRec(r.stock) ? r.stock : {};
  return {
    date: str(r.date),
    pharmacy: { id: str(ph.id), name: str(ph.name), branches: num(ph.branches) },
    orders: {
      total: num(o.total), settled: num(o.settled), waiting: num(o.waiting), cancelled: num(o.cancelled),
      revenue: num(o.revenue), averageBasket: num(o.averageBasket),
    },
    paymentMix: list(r.paymentMix).filter(isRec).map((m) => ({ method: str(m.method, 'UNRECORDED'), count: num(m.count), amount: num(m.amount) })),
    branches: list(r.branches).filter(isRec).map((b) => ({ id: str(b.id), name: str(b.name, 'Branch'), orders: num(b.orders), revenue: num(b.revenue) })),
    stock: {
      lines: num(st.lines), healthy: num(st.healthy), zero: num(st.zero), low: num(st.low),
      zeroLines: list(st.zeroLines).filter(isRec).map((z) => ({ id: str(z.id), name: str(z.name, 'Item'), quantity: num(z.quantity), threshold: num(z.threshold) })),
    },
    recent: list(r.recent),
  };
}

export interface AttendanceLite {
  id?: string;
  status: 'PENDING' | 'APPROVED' | 'CLOCKED_OUT' | 'COMPLETED' | 'REJECTED';
  clockInTime: string;
  clockOutTime?: string;
  rejectionReason?: string;
}

/** The shift card needs an object with a status; anything else (null, '', [], {}) means "not clocked in". */
export function normalizeAttendance(raw: unknown): AttendanceLite | null {
  if (!isRec(raw) || typeof raw.status !== 'string' || raw.status === '') return null;
  return {
    id: str(raw.id) || undefined,
    status: raw.status as AttendanceLite['status'],
    clockInTime: str(raw.clockInTime),
    clockOutTime: str(raw.clockOutTime) || undefined,
    rejectionReason: str(raw.rejectionReason) || undefined,
  };
}

export interface StaffProfileLite {
  firstName: string;
  lastName: string;
  branch: { name: string; pharmacy: { name: string } };
}

/** Optional on purpose: a profile without a branch (or nothing at all) still greets the person. */
export function normalizeStaffProfile(raw: unknown): StaffProfileLite | null {
  if (!isRec(raw)) return null;
  const br = isRec(raw.branch) ? raw.branch : {};
  const ph = isRec(br.pharmacy) ? br.pharmacy : {};
  return {
    firstName: str(raw.firstName),
    lastName: str(raw.lastName),
    branch: { name: str(br.name), pharmacy: { name: str(ph.name) } },
  };
}

export function normalizeDaily(raw: unknown): { dailyTotal: Array<{ date?: string; label?: string; revenue?: number }> } {
  const r = isRec(raw) ? raw : {};
  return {
    dailyTotal: list(r.dailyTotal).filter(isRec).map((d) => ({ date: str(d.date) || undefined, label: str(d.label) || undefined, revenue: num(d.revenue) })),
  };
}
