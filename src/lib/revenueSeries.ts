/**
 * Normalises the `GET /super-admin/revenue` payload into a clean daily series.
 *
 * The API returns `{ totalRevenue, transactionCount, revenueByDate }` where
 * `revenueByDate` maps `YYYY-MM-DD` to an amount. In practice the amounts can arrive
 * as numbers, numeric strings, or (when the server concatenates decimals) a run of
 * digits such as "01000.002500.00". The last form cannot be read honestly, so a day
 * with an unreadable amount is dropped rather than guessed. Everything is optional.
 */

export interface RevenuePoint {
  /** ISO day, YYYY-MM-DD */
  date: string;
  amount: number;
}

export interface RevenueSeries {
  points: RevenuePoint[];
  total: number | null;
  count: number | null;
  /** Number of days the server sent that could not be read. */
  skipped: number;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const PLAIN_AMOUNT = /^(0|[1-9]\d*)(\.\d+)?$/;

function readAmount(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
  if (typeof value === 'string') {
    const text = value.trim();
    if (!PLAIN_AMOUNT.test(text)) return null; // concatenated or malformed
    const n = Number(text);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function readCount(value: unknown): number | null {
  const n = readAmount(value);
  return n === null ? null : Math.round(n);
}

export function normaliseRevenue(payload: unknown): RevenueSeries {
  const root = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : {};
  // Some endpoints wrap their payload in { data: … }.
  const body =
    root.data && typeof root.data === 'object' && !('revenueByDate' in root)
      ? (root.data as Record<string, unknown>)
      : root;
  const byDate = body.revenueByDate;
  const points: RevenuePoint[] = [];
  let skipped = 0;
  if (byDate && typeof byDate === 'object' && !Array.isArray(byDate)) {
    for (const [date, raw] of Object.entries(byDate as Record<string, unknown>)) {
      const amount = readAmount(raw);
      if (!DAY.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || amount === null) {
        skipped += 1;
        continue;
      }
      points.push({ date, amount });
    }
  }
  points.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { points, total: readAmount(body.totalRevenue), count: readCount(body.transactionCount), skipped };
}

/** Inclusive range ending today (UTC): `days` = 7 gives today and the 6 days before. */
export function periodRange(days: number, now: Date = new Date()): { startDate: string; endDate: string } {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999));
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (days - 1)));
  return { startDate: start.toISOString(), endDate: end.toISOString() };
}

/** A tidy upper bound for the y axis: 1, 2, 2.5 or 5 times a power of ten. */
export function niceMax(max: number): number {
  if (!(max > 0)) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const step of [1, 2, 2.5, 5, 10]) if (max <= step * pow) return step * pow;
  return 10 * pow;
}
