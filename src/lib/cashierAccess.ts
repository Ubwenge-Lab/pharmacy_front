// Who may use the /cashier counter till, and where everyone else goes.
// UX gating only: the POS endpoints enforce the roles on the API.

interface CounterUser {
  role?: string;
  hospitalId?: string | null;
  requiresPasswordChange?: boolean;
}

/** Counter staff and the branch manager, as the existing staff and branch POS pages allow. */
export function canUseCounter(user: CounterUser | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'CASHIER' || user.role === 'PHARMACIST' || user.role === 'BRANCH_MANAGER') return true;
  // A hospital nurse shares the NURSE role but has a hospitalId and no pharmacy till.
  return user.role === 'NURSE' && !user.hospitalId;
}

/** Where a signed-in user who may not use the counter belongs. */
export function homeFor(user: CounterUser): string {
  switch (user.role) {
    case 'PATIENT':
      return '/patient/dashboard';
    case 'SUPER_ADMIN':
      return '/super-admin/dashboard';
    case 'SYSTEM_ADMIN':
      return '/system-admin/dashboard';
    case 'PHARMACY':
      return '/pharmacy/dashboard';
    case 'HOSPITAL_ADMIN':
      return '/hospital/admin/dashboard';
    case 'DOCTOR':
      return '/hospital/doctor/dashboard';
    case 'RECEPTIONIST':
      return '/hospital/receptionist/dashboard';
    case 'NURSE':
      return user.hospitalId ? '/hospital/nurse/dashboard' : '/staff/dashboard';
    default:
      return '/login';
  }
}

export type CounterGate =
  | { kind: 'allow' }
  | { kind: 'redirect'; to: string };

export function counterGate(user: CounterUser | null | undefined): CounterGate {
  if (!user) return { kind: 'redirect', to: '/login?next=%2Fcashier' };
  if (!canUseCounter(user)) return { kind: 'redirect', to: homeFor(user) };
  if (user.requiresPasswordChange) {
    return { kind: 'redirect', to: user.role === 'BRANCH_MANAGER' ? '/branch/change-password' : '/staff/change-password' };
  }
  return { kind: 'allow' };
}
