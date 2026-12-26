/**
 * Kigali time: the one place that turns a time into text for people.
 *
 * Decision: appointment, visit and consultation times are shown in Kigali time (Africa/Kigali, UTC+2, no daylight saving)
 * whatever the browser's zone is. Display only: nothing here changes a stored or sent value.
 * Back-end contract: docs/TIMEZONE.md (back-end). Appointment answers carry `date` (in the default WALL_AS_UTC mode the
 * Kigali wall clock written as if it were UTC) plus, from the current API, `startsAt` (the real instant, ISO Z).
 *
 * Rule for code that compares times (join window, "is it past", "can cancel"): compare real instants
 * (`appointmentInstant`), never wall clock strings or the UTC digits of `date`.
 */

export const KIGALI_TZ = 'Africa/Kigali';
export const KIGALI_OFFSET_MS = 2 * 3_600_000;

export type TimeLang = 'en' | 'fr' | 'rw';
export type TimeInput = string | number | Date | null | undefined;

export const KIGALI_LABEL: Record<TimeLang, string> = { en: 'Kigali time', fr: 'heure de Kigali', rw: 'isaha ya Kigali' };

export function timeLang(raw?: string | null): TimeLang {
  const l = (raw || 'en').split('-')[0];
  return l === 'fr' || l === 'rw' ? l : 'en';
}

const LOCALE: Record<TimeLang, string> = { en: 'en-GB', fr: 'fr-FR', rw: 'rw-RW' };

/** A real instant from an ISO string, epoch ms or Date; null when it is missing or not a date. */
export function toInstant(v: TimeInput): Date | null {
  if (v === null || v === undefined || v === '') return null;
  const d = v instanceof Date ? new Date(v.getTime()) : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

export interface AppointmentTimeFields {
  /** As stored. In WALL_AS_UTC mode (the default) its UTC digits are the Kigali wall clock; in TRUE_UTC it is the real instant. */
  date?: string | null;
  /** The real start instant (ISO Z), when the API sends it. */
  startsAt?: string | null;
  /** Kigali calendar day `YYYY-MM-DD` and clock `HH:mm`, when the API sends them. */
  localDate?: string | null;
  localTime?: string | null;
  /** Receptionist list rows call the stored date `scheduledAt` (and, today, carry no startsAt). */
  scheduledAt?: string | null;
}

/**
 * The real instant an appointment starts. Prefers the API's `startsAt`, then `localDate` + `localTime` (Kigali wall
 * clock). Without either (older API builds, receptionist list today) the stored date is assumed to be WALL_AS_UTC: the
 * Kigali wall clock labelled UTC, 2 h ahead of the real instant. After a flip to TRUE_UTC those rows are only right once
 * the API adds startsAt to them.
 */
export function appointmentInstant(a: AppointmentTimeFields | null | undefined): Date | null {
  if (!a) return null;
  const real = toInstant(a.startsAt);
  if (real) return real;
  if (a.localDate && a.localTime) {
    const wall = kigaliWallToInstant(a.localDate, a.localTime.slice(0, 5));
    if (wall) return wall;
  }
  const stored = toInstant(a.date ?? a.scheduledAt);
  return stored ? new Date(stored.getTime() - KIGALI_OFFSET_MS) : null;
}

// Some browsers ship no Kinyarwanda date data and silently answer in English ("Thu", "Dec"). Use our own names then.
const RW_OK = typeof Intl !== 'undefined' && Intl.DateTimeFormat.supportedLocalesOf(['rw']).length > 0;
const RW_WEEKDAY_LONG = ['Ku cyumweru', 'Kuwa mbere', 'Kuwa kabiri', 'Kuwa gatatu', 'Kuwa kane', 'Kuwa gatanu', 'Kuwa gatandatu'];
const RW_WEEKDAY_SHORT = ['Cyu', 'Mbe', 'Kab', 'Gtu', 'Kan', 'Gnu', 'Gnd'];
const RW_MONTH_SHORT = ['Mut', 'Gas', 'Wer', 'Mat', 'Gic', 'Kam', 'Nya', 'Kan', 'Nze', 'Ukw', 'Ugu', 'Uku'];
const EN_WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const ownRw = (l: TimeLang) => l === 'rw' && !RW_OK;
function rwCalendar(d: Date) {
  const f = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric', timeZone: KIGALI_TZ });
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(d)) o[p.type] = p.value;
  return { wd: EN_WEEKDAY.indexOf(o.weekday), day: o.day, month: Number(o.month) - 1, year: o.year };
}

type Parts = Record<string, string>;
function parts(d: Date, opts: Intl.DateTimeFormatOptions, lang: TimeLang): Parts {
  const out: Parts = {};
  for (const p of new Intl.DateTimeFormat(LOCALE[lang], { ...opts, timeZone: KIGALI_TZ }).formatToParts(d)) out[p.type] = p.value;
  return out;
}

const withLabel = (text: string, lang: TimeLang, label?: boolean) => (label ? `${text} (${KIGALI_LABEL[lang]})` : text);

/** "14:30", 24 hour clock. */
export function formatKigaliTime(v: TimeInput, lang: string = 'en', o: { label?: boolean } = {}): string {
  const d = toInstant(v);
  if (!d) return '';
  const l = timeLang(lang);
  const p = parts(d, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, l);
  return withLabel(`${p.hour}:${p.minute}`, l, o.label);
}

/** "Mon 28 Dec 2026" (weekday and year optional). */
export function formatKigaliDate(
  v: TimeInput,
  lang: string = 'en',
  o: { weekday?: 'short' | 'long'; year?: boolean; label?: boolean } = {},
): string {
  const d = toInstant(v);
  if (!d) return '';
  const l = timeLang(lang);
  if (ownRw(l)) {
    const c = rwCalendar(d);
    const text = `${o.weekday ? `${(o.weekday === 'long' ? RW_WEEKDAY_LONG : RW_WEEKDAY_SHORT)[c.wd]} ` : ''}${c.day} ${RW_MONTH_SHORT[c.month]}${o.year === false ? '' : ` ${c.year}`}`;
    return withLabel(text, l, o.label);
  }
  const text = new Intl.DateTimeFormat(LOCALE[l], {
    ...(o.weekday ? { weekday: o.weekday } : {}),
    day: 'numeric',
    month: 'short',
    ...(o.year === false ? {} : { year: 'numeric' }),
    timeZone: KIGALI_TZ,
  }).format(d);
  return withLabel(text, l, o.label);
}

/** "Dec 2026" (month and year) in Kigali time. */
export function formatKigaliMonthYear(v: TimeInput, lang: string = 'en'): string {
  const d = toInstant(v);
  if (!d) return '';
  const l = timeLang(lang);
  if (ownRw(l)) {
    const c = rwCalendar(d);
    return `${RW_MONTH_SHORT[c.month]} ${c.year}`;
  }
  return new Intl.DateTimeFormat(LOCALE[l], { month: 'short', year: 'numeric', timeZone: KIGALI_TZ }).format(d);
}

/** Just the weekday ("Mon" / "Monday") or the month ("Dec") in Kigali time. */
export function formatKigaliPart(v: TimeInput, lang: string, part: 'weekday-short' | 'weekday-long' | 'month-short'): string {
  const d = toInstant(v);
  if (!d) return '';
  const l = timeLang(lang);
  if (ownRw(l)) {
    const c = rwCalendar(d);
    return part === 'month-short' ? RW_MONTH_SHORT[c.month] : (part === 'weekday-long' ? RW_WEEKDAY_LONG : RW_WEEKDAY_SHORT)[c.wd];
  }
  const opt: Intl.DateTimeFormatOptions = part === 'month-short' ? { month: 'short' } : { weekday: part === 'weekday-long' ? 'long' : 'short' };
  return new Intl.DateTimeFormat(LOCALE[l], { ...opt, timeZone: KIGALI_TZ }).format(d).replace(/\.$/, '');
}

/** "Mon 28 Dec, 14:30" with the optional "(Kigali time)" label. */
export function formatKigaliDateTime(
  v: TimeInput,
  lang: string = 'en',
  o: { weekday?: boolean; year?: boolean; label?: boolean } = {},
): string {
  const d = toInstant(v);
  if (!d) return '';
  const l = timeLang(lang);
  const date = formatKigaliDate(d, l, { weekday: o.weekday === false ? undefined : 'short', year: o.year ?? false });
  return withLabel(`${date}, ${formatKigaliTime(d, l)}`, l, o.label);
}

/** The Kigali calendar day of an instant, `YYYY-MM-DD`. */
export function kigaliDayKey(v: TimeInput = new Date()): string {
  const d = toInstant(v);
  if (!d) return '';
  const p = parts(d, { year: 'numeric', month: '2-digit', day: '2-digit' }, 'en');
  return `${p.year}-${p.month}-${p.day}`;
}

/** The real instant of a Kigali wall clock day and `HH:mm` (booking slots are Kigali wall clock). */
export function kigaliWallToInstant(day: string, hhmm: string): Date | null {
  const d = new Date(`${day}T${hhmm}:00+02:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

const OFFSET_RE = /^[+-]\d{2}:\d{2}$/;

/**
 * The `date` to send when booking a slot ("HH:mm" on a Kigali day). With the slots reply's `utcOffset` (default
 * +02:00 from a current server) it is the Kigali wall clock with that offset: 2026-05-20T09:00:00+02:00. Only when
 * the slots reply carries no `utcOffset` (older server) the legacy form with a trailing Z is sent.
 */
export function bookingDate(day: string, slot: string, utcOffset?: string | null): string {
  const hhmm = slot.slice(0, 5);
  return utcOffset && OFFSET_RE.test(utcOffset) ? `${day}T${hhmm}:00${utcOffset}` : `${day}T${hhmm}:00.000Z`;
}

/** The `utcOffset` of a GET /doctors/:id/slots reply, or undefined for an older server. */
export function slotsUtcOffset(reply: unknown): string | undefined {
  const v = (reply as { utcOffset?: unknown } | null | undefined)?.utcOffset;
  return typeof v === 'string' && OFFSET_RE.test(v) ? v : undefined;
}
