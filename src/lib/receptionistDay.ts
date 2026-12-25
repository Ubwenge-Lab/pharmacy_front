/**
 * Day helpers for the receptionist appointment list.
 *
 * The appointments endpoint takes the Kigali calendar day (`date=YYYY-MM-DD`; back-end docs/TIMEZONE.md), so "today"
 * is the Kigali day whatever the browser's zone, and days are stepped as plain calendar dates.
 */

import { kigaliDayKey } from '@/lib/time';

/** `YYYY-MM-DD` of the Kigali calendar day of `d` (today by default). */
export function kigaliDayValue(d: Date = new Date()): string {
  return kigaliDayKey(d);
}
/** @deprecated the day is the Kigali day now; kept so older imports keep working. */
export const utcDayValue = kigaliDayValue;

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
