import { appointmentInstant, formatKigaliTime, kigaliDayKey } from '@/lib/time';

/**
 * The API returns { id, patientName, doctorName, specialty, scheduledAt, status, ... }.
 * Normalise to the shape the table uses, tolerating any missing field so one
 * incomplete row can never crash the page.
 */
export function normalizeAppointment(raw: any) {
  // scheduledAt is the stored date: the Kigali wall clock labelled UTC (see src/lib/time.ts).
  const when = appointmentInstant({ startsAt: raw?.startsAt, scheduledAt: raw?.scheduledAt });
  const valid = when !== null;
  return {
    ...raw,
    id: String(raw?.id ?? ''),
    name: String(raw?.patientName ?? raw?.name ?? ''),
    doctor: String(raw?.doctorName ?? raw?.doctor ?? ''),
    department: String(raw?.specialty ?? raw?.department ?? ''),
    status: String(raw?.status ?? '').replace(/_/g, ' ').toUpperCase(),
    date: valid ? kigaliDayKey(when) : String(raw?.date ?? ''),
    appointmentTime: valid ? formatKigaliTime(when) : String(raw?.appointmentTime ?? ''),
  };
}
