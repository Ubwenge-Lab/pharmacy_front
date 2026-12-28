import React from 'react';
import { render, waitFor, act } from '@testing-library/react';

const mockPush = jest.fn();
const mockPost = jest.fn();
const mockPath = '/hospital/nurse/dashboard';
jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => mockPath,
  useSearchParams: () => new URLSearchParams(''),
}));
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});
jest.mock('@/lib/api', () => ({
  __esModule: true,
  default: { post: (...a: unknown[]) => mockPost(...a), get: jest.fn() },
  api: {},
  authApi: { refreshTokens: jest.fn() },
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: jest.requireActual('../helpers/i18nMock').translate, i18n: { language: 'en' } }),
}));

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { hospitalChangePasswordPath } from '@/lib/auth';

const JWT = ['e30', Buffer.from(JSON.stringify({ exp: 4102444800, role: 'X' })).toString('base64url'), 'sig'].join('.');
const grabbed: { login?: () => Promise<void> } = {};
function Grab() {
  const { login } = useAuth();
  React.useEffect(() => { grabbed.login = () => login('a@b.rw', 'Temp#1234'); });
  return null;
}

async function loginAs(user: Record<string, unknown>) {
  mockPost.mockResolvedValue({ data: { accessToken: JWT, refreshToken: 'r', user } });
  render(<AuthProvider><Grab /></AuthProvider>);
  await act(async () => { await grabbed.login!(); });
}

const hosp = { hospitalId: 'h1', hospitalName: 'Sample', status: 'ACTIVE' };
const roles: [string, Record<string, unknown>, string, string][] = [
  ['hospital nurse', { id: '1', role: 'NURSE', ...hosp }, '/hospital/nurse/change-password', '/hospital/nurse/dashboard'],
  ['receptionist', { id: '2', role: 'RECEPTIONIST', ...hosp }, '/hospital/receptionist/change-password', '/hospital/receptionist/dashboard'],
  ['doctor', { id: '3', role: 'DOCTOR', ...hosp }, '/hospital/doctor/change-password', '/hospital/doctor/dashboard'],
  ['hospital admin', { id: '4', role: 'HOSPITAL_ADMIN', hospitalStatus: 'APPROVED', ...hosp }, '/hospital/admin/change-password', '/hospital/admin/dashboard'],
  ['branch manager', { id: '5', role: 'BRANCH_MANAGER', branchId: 'b1' }, '/branch/change-password', '/branch/dashboard'],
  ['pharmacist', { id: '6', role: 'PHARMACIST', branchId: 'b1' }, '/staff/change-password', '/staff/dashboard'],
];

describe.each(roles)('login redirect: %s', (_n, base, change, home) => {
  beforeEach(() => { jest.clearAllMocks(); document.cookie.split(';').forEach((c) => { document.cookie = `${c.split('=')[0]}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`; }); });

  test('flag inside user goes to the change-password page', async () => {
    await loginAs({ ...base, requiresPasswordChange: true });
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(change));
  });

  test('flag absent or false goes to the dashboard', async () => {
    await loginAs({ ...base, requiresPasswordChange: false });
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(home));
    expect(mockPush).not.toHaveBeenCalledWith(change);
  });

  test('a top-level flag outside user is not used', async () => {
    mockPost.mockResolvedValue({ data: { accessToken: JWT, refreshToken: 'r', requiresPasswordChange: true, user: base } });
    render(<AuthProvider><Grab /></AuthProvider>);
    await act(async () => { await grabbed.login!(); });
    expect(mockPush).not.toHaveBeenCalledWith(change);
  });
});

describe('hospitalChangePasswordPath', () => {
  test('one page per hospital role, none for pharmacy-side accounts', () => {
    expect(hospitalChangePasswordPath({ role: 'NURSE', hospitalId: 'h' })).toBe('/hospital/nurse/change-password');
    expect(hospitalChangePasswordPath({ role: 'NURSE' })).toBeNull();
    expect(hospitalChangePasswordPath({ role: 'PHARMACIST' })).toBeNull();
    expect(hospitalChangePasswordPath(null)).toBeNull();
  });
});

