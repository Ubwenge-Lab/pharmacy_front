/**
 * The API returns { id, patientName, doctorName, specialty, scheduledAt, status, ... }.
 * Normalise to the shape the table uses, tolerating any missing field so one
 * incomplete row can never crash the page.
 */
export function normalizeAppointment(raw: any) {
  const when = raw?.scheduledAt ? new Date(raw.scheduledAt) : null;
  const valid = when && !Number.isNaN(when.getTime());
  return {
    ...raw,
    id: String(raw?.id ?? ''),
    name: String(raw?.patientName ?? raw?.name ?? ''),
    doctor: String(raw?.doctorName ?? raw?.doctor ?? ''),
    department: String(raw?.specialty ?? raw?.department ?? ''),
    status: String(raw?.status ?? '').replace(/_/g, ' ').toUpperCase(),
    date: valid ? when!.toISOString().slice(0, 10) : String(raw?.date ?? ''),
    appointmentTime: valid
      ? when!.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : String(raw?.appointmentTime ?? ''),
  };
}
