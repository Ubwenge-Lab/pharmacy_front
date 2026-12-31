import React from 'react';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';

jest.mock('react-i18next', () => {
  const { en } = jest.requireActual('@/lib/i18n/en');
  const look = (k: string): string | undefined => k.split('.').reduce((o: any, p) => (o == null ? o : o[p]), en as any);
  return {
    useTranslation: () => ({
      t: (k: string, v?: string | Record<string, string>) =>
        String(look(k) ?? (typeof v === 'string' ? v : k)).replace(/\{\{(\w+)\}\}/g, (_: string, n: string) => (typeof v === 'object' ? v[n] : '') ?? ''),
    }),
  };
});
jest.mock('@/lib/api', () => {
  const apiObj = { get: jest.fn(), post: jest.fn() };
  return { __esModule: true, default: apiObj, api: apiObj };
});
jest.mock('@/lib/hospital', () => ({ useHospitalId: jest.fn().mockReturnValue('h1') }));

import api from '@/lib/api';
import AdminStaffPage from '@/app/hospital/admin/staff/page';
import { mapOnboardError, validateStaff, assignableDepartments, EMPTY_STAFF_FORM } from '@/lib/hospitalStaffOnboard';

const mockGet = api.get as jest.Mock;
const mockPost = api.post as jest.Mock;
const axiosErr = (status: number, message: unknown) => Object.assign(new Error('x'), { isAxiosError: true, response: { status, data: { message } } });

const open = async () => {
  render(<AdminStaffPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Add staff' }));
  return screen.findByRole('dialog');
};
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const fillCommon = () => {
  type('First name', ' Amina ');
  type('Last name', 'Mutoni');
  type('Email', 'amina@example.org');
};

beforeEach(() => {
  jest.clearAllMocks();
  mockGet.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith('/departments') ? DEPTS : [] }));
});

const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const DEPTS = [
  { id: 'cardiology', name: 'Cardiology', doctorCount: 1, nurseCount: 0, status: 'ACTIVE', head: null },
  { id: U2, name: 'Pediatrics', doctorCount: 0, nurseCount: 0, status: 'INACTIVE', head: null },
  { id: U1, name: 'Maternity', doctorCount: 0, nurseCount: 1, status: 'INACTIVE', head: null },
];

describe('Add staff', () => {
  test('doctor needs specialty and licence before anything is sent', async () => {
    await open();
    fillCommon();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Enter the specialty.')).toBeInTheDocument();
    expect(screen.getByText('Enter the licence number.')).toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  test('a nurse sends only the fields the API accepts, then shows the sent state when emailSent is true', async () => {
    mockPost.mockResolvedValue({ data: { message: 'Staff member onboarded successfully.', userId: 'u1', emailSent: true } });
    await open();
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'NURSE' } });
    expect(screen.queryByLabelText('Licence number')).toBeNull();
    fillCommon();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Account created for Amina Mutoni')).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledWith('/auth/onboard/hospital-staff', {
      email: 'amina@example.org', firstName: 'Amina', lastName: 'Mutoni', role: 'NURSE',
    });
    expect(screen.getByText(/were sent to amina@example.org by email/)).toBeInTheDocument();
    expect(screen.queryByText(/password:/i)).toBeNull();
    await waitFor(() => expect(mockGet.mock.calls.filter((c) => c[0] === '/hospitals/h1/staff')).toHaveLength(2)); // list refreshed
  });

  test('doctor body carries specialization, licence and optional phone', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await open();
    fillCommon();
    type('Phone', '+250780000001');
    type('Specialty', 'Cardiology');
    type('Licence number', 'RW-1');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByText(/Account created for/);
    expect(mockPost.mock.calls[0][1]).toEqual({
      email: 'amina@example.org', firstName: 'Amina', lastName: 'Mutoni', role: 'DOCTOR', phone: '+250780000001', specialization: 'Cardiology', licenseNumber: 'RW-1',
    });
  });

  test('409 on email is shown on the email field', async () => {
    mockPost.mockRejectedValue(axiosErr(409, 'Email already in use'));
    await open();
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'RECEPTIONIST' } });
    fillCommon();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText(/An account with this email already exists/)).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  });

  test('403 explains who can add staff', async () => {
    mockPost.mockRejectedValue(axiosErr(403, 'Only hospital admins can onboard staff'));
    const dlg = await open();
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'NURSE' } });
    fillCommon();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await within(dlg).findByRole('alert')).toHaveTextContent('Only the hospital administrator account can add staff');
  });
});

describe('department and email state', () => {
  test('the select lists only UUID departments, sorted, with No department first and default', async () => {
    await open();
    const select = (await screen.findByLabelText(/Department/)) as HTMLSelectElement;
    expect(Array.from(select.options).map((o) => o.text)).toEqual(['No department', 'Maternity', 'Pediatrics']);
    expect(select.value).toBe('');
  });

  test('a chosen department is sent as departmentId; none is omitted', async () => {
    mockPost.mockResolvedValue({ data: { userId: 'u1', emailSent: true } });
    await open();
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'NURSE' } });
    fillCommon();
    fireEvent.change(await screen.findByLabelText(/Department/), { target: { value: U1 } });
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    await screen.findByText(/Account created for/);
    expect(mockPost.mock.calls[0][1]).toMatchObject({ role: 'NURSE', departmentId: U1 });
  });

  test('the select is hidden when no department has a UUID id', async () => {
    mockGet.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith('/departments') ? [DEPTS[0]] : [] }));
    await open();
    await waitFor(() => expect(mockGet).toHaveBeenCalledWith('/hospitals/h1/departments'));
    expect(screen.queryByLabelText(/Department/)).toBeNull();
  });

  test('a failing department list does not block the form', async () => {
    mockGet.mockImplementation((url: string) => (url.endsWith('/departments') ? Promise.reject(new Error('x')) : Promise.resolve({ data: [] })));
    await open();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Department/)).toBeNull();
  });

  test('emailSent false says the email was not delivered and shows no password', async () => {
    mockPost.mockResolvedValue({ data: { userId: 'u1', emailSent: false } });
    await open();
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'NURSE' } });
    fillCommon();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Account created, but the email could not be delivered.')).toBeInTheDocument();
    expect(screen.queryByText(/were sent to/)).toBeNull();
    expect(screen.queryByText(/password:/i)).toBeNull();
  });

  test('a missing emailSent is treated as not sent', async () => {
    mockPost.mockResolvedValue({ data: {} });
    await open();
    fireEvent.change(screen.getByLabelText('Role'), { target: { value: 'NURSE' } });
    fillCommon();
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText(/could not be delivered/)).toBeInTheDocument();
  });

  test('assignableDepartments drops slug ids and bad rows', () => {
    expect(assignableDepartments(DEPTS).map((d) => d.id)).toEqual([U1, U2]);
    expect(assignableDepartments(null)).toEqual([]);
    expect(assignableDepartments([{ id: U1 }, null, { id: U2, name: ' ' }])).toEqual([]);
  });
});

describe('helpers', () => {
  test('validation mirrors the DTO', () => {
    expect(Object.keys(validateStaff({ ...EMPTY_STAFF_FORM, role: 'NURSE' })).sort()).toEqual(['email', 'firstName', 'lastName']);
    expect(validateStaff({ ...EMPTY_STAFF_FORM, role: 'NURSE', firstName: 'a', lastName: 'b', email: 'bad' }).email).toBe('addStaff.errEmail');
  });
  test('error mapping', () => {
    expect(mapOnboardError(axiosErr(409, 'License number already registered'))).toMatchObject({ field: 'licenseNumber' });
    expect(mapOnboardError(axiosErr(409, 'Email already in use'))).toMatchObject({ field: 'email' });
    expect(mapOnboardError(axiosErr(422, ['bad a', 'bad b']))).toEqual({ kind: 'form', key: 'addStaff.err422', detail: 'bad a bad b' });
    expect(mapOnboardError(axiosErr(400, 'specialization and licenseNumber are required'))).toMatchObject({ key: 'addStaff.err422' });
    expect(mapOnboardError(new Error('Network Error'))).toEqual({ kind: 'form', key: 'addStaff.errGeneric' });
  });
});
