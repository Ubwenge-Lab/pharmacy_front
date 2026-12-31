import type { GuideId } from '@/lib/tutorial/tracks';

/** The fields of the signed-in user that decide where "home" is and which guide fits. */
export interface HomeUser {
  role?: string;
  hospitalId?: string | null;
  pharmacyStatus?: string | null;
  hospitalStatus?: string | null;
}

const isHospitalNurse = (u: HomeUser) => u.role === 'NURSE' && Boolean(u.hospitalId);

/** Landing page of each role after sign-in (mirrors the routing in AuthContext.login). */
export function roleHome(u: HomeUser | null | undefined): string | null {
  if (!u?.role) return null;
  switch (u.role) {
    case 'PATIENT':
      return '/patient/dashboard';
    case 'PHARMACY':
      if (u.pharmacyStatus === 'PENDING') return '/pending-approval';
      if (u.pharmacyStatus === 'REJECTED') return '/pharmacy-rejected';
      return '/pharmacy/dashboard';
    case 'BRANCH_MANAGER':
      return '/branch/dashboard';
    case 'PHARMACIST':
    case 'CASHIER':
      return '/staff/dashboard';
    case 'NURSE':
      return isHospitalNurse(u) ? '/hospital/nurse/dashboard' : '/staff/dashboard';
    case 'DOCTOR':
      return '/hospital/doctor/dashboard';
    case 'HOSPITAL_ADMIN':
      return u.hospitalStatus === 'PENDING' ? '/pending-approval' : '/hospital/admin/dashboard';
    case 'RECEPTIONIST':
      return '/hospital/receptionist/dashboard';
    case 'SUPER_ADMIN':
      return '/super-admin/dashboard';
    case 'SYSTEM_ADMIN':
      return '/system-admin/dashboard';
    default:
      return null;
  }
}

/** Which guide to open first: the one written for the person's own work. */
export function roleTrack(u: HomeUser | null | undefined): GuideId {
  switch (u?.role) {
    case 'SUPER_ADMIN':
    case 'SYSTEM_ADMIN':
      return 'admin';
    case 'PHARMACY':
    case 'BRANCH_MANAGER':
    case 'PHARMACIST':
    case 'CASHIER':
      return 'pharmacy';
    case 'NURSE':
      return u && isHospitalNurse(u) ? 'hospital' : 'pharmacy';
    case 'DOCTOR':
    case 'HOSPITAL_ADMIN':
    case 'RECEPTIONIST':
      return 'hospital';
    default:
      return 'patient';
  }
}
