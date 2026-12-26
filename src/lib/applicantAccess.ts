// Applicants (pharmacy / hospital owners, branch managers) whose account is still being
// reviewed must reach ONE operational-free page: the document checklist. Everything else
// stays gated. This is a UX rule only; the API decides what an applicant may actually do.

export const PHARMACY_VERIFICATION_PATH = '/pharmacy/verification';
export const HOSPITAL_VERIFICATION_PATH = '/hospital/admin/verification';
export const BRANCH_VERIFICATION_PATH = '/branch/verification';

export const APPLICANT_VERIFICATION_PATHS = [
  PHARMACY_VERIFICATION_PATH,
  HOSPITAL_VERIFICATION_PATH,
  BRANCH_VERIFICATION_PATH,
];

interface ApplicantLike {
  role?: string;
  pharmacyStatus?: string;
  hospitalStatus?: string;
  branchStatus?: string;
}

const norm = (p: string) => (p.length > 1 ? p.replace(/\/+$/, '') : p);

export function isApplicantVerificationPath(pathname: string): boolean {
  return APPLICANT_VERIFICATION_PATHS.includes(norm(pathname));
}

/** Where this applicant uploads documents, or null when they are not an applicant. */
export function applicantVerificationHref(user: ApplicantLike | null | undefined): string | null {
  if (!user) return null;
  if (user.role === 'PHARMACY' && (user.pharmacyStatus === 'PENDING' || user.pharmacyStatus === 'REJECTED')) {
    return PHARMACY_VERIFICATION_PATH;
  }
  if (user.role === 'HOSPITAL_ADMIN' && user.hospitalStatus === 'PENDING') {
    return HOSPITAL_VERIFICATION_PATH;
  }
  if (user.role === 'BRANCH_MANAGER' && (user.branchStatus === 'INVITED' || user.branchStatus === 'PENDING')) {
    return BRANCH_VERIFICATION_PATH;
  }
  return null;
}

/** True when this user is an applicant AND the path is their own verification page. */
export function mayViewVerificationWhileUnderReview(user: ApplicantLike | null | undefined, pathname: string): boolean {
  const href = applicantVerificationHref(user);
  return href !== null && norm(pathname) === href;
}

/** Where an applicant's "status" page lives (the back link from the verification page). */
export function applicantStatusHref(user: ApplicantLike | null | undefined): string {
  if (user?.role === 'PHARMACY' && user.pharmacyStatus === 'REJECTED') return '/pharmacy-rejected';
  if (user?.role === 'BRANCH_MANAGER') return '/branch/pending-approval';
  return '/pending-approval';
}
