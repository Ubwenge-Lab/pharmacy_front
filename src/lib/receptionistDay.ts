/**
 * Day helpers for the receptionist appointment list.
 *
 * The appointments endpoint groups by UTC day (`date=YYYY-MM-DD`) because
 * appointment dates are stored as UTC instants, so a day is built and stepped
 * in UTC here too instead of using the browser's local midnight.
 */

/** `YYYY-MM-DD` of the UTC calendar day. */
export function utcDayValue(d: Date = new Date()): string {
  return d.toISOString().slice(0, 10);
}

/** The day `delta` days before/after `date` (`YYYY-MM-DD`). */
export function shiftDay(date: string, delta: number): string {
  const base = Date.parse(`${date}T00:00:00.000Z`);
  if (Number.isNaN(base)) return date;
  return new Date(base + delta * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** A short readable label for a `YYYY-MM-DD` day, e.g. `Mon 21 Dec 2026`. */
export function formatDayLabel(date: string): string {
  const d = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return date;
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
