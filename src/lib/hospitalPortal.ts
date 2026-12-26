/**
 * Pure helpers for the hospital portals (receptionist, nurse, hospital admin).
 * They align page payloads with the API DTOs so the contract lives in one
 * tested place instead of inside each page.
 */
import { bookingDate, kigaliWallToInstant } from '@/lib/time';

export interface HospitalProfileForm {
  hospitalName: string;
  address: string;
  phone: string;
  email?: string;
}

/**
 * PATCH /hospitals/:id accepts { name, address, phone } only. Hospital has no
 * email column (it is the linked user's email), so sending it is a 400.
 */
export function buildHospitalProfilePayload(form: HospitalProfileForm) {
  return {
    name: form.hospitalName.trim(),
    address: form.address.trim(),
    phone: form.phone.trim(),
  };
}

/** POST /hospitals/:id/patients/search reads one `identifier` (national ID or phone). */
export function normalizeIdentifier(raw: string): string {
  return raw.trim().replace(/[\s-]+/g, '');
}

export interface FoundPatient {
  id: string;
  name: string;
  phone: string;
  nationalId: string;
  dateOfBirth: string;
  gender: string;
  /**
   * false = the API returned only a masked match (first name + last initial, ***123 phone):
   * the patient exists but is not linked to this hospital, so consent is needed to register them.
   */
  registered: boolean;
}

export function mapFoundPatient(raw: any): FoundPatient | null {
  if (!raw || typeof raw !== 'object' || !raw.id) return null;
  return {
    id: String(raw.id),
    name: `${raw.firstName ?? ''} ${raw.lastName ?? ''}`.trim() || String(raw.name ?? ''),
    phone: String(raw.phone ?? ''),
    nationalId: String(raw.nationalId ?? ''),
    dateOfBirth: raw.dateOfBirth ? String(raw.dateOfBirth).slice(0, 10) : '',
    gender: String(raw.gender ?? ''),
    registered: raw.registered !== false,
  };
}

export interface WalkInInput {
  patientId: string;
  department?: string;
  visitReason?: string;
  insuranceProvider?: string;
  doctorId?: string;
}

/** CreateWalkInDto: { patientId, department?, visitReason?, insuranceProvider?, doctorId? } */
export function buildWalkInPayload(input: WalkInInput) {
  const out: Record<string, string> = { patientId: input.patientId };
  (['department', 'visitReason', 'insuranceProvider', 'doctorId'] as const).forEach((key) => {
    const value = input[key]?.trim();
    if (value) out[key] = value;
  });
  return out;
}

/**
 * The receptionist queue returns display rows ({ id: 'Q-001', ... }) plus the
 * real appointmentId and appointmentStatus. Triage works on the appointment,
 * so only ARRIVED / IN_TRIAGE rows are kept and keyed by appointmentId.
 */
export interface TriageQueueRow {
  appointmentId: string;
  ticket: string;
  name: string;
  doctor: string;
  department: string;
  waitTime: string;
  status: string;
}

export function triageRowsFromQueue(items: unknown): TriageQueueRow[] {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && ['ARRIVED', 'IN_TRIAGE'].includes(String(item.appointmentStatus)) && item.appointmentId)
    .map((item) => ({
      appointmentId: String(item.appointmentId),
      ticket: String(item.id ?? ''),
      name: String(item.name ?? ''),
      doctor: String(item.doctor ?? ''),
      department: String(item.department ?? ''),
      waitTime: String(item.waitTime ?? ''),
      status: String(item.appointmentStatus),
    }));
}

/** A slot from GET /doctors/:id/slots is 'HH:mm' Kigali wall clock on the given day; booking sends it with the slots reply's offset. */
export function slotToIso(date: string, slot: string, utcOffset?: string | null): string {
  return bookingDate(date, slot, utcOffset);
}

/** Drops slots that are already in the past (booking must be in the future). */
export function futureSlots(date: string, slots: string[], now: Date = new Date()): string[] {
  return slots.filter((slot) => (kigaliWallToInstant(date, slot)?.getTime() ?? Infinity) > now.getTime());
}

export interface BookingInput {
  patientId: string;
  doctorId: string;
  date: string;
  slot: string;
  reason: string;
  /** `utcOffset` of the slots reply; omitted by an older server. */
  utcOffset?: string | null;
}

export function validateBooking(input: Partial<BookingInput>): string | null {
  if (!input.patientId) return 'Find and select a patient first.';
  if (!input.doctorId) return 'Choose a doctor.';
  if (!input.date) return 'Choose a date.';
  if (!input.slot) return 'Choose one of the available slots.';
  if (!input.reason?.trim()) return 'Give a short reason for the visit.';
  return null;
}

export function buildBookingPayload(input: BookingInput) {
  return {
    patientId: input.patientId,
    doctorId: input.doctorId,
    date: slotToIso(input.date, input.slot, input.utcOffset),
    reason: input.reason.trim(),
    type: 'IN_PERSON' as const,
  };
}

export function validateFee(service: string, price: string): string | null {
  if (!service.trim()) return 'Name the service.';
  if (service.trim().length > 200) return 'Service name must be 200 characters or fewer.';
  const n = Number(price);
  if (price.trim() === '' || !Number.isFinite(n)) return 'Enter a price in RWF.';
  if (n < 0) return 'Price cannot be negative.';
  return null;
}

export function validateAnnouncement(title: string, message: string): string | null {
  if (!title.trim()) return 'Give the announcement a title.';
  if (title.trim().length > 200) return 'Title must be 200 characters or fewer.';
  if (message.length > 5000) return 'Message must be 5000 characters or fewer.';
  return null;
}
