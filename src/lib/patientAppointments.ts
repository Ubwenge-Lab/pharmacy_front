import { appointmentInstant, bookingDate, formatKigaliDate, formatKigaliPart, formatKigaliTime, kigaliDayKey, kigaliWallToInstant, type AppointmentTimeFields } from '@/lib/time';

/**
 * Patient appointments: list rules and the booking payload for
 * GET/POST /appointments. Kept out of the page so the logic is testable.
 *
 * The chosen slot is Kigali wall clock and is sent with the offset from the slots reply:
 * 09:00 on 2026-12-21 is `2026-12-21T09:00:00+02:00`. Only without a `utcOffset` (older
 * server) the legacy `2026-12-21T09:00:00.000Z` form is sent. See docs/TIMEZONE.md (back-end).
 */

export interface AppointmentDoctor {
  id?: string;
  firstName?: string | null;
  lastName?: string | null;
  specialization?: string | null;
}

export interface AppointmentHospital {
  name?: string | null;
  address?: string | null;
}

export interface PatientAppointment {
  id: string;
  date: string;
  /** Real start instant (ISO Z) when the API sends it; `date` stays as stored. See src/lib/time.ts. */
  startsAt?: string | null;
  status: string;
  type?: string | null;
  reason?: string | null;
  doctorId?: string;
  hospitalId?: string;
  doctor?: AppointmentDoctor | null;
  hospital?: AppointmentHospital | null;
  /** Server-provided join window for ONLINE visits (optional: older API builds omit it). */
  telemedicine?: { opensAt?: string | null; closesAt?: string | null } | null;
}

export type VisitType = 'IN_PERSON' | 'ONLINE';

export interface BookingChoice {
  doctorId?: string;
  date?: string;
  slot?: string;
  reason?: string;
  type?: VisitType;
}

export const REASON_MAX = 500;

/** `YYYY-MM-DD` for a Date's own calendar fields (no UTC shift). */
export function dayValue(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The next [count] Kigali calendar days starting today (Kigali), for the day chips. */
export function nextDays(count: number, from: Date = new Date(), lang: string = 'en'): Array<{ value: string; weekday: string; day: string; month: string }> {
  const out: Array<{ value: string; weekday: string; day: string; month: string }> = [];
  const [y, m, d0] = kigaliDayKey(from).split('-').map(Number);
  for (let i = 0; i < count; i++) {
    const noon = new Date(Date.UTC(y, m - 1, d0 + i, 12)); // noon UTC is the same calendar day in Kigali
    out.push({
      value: kigaliDayKey(noon),
      weekday: formatKigaliPart(noon, lang, 'weekday-short'),
      day: String(Number(kigaliDayKey(noon).slice(8))),
      month: formatKigaliPart(noon, lang, 'month-short'),
    });
  }
  return out;
}

/** The slot as a booking `date`: Kigali wall clock with the server's offset (legacy Z form without one). */
export function slotToBookingDate(date: string, slot: string, utcOffset?: string | null): string {
  return bookingDate(date, slot, utcOffset);
}

/** Slots that have already started cannot be booked. Slots are Kigali wall clock: compare real instants. */
export function openSlots(date: string, slots: string[], now: Date = new Date()): string[] {
  return slots.filter((slot) => (kigaliWallToInstant(date, slot)?.getTime() ?? Infinity) > now.getTime());
}

const ONLINE_GRACE_MS = 90 * 60_000;

/** Upcoming (scheduled and not before now, soonest first) and earlier (newest first). */
export function splitAppointments<
  T extends { date: string; startsAt?: string | null; status: string; type?: string | null; telemedicine?: { opensAt?: string | null; closesAt?: string | null } | null },
>(
  list: T[],
  now: Date = new Date(),
): { upcoming: T[]; earlier: T[] } {
  const upcoming: T[] = [];
  const earlier: T[] = [];
  const at = (item: AppointmentTimeFields) => appointmentInstant(item)?.getTime() ?? NaN;
  for (const item of list) {
    // An online visit stays "upcoming" until its join window is over: the server's closesAt when
    // given, else the default (90 min after the start).
    const closes = item.telemedicine?.closesAt ? new Date(item.telemedicine.closesAt).getTime() : NaN;
    const graceEnd = Number.isFinite(closes) ? closes : at(item) + ONLINE_GRACE_MS;
    const stillJoinable = item.type === 'ONLINE' && now.getTime() <= graceEnd;
    if (item.status === 'SCHEDULED' && (at(item) >= now.getTime() || stillJoinable)) upcoming.push(item);
    else earlier.push(item);
  }
  upcoming.sort((a, b) => at(a) - at(b));
  earlier.sort((a, b) => at(b) - at(a));
  return { upcoming, earlier };
}

/** Only a scheduled appointment in the future can be cancelled. */
export function canCancel(item: { date: string; startsAt?: string | null; status: string }, now: Date = new Date()): boolean {
  return item.status === 'SCHEDULED' && (appointmentInstant(item)?.getTime() ?? NaN) > now.getTime();
}

export function appointmentStatusLabel(status: string): string {
  switch (status) {
    case 'SCHEDULED': return 'Scheduled';
    case 'ARRIVED': return 'Checked in';
    case 'IN_TRIAGE': return 'In triage';
    case 'READY_FOR_DOCTOR': return 'Ready for the doctor';
    case 'COMPLETED': return 'Completed';
    case 'CANCELLED': return 'Cancelled';
    case 'NO_SHOW': return 'Missed';
    default: return status || 'Unknown';
  }
}

export type AppointmentTone = 'action' | 'amber' | 'muted' | 'clay';

export function appointmentStatusTone(status: string): AppointmentTone {
  switch (status) {
    case 'SCHEDULED': return 'action';
    case 'ARRIVED':
    case 'IN_TRIAGE':
    case 'READY_FOR_DOCTOR': return 'amber';
    case 'COMPLETED': return 'muted';
    case 'CANCELLED':
    case 'NO_SHOW': return 'clay';
    default: return 'muted';
  }
}

export function doctorDisplayName(a: Pick<PatientAppointment, 'doctor'>): string {
  const name = [a.doctor?.firstName, a.doctor?.lastName].filter(Boolean).join(' ').trim();
  return name ? `Dr. ${name}` : 'Doctor';
}

/** Day, time and weekday of an appointment in Kigali time. Pass the appointment (or just its `date`). */
export function formatAppointmentWhen(
  input: string | AppointmentTimeFields,
  lang: string = 'en',
): { day: string; time: string; weekday: string } {
  const at = appointmentInstant(typeof input === 'string' ? { date: input } : input);
  if (!at) return { day: '', time: '', weekday: '' };
  return {
    day: formatKigaliDate(at, lang),
    time: formatKigaliTime(at, lang),
    weekday: formatKigaliPart(at, lang, 'weekday-long'),
  };
}

/** First problem with the booking form, or null. */
export function validatePatientBooking(input: BookingChoice): string | null {
  if (!input.doctorId) return 'Choose a doctor.';
  if (!input.date) return 'Choose a day.';
  if (!input.slot) return 'Choose one of the open times.';
  const reason = input.reason?.trim() ?? '';
  if (!reason) return 'Give a short reason for the visit.';
  if (reason.length > REASON_MAX) return `Keep the reason under ${REASON_MAX} characters.`;
  return null;
}

/** The body of POST /appointments/book: the patient is the logged-in caller. */
export function buildPatientBookingPayload(input: Omit<Required<BookingChoice>, 'type'> & { type?: VisitType; utcOffset?: string | null }): {
  doctorId: string;
  date: string;
  reason: string;
  type: VisitType;
} {
  return {
    doctorId: input.doctorId,
    date: slotToBookingDate(input.date, input.slot, input.utcOffset),
    reason: input.reason.trim(),
    type: input.type === 'ONLINE' ? 'ONLINE' : 'IN_PERSON',
  };
}

/** Rows from a list endpoint that may be a bare array or wrapped in `data`. */
export function unwrapList<T = unknown>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object' && Array.isArray((payload as { data?: unknown }).data)) {
    return (payload as { data: T[] }).data;
  }
  return [];
}

export type BookingStep = 1 | 2 | 3 | 4 | 5;

/**
 * Which of the four booking steps the person is on: 1 hospital, 2 doctor, 3 a time,
 * 4 the reason. 5 means every step is filled in and the form is ready to send.
 */
export function bookingStep(v: { hospitalId: string; doctorId: string; slot: string; reason: string }): BookingStep {
  if (!v.hospitalId) return 1;
  if (!v.doctorId) return 2;
  if (!v.slot) return 3;
  if (!v.reason.trim()) return 4;
  return 5;
}

/** Long human date for the booked confirmation, e.g. "Thu 14 Jan, 09:30". The day and slot are Kigali wall clock. */
export function bookedWhen(date: string, slot: string, lang: string = 'en'): string {
  const at = kigaliWallToInstant(date, slot);
  if (!at) return `${date} ${slot}`;
  return `${formatKigaliDate(at, lang, { weekday: 'short', year: false })}, ${slot}`;
}
