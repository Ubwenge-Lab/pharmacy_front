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
}

export type StaffField = 'firstName' | 'lastName' | 'email' | 'specialization' | 'licenseNumber';
export type StaffErrors = Partial<Record<StaffField, string>>;

export const EMPTY_STAFF_FORM: StaffForm = {
  role: 'DOCTOR', firstName: '', lastName: '', email: '', phone: '', specialization: '', licenseNumber: '', bio: '',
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
