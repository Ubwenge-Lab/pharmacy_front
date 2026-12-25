// What the sign-up endpoints tell a new applicant to do next.
//
// Contract: docs/VERIFICATION.md ("Sign-up contract") in the back-end repo. Sign-up creates the
// account with no documents; the response carries `verification: { required[], optional[],
// uploadPath, checklistPath }`. The lists come from the server and are rendered as sent. If an
// older server does not send the field, DEFAULT_SLOTS below is the contract's default list.

import type { DocType, SubjectType } from '@/lib/verification';

export interface SignupVerification {
  required: DocType[];
  optional: DocType[];
}

export const DEFAULT_SLOTS: Record<SubjectType, SignupVerification> = {
  PHARMACY: {
    required: ['RDB_FULL_REGISTRATION', 'SECTOR_LICENCE', 'OWNER_ID_OR_PASSPORT'],
    optional: ['NCSA_DATA_PROTECTION_CERT', 'RDB_CERTIFICATE'],
  },
  HOSPITAL: {
    required: ['RDB_FULL_REGISTRATION', 'SECTOR_LICENCE', 'OWNER_ID_OR_PASSPORT'],
    optional: ['NCSA_DATA_PROTECTION_CERT', 'RDB_CERTIFICATE'],
  },
  BRANCH: { required: ['SECTOR_LICENCE'], optional: [] },
};

const isSlots = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Slots from a sign-up response, or the contract default when the field is missing or malformed. */
export function slotsFromResponse(data: unknown, subject: SubjectType): SignupVerification & { fromServer: boolean } {
  const v = (data as { verification?: { required?: unknown; optional?: unknown } } | null | undefined)?.verification;
  if (v && isSlots(v.required)) {
    return {
      required: v.required as DocType[],
      optional: isSlots(v.optional) ? (v.optional as DocType[]) : [],
      fromServer: true,
    };
  }
  return { ...DEFAULT_SLOTS[subject], fromServer: false };
}

/** Where the applicant uploads: the page they can already reach while the account is PENDING. */
export const VERIFICATION_PAGE: Record<SubjectType, string> = {
  PHARMACY: '/pharmacy/verification',
  HOSPITAL: '/hospital/admin/verification',
  BRANCH: '/branch/verification',
};

export interface Completeness {
  requiredTotal: number;
  requiredAccepted: number;
  missing: string[];
  pendingReview: string[];
  rejectedOrExpired: string[];
  complete: boolean;
}

/** Tolerant reader for `documentCompleteness` on a super-admin pending row; null when absent. */
export function readCompleteness(raw: unknown): Completeness | null {
  const c = raw as Partial<Completeness> | null | undefined;
  if (!c || typeof c.requiredTotal !== 'number' || typeof c.requiredAccepted !== 'number') return null;
  const list = (x: unknown) => (Array.isArray(x) ? (x as string[]) : []);
  return {
    requiredTotal: c.requiredTotal,
    requiredAccepted: c.requiredAccepted,
    missing: list(c.missing),
    pendingReview: list(c.pendingReview),
    rejectedOrExpired: list(c.rejectedOrExpired),
    complete: Boolean(c.complete),
  };
}
