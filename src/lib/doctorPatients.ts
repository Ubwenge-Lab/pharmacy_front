/**
 * Id mapping for the doctor's patient list and record.
 *
 * Appointments carry the PATIENT id (`appointment.patientId`). The hospital
 * roster (`GET /hospitals/:id/patients`) spreads the patient row, so its `id`
 * is also the patient id and its `mrn` is the hospital registration MRN. The
 * registration row's own id is never exposed and must not be put in a URL.
 * Everything here keys on the patient id.
 */

export interface RosterRow {
  id?: string;
  patientId?: string;
  mrn?: string | null;
  hospitalMrn?: string | null;
}

/** Route to a patient's record. Always the patient id. */
export function patientRecordHref(patientId: string): string {
  return `/hospital/doctor/patient/${encodeURIComponent(patientId)}`;
}

/** patientId -> MRN, from the hospital roster. */
export function buildMrnIndex(rows: RosterRow[]): Map<string, string> {
  const index = new Map<string, string>();
  for (const row of rows) {
    const key = row.patientId ?? row.id;
    const mrn = row.hospitalMrn ?? row.mrn;
    if (key && mrn) index.set(key, mrn);
  }
  return index;
}

/** What to print as the patient reference: the MRN when known, else a short id. */
export function patientRef(patientId: string, mrn?: string | null): string {
  return mrn || `#${patientId.slice(-6).toUpperCase()}`;
}
