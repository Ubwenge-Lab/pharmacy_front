import axios from 'axios';

/** Roles a hospital admin can create from the web. TECHNICIAN exists in the API but has no role label or portal here yet. */
export const STAFF_ROLES = ['DOCTOR', 'NURSE', 'RECEPTIONIST'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

export interface StaffForm {
  role: StaffRole;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  specialization: string;
  licenseNumber: string;
  bio: string;
  /** Optional: the id of a HospitalDepartment row of this hospital. Empty means no department. */
  departmentId: string;
}

export type StaffField = 'firstName' | 'lastName' | 'email' | 'specialization' | 'licenseNumber';
export type StaffErrors = Partial<Record<StaffField, string>>;

export const EMPTY_STAFF_FORM: StaffForm = {
  role: 'DOCTOR', firstName: '', lastName: '', email: '', phone: '', specialization: '', licenseNumber: '', bio: '', departmentId: '',
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mirrors OnboardHospitalStaffDto: names and email required, specialization and licence required for a doctor. Returns i18n keys. */
export function validateStaff(f: StaffForm): StaffErrors {
  const e: StaffErrors = {};
  if (!f.firstName.trim()) e.firstName = 'addStaff.errFirst';
  if (!f.lastName.trim()) e.lastName = 'addStaff.errLast';
  if (!EMAIL.test(f.email.trim())) e.email = 'addStaff.errEmail';
  if (f.role === 'DOCTOR') {
    if (!f.specialization.trim()) e.specialization = 'addStaff.errSpecialization';
    if (!f.licenseNumber.trim()) e.licenseNumber = 'addStaff.errLicense';
  }
  return e;
}

/** The request body: only fields the API accepts for this role (it rejects unknown properties). */
export function buildStaffBody(f: StaffForm) {
  const body: Record<string, string> = {
    email: f.email.trim(),
    firstName: f.firstName.trim(),
    lastName: f.lastName.trim(),
    role: f.role,
  };
  if (f.phone.trim()) body.phone = f.phone.trim();
  if (f.departmentId) body.departmentId = f.departmentId;
  if (f.role === 'DOCTOR') {
    body.specialization = f.specialization.trim();
    body.licenseNumber = f.licenseNumber.trim();
    if (f.bio.trim()) body.bio = f.bio.trim();
  }
  return body;
}

export type OnboardFailure =
  | { kind: 'field'; field: StaffField; key: string }
  | { kind: 'form'; key: string; detail?: string };

/** Maps an API failure to something a person can act on. 409 names its cause in the message. */
export function mapOnboardError(err: unknown): OnboardFailure {
  if (!axios.isAxiosError(err) || !err.response) return { kind: 'form', key: 'addStaff.errGeneric' };
  const { status, data } = err.response;
  const raw = data?.message;
  const message = Array.isArray(raw) ? raw.filter((x: unknown) => typeof x === 'string').join(' ') : typeof raw === 'string' ? raw : '';
  if (status === 409) {
    return /licen[cs]e/i.test(message)
      ? { kind: 'field', field: 'licenseNumber', key: 'addStaff.err409License' }
      : { kind: 'field', field: 'email', key: 'addStaff.err409Email' };
  }
  if (status === 403) return { kind: 'form', key: 'addStaff.err403' };
  if (status === 400 || status === 422) return { kind: 'form', key: 'addStaff.err422', detail: message || undefined };
  return { kind: 'form', key: 'addStaff.errGeneric' };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DepartmentOption { id: string; name: string }

/**
 * Departments a staff member can be assigned to. GET /hospitals/{id}/departments also lists names derived from
 * doctor specializations, with a slug as id; the onboarding API rejects those, so only UUID ids are offered.
 */
export function assignableDepartments(raw: unknown): DepartmentOption[] {
  const rows = Array.isArray(raw) ? raw : [];
  return rows
    .filter((d): d is { id: string; name: string } => !!d && typeof d.id === 'string' && UUID.test(d.id) && typeof d.name === 'string' && d.name.trim() !== '')
    .map((d) => ({ id: d.id, name: d.name.trim() }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export type ResendFailure = { key: string };

/** Maps a resend-credentials failure to an i18n key a person can act on. */
export function mapResendError(err: unknown): ResendFailure {
  if (!axios.isAxiosError(err) || !err.response) return { key: 'staffResend.errGeneric' };
  switch (err.response.status) {
    case 409: return { key: 'staffResend.err409' };
    case 429: return { key: 'staffResend.err429' };
    case 403: return { key: 'staffResend.err403' };
    case 404: return { key: 'staffResend.err404' };
    default: return { key: 'staffResend.errGeneric' };
  }
}
