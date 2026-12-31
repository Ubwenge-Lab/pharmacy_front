import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { translate as mockTranslate } from '../helpers/i18nMock';
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, o?: string | Record<string, unknown>) => mockTranslate(k, o) }),
}));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), patch: jest.fn() } }));
jest.mock('@/lib/hospital', () => ({ useHospitalId: jest.fn().mockReturnValue('h1') }));
jest.mock('@/lib/notify', () => ({ notifySuccess: jest.fn(), notifyError: jest.fn() }));
jest.mock('react-hot-toast', () => {
  const fn = Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() });
  return { __esModule: true, default: fn, toast: fn };
});

import api from '@/lib/api';
import { notifyError } from '@/lib/notify';
import PatientRegistrationPage from '@/app/hospital/receptionist/patient-registration/page';

const post = api.post as jest.Mock;
const NOW = Date.parse('2030-01-01T10:00:00Z');
const iso = (s: number) => new Date(NOW + s * 1000).toISOString();
const err = (status: number, data: object) => Object.assign(new Error('x'), { response: { status, data, headers: {} } });
const flush = () => act(async () => { await Promise.resolve(); });

const MASKED = { id: 'p1', firstName: 'Aline', lastName: 'U.', phone: '***456', registered: false };
const LINKED = { id: 'p2', firstName: 'Jean', lastName: 'Mugisha', phone: '+250788000111', nationalId: '1199080012345678', registered: true };

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
  jest.clearAllMocks();
  localStorage.clear();
});
afterEach(() => jest.useRealTimers());

async function search(result: object) {
  post.mockResolvedValueOnce({ data: result });
  fireEvent.change(screen.getByLabelText('National ID or phone number'), { target: { value: '0788000111' } });
  fireEvent.click(screen.getByRole('button', { name: 'Find' }));
  await flush();
}

async function getConsent() {
  post.mockResolvedValueOnce({ data: { challengeId: 'c1', expiresAt: iso(600), resendAvailableAt: iso(60), maxAttempts: 5 } });
  fireEvent.click(screen.getByRole('button', { name: 'Request consent' }));
  fireEvent.click(screen.getByRole('button', { name: 'Send code to patient' }));
  await flush();
  post.mockResolvedValueOnce({ data: { consentToken: 'tok-abc', patientId: 'p1', grantExpiresAt: iso(3600) } });
  fireEvent.change(screen.getByLabelText('Code the patient read out'), { target: { value: '123456' } });
  await flush();
  fireEvent.click(screen.getByRole('button', { name: 'Continue to registration' }));
}

describe('registration page with consent', () => {
  it('shows an unlinked patient masked, with no national id, and asks for consent instead of registering', async () => {
    render(<PatientRegistrationPage />);
    await search(MASKED);
    expect(screen.getAllByText('Aline U.').length).toBeGreaterThan(0);
    expect(screen.getAllByText('***456').length).toBeGreaterThan(0);
    expect(screen.queryByText('National ID')).toBeNull();
    expect(screen.getByText(/Their consent is needed/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request consent' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Register at this hospital' })).toBeNull();
  });

  it('full flow: request, code, then register sends the token; the token is held in memory only', async () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    render(<PatientRegistrationPage />);
    await search(MASKED);
    await getConsent();
    expect(screen.getByText(/Consent received\. Register the patient now/)).toBeInTheDocument();
    post.mockResolvedValueOnce({ data: { mrn: 'MRN-7' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register at this hospital' }));
    await flush();
    expect(post).toHaveBeenLastCalledWith('/hospitals/h1/patients/register', { patientId: 'p1', consentToken: 'tok-abc' });
    expect(setItem).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('tok-abc');
    expect(screen.getByText(/Registered\. Record number/)).toBeInTheDocument();
    setItem.mockRestore();
  });

  it('drops the token when its grant window ends and asks for consent again', async () => {
    render(<PatientRegistrationPage />);
    await search(MASKED);
    await getConsent();
    expect(screen.getByRole('button', { name: 'Register at this hospital' })).toBeInTheDocument();
    act(() => { jest.advanceTimersByTime(3601 * 1000); });
    expect(screen.getByText(/approval has run out/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request consent' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Register at this hospital' })).toBeNull();
  });

  it('CONSENT_REQUIRED on register clears the token and asks again', async () => {
    render(<PatientRegistrationPage />);
    await search(MASKED);
    await getConsent();
    post.mockRejectedValueOnce(err(403, { code: 'CONSENT_REQUIRED' }));
    fireEvent.click(screen.getByRole('button', { name: 'Register at this hospital' }));
    await flush();
    expect(screen.getByText(/has not given consent yet, or the approval has run out/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request consent' })).toBeInTheDocument();
    expect(notifyError).not.toHaveBeenCalled();
  });

  it('other register failures keep the token so the staff can retry', async () => {
    render(<PatientRegistrationPage />);
    await search(MASKED);
    await getConsent();
    post.mockRejectedValueOnce(err(500, { message: 'boom' }));
    fireEvent.click(screen.getByRole('button', { name: 'Register at this hospital' }));
    await flush();
    expect(notifyError).toHaveBeenCalled();
    post.mockResolvedValueOnce({ data: { mrn: 'MRN-8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register at this hospital' }));
    await flush();
    expect(post).toHaveBeenLastCalledWith('/hospitals/h1/patients/register', { patientId: 'p1', consentToken: 'tok-abc' });
  });

  it('already-linked skip: CONSENT_NOT_NEEDED turns the patient into a direct registration', async () => {
    render(<PatientRegistrationPage />);
    await search(MASKED);
    post.mockRejectedValueOnce(err(409, { code: 'CONSENT_NOT_NEEDED' }));
    fireEvent.click(screen.getByRole('button', { name: 'Request consent' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send code to patient' }));
    await flush();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText(/already linked to your hospital/)).toBeInTheDocument();
    post.mockResolvedValueOnce({ data: { mrn: 'MRN-9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register at this hospital' }));
    await flush();
    expect(post).toHaveBeenLastCalledWith('/hospitals/h1/patients/register', { patientId: 'p1' });
  });

  it('a patient who is already linked registers directly with no consent step and no token', async () => {
    render(<PatientRegistrationPage />);
    await search(LINKED);
    expect(screen.queryByRole('button', { name: 'Request consent' })).toBeNull();
    post.mockResolvedValueOnce({ data: { mrn: 'MRN-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register at this hospital' }));
    await flush();
    expect(post).toHaveBeenLastCalledWith('/hospitals/h1/patients/register', { patientId: 'p2' });
  });

  it('changing the patient forgets the token', async () => {
    render(<PatientRegistrationPage />);
    await search(MASKED);
    await getConsent();
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    await search(MASKED);
    expect(screen.getByRole('button', { name: 'Request consent' })).toBeInTheDocument();
  });
});
