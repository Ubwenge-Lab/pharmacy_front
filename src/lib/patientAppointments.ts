/**
 * Patient appointments: list rules and the booking payload for
 * GET/POST /appointments. Kept out of the page so the logic is testable.
 *
 * The server reads an appointment's `date` as a UTC instant and the app sends
 * the chosen wall-clock slot labelled UTC (the same convention as the mobile
 * app and the receptionist drawer): 09:00 on 2026-12-21 is
 * `2026-12-21T09:00:00.000Z`.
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

/** The next [count] days starting today, for the day chips. */
export function nextDays(count: number, from: Date = new Date()): Array<{ value: string; weekday: string; day: string; month: string }> {
  const out: Array<{ value: string; weekday: string; day: string; month: string }> = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    out.push({
      value: dayValue(d),
      weekday: d.toLocaleDateString('en-GB', { weekday: 'short' }),
      day: String(d.getDate()),
      month: d.toLocaleDateString('en-GB', { month: 'short' }),
    });
  }
  return out;
}

/** Wall-clock slot on a calendar day, labelled UTC for the server. */
export function slotToIsoUtc(date: string, slot: string): string {
  return `${date}T${slot}:00.000Z`;
}

/** Slots that have already started today cannot be booked. */
export function openSlots(date: string, slots: string[], now: Date = new Date()): string[] {
  return slots.filter((slot) => new Date(`${date}T${slot}:00`).getTime() > now.getTime());
}

const ONLINE_GRACE_MS = 90 * 60_000;

/** Upcoming (scheduled and not before now, soonest first) and earlier (newest first). */
export function splitAppointments<
  T extends { date: string; status: string; type?: string | null; telemedicine?: { opensAt?: string | null; closesAt?: string | null } | null },
>(
  list: T[],
  now: Date = new Date(),
): { upcoming: T[]; earlier: T[] } {
  const upcoming: T[] = [];
  const earlier: T[] = [];
  const at = (item: { date: string }) => new Date(item.date).getTime();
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
export function canCancel(item: { date: string; status: string }, now: Date = new Date()): boolean {
  return item.status === 'SCHEDULED' && new Date(item.date).getTime() > now.getTime();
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

export function formatAppointmentWhen(iso: string): { day: string; time: string; weekday: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { day: '', time: '', weekday: '' };
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    day: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    weekday: d.toLocaleDateString('en-GB', { weekday: 'long' }),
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
export function buildPatientBookingPayload(input: Omit<Required<BookingChoice>, 'type'> & { type?: VisitType }): {
  doctorId: string;
  date: string;
  reason: string;
  type: VisitType;
} {
  return {
    doctorId: input.doctorId,
    date: slotToIsoUtc(input.date, input.slot),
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

/** Long human date for the booked confirmation, e.g. "Thu 14 Jan, 09:30". */
export function bookedWhen(date: string, slot: string): string {
  const d = new Date(`${date}T${slot}:00`);
  if (Number.isNaN(d.getTime())) return `${date} ${slot}`;
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}, ${slot}`;
}
