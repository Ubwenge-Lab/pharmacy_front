// frontend/src/lib/auth.ts - Auth Helpers
// UPDATED VERSION - Added BRANCH_MANAGER, PHARMACIST, CASHIER, NURSE roles

import Cookies from 'js-cookie';
import { jwtDecode } from 'jwt-decode';

import { User, DecodedToken } from '@/types';
import { clearRequestCache } from '@/lib/requestCache';
import { cookieOptions } from '@/lib/cookieOptions';

export const setAuthTokens = (accessToken: string, refreshToken: string) => {
  // New or refreshed session: shared request data must not outlive the previous one.
  clearRequestCache();
  Cookies.set('accessToken', accessToken, cookieOptions(1 / 48)); // 30 min
  Cookies.set('refreshToken', refreshToken, cookieOptions(7)); // 7 days

  const decoded = jwtDecode<DecodedToken>(accessToken);
  Cookies.set('userRole', decoded.role, cookieOptions(7));
};

export const removeAuthTokens = () => {
  clearRequestCache();
  Cookies.remove('accessToken');
  Cookies.remove('refreshToken');
  Cookies.remove('userRole');
  Cookies.remove('user');
};

export const getAccessToken = () => Cookies.get('accessToken');
export const getRefreshToken = () => Cookies.get('refreshToken');

export const isAuthenticated = () => !!getAccessToken();

export const cacheUserData = (user: User): void => {
  Cookies.set('user', JSON.stringify(user), cookieOptions(7));
};

export const getCachedUser = (): User | null => {
  const userData = Cookies.get('user');
  if (!userData) return null;
  try {
    return JSON.parse(userData);
  } catch {
    return null;
  }
};

export const clearUserCache = (): void => {
  Cookies.remove('user');
};

export const getUserFromToken = (): User | null => {
  const token = getAccessToken();
  // Do not clear the cache here — the access token can be transiently absent
  // during the async refreshTokens() window (initAuth / silent refresh). Wiping
  // the cache at that moment loses hospitalName, which is only in the cache
  // (not in the JWT). Cache clearing is the responsibility of logout() and the
  // explicit removeAuthTokens() + clearUserCache() error paths.
  if (!token) return null;

  const cachedUser = getCachedUser();
  if (cachedUser) return cachedUser;

  try {
    const decoded = jwtDecode<DecodedToken>(token);
    return {
      id: decoded.sub,
      email: decoded.email,
      role: decoded.role,
      isVerified: decoded.isVerified || true,
      pharmacyStatus: decoded.pharmacyStatus,
      // Hospital-side claims — only present on hospital logins. The decoded
      // token's `status` is overloaded by the backend (hospital approval
      // status for HOSPITAL_ADMIN vs. staff status for DOCTOR/NURSE/
      // RECEPTIONIST); hospitalName isn't in the JWT payload at all, so it
      // won't survive a decode-only fallback (only the cached-user path has it).
      hospitalId: decoded.hospitalId,
      hospitalStatus: decoded.role === 'HOSPITAL_ADMIN' ? (decoded.status as User['hospitalStatus']) : undefined,
      status: decoded.role !== 'HOSPITAL_ADMIN' ? (decoded.status as User['status']) : undefined,
    };
  } catch {
    return null;
  }
};

/**
 * Returns true only for hospital nurses.
 * Pharmacy/branch nurses also have role "NURSE" but do not have a hospitalId.
 */
export const isHospitalNurse = (
  user?: Partial<User> | null
): user is User & { role: 'NURSE'; hospitalId: string } => {
  return user?.role === 'NURSE' && Boolean(user.hospitalId);
};
// A short message for the next sign-in screen (for example after a forced first-login password change).
// Kept in sessionStorage, not the URL, so a guard that redirects to /login on its own cannot lose it.
const LOGIN_NOTICE = 'evuze.loginNotice';
export type LoginNotice = 'password-changed';

export const setLoginNotice = (notice: LoginNotice): void => {
  try { sessionStorage.setItem(LOGIN_NOTICE, notice); } catch { /* storage blocked: the sign-in screen simply shows no note */ }
};

/** Reads and clears the note, so it shows once. */
export const takeLoginNotice = (): LoginNotice | null => {
  try {
    const value = sessionStorage.getItem(LOGIN_NOTICE);
    sessionStorage.removeItem(LOGIN_NOTICE);
    return value === 'password-changed' ? value : null;
  } catch {
    return null;
  }
};

/**
 * The change-password page for a hospital account (admin, doctor, nurse, receptionist), or null for
 * any other account. A pharmacy-side NURSE has no hospitalId and is not a hospital account.
 */
export const hospitalChangePasswordPath = (user?: Partial<User> | null): string | null => {
  if (!user) return null;
  switch (user.role) {
    case 'HOSPITAL_ADMIN':
      return '/hospital/admin/change-password';
    case 'DOCTOR':
      return '/hospital/doctor/change-password';
    case 'RECEPTIONIST':
      return '/hospital/receptionist/change-password';
    case 'NURSE':
      return isHospitalNurse(user) ? '/hospital/nurse/change-password' : null;
    default:
      return null;
  }
};
