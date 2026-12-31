import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';

import { translate as mockTranslate } from '../helpers/i18nMock';
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, o?: string | Record<string, unknown>) => mockTranslate(k, o) }),
}));
jest.mock('@/lib/api', () => ({ __esModule: true, default: { post: jest.fn() } }));

import api from '@/lib/api';
import ConsentDialog from '@/components/hospital/ConsentDialog';

const post = api.post as jest.Mock;
const NOW = Date.parse('2030-01-01T10:00:00Z');
const iso = (secondsFromNow: number) => new Date(NOW + secondsFromNow * 1000).toISOString();
const challenge = (over = {}) => ({ data: { challengeId: 'c1', expiresAt: iso(600), resendAvailableAt: iso(60), maxAttempts: 5, message: 'ok', ...over } });
const err = (status: number, data: object) => Object.assign(new Error('x'), { response: { status, data, headers: {} } });

const onClose = jest.fn();
const onGranted = jest.fn();
const onAlreadyLinked = jest.fn();

function setup() {
  return render(
    <ConsentDialog
      hospitalId="h1"
      patient={{ id: 'p1', name: 'Aline U.', phone: '***456' }}
      onClose={onClose}
      onGranted={onGranted}
      onAlreadyLinked={onAlreadyLinked}
    />,
  );
}
const flush = () => act(async () => { await Promise.resolve(); });
async function toCodeStep() {
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Send code to patient' }));
  await flush();
}
const type = (v: string) => fireEvent.change(screen.getByLabelText('Code the patient read out'), { target: { value: v } });

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
  jest.clearAllMocks();
  localStorage.clear();
});
afterEach(() => jest.useRealTimers());

describe('step 1: explain and ask for a code', () => {
  it('explains the code goes to the patient and shows the masked patient only', () => {
    setup();
    expect(screen.getByRole('dialog', { name: 'Patient consent' })).toBeInTheDocument();
    expect(screen.getByText(/Step 1 of 2/)).toBeInTheDocument();
    expect(screen.getByText(/6-digit code to the patient, in their E-Vuze app or by email/)).toBeInTheDocument();
    expect(screen.getByText('Aline U.')).toBeInTheDocument();
    expect(screen.getByText('***456')).toBeInTheDocument();
    expect(screen.queryByText(/national id/i, { selector: 'label' })).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it('requests the code, then moves to step 2 with the field focused', async () => {
    post.mockResolvedValueOnce(challenge());
    await toCodeStep();
    expect(post).toHaveBeenCalledWith('/hospitals/h1/patients/p1/consent/request');
    expect(screen.getByText(/Step 2 of 2/)).toBeInTheDocument();
    const input = screen.getByLabelText('Code the patient read out');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    expect(input).toHaveAttribute('autocomplete', 'one-time-code');
    expect(input).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent(/Code requested/);
  });

  it.each([
    ['CONSENT_RATE_LIMITED', 429, /Too many consent requests/],
    ['CONSENT_RESEND_COOLDOWN', 429, /wait a moment/],
  ])('shows a plain message for %s and stays on step 1', async (code, status, text) => {
    post.mockRejectedValueOnce(err(status as number, { code, retryAfterSeconds: 20 }));
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Send code to patient' }));
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(text as RegExp);
    expect(screen.getByRole('button', { name: 'Send code to patient' })).toBeEnabled();
  });

  it('asks the page to register directly when the patient is already linked (CONSENT_NOT_NEEDED)', async () => {
    post.mockRejectedValueOnce(err(409, { code: 'CONSENT_NOT_NEEDED' }));
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Send code to patient' }));
    await flush();
    expect(onAlreadyLinked).toHaveBeenCalledTimes(1);
  });

  it('shows the patient-not-found state with only a close action', async () => {
    post.mockRejectedValueOnce(err(404, { code: 'CONSENT_PATIENT_NOT_FOUND' }));
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Send code to patient' }));
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(/could not be found/);
    expect(screen.queryByRole('button', { name: 'Start a new request' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
  });

  it('shows a generic message on a network failure', async () => {
    post.mockRejectedValueOnce(new Error('Network Error'));
    setup();
    fireEvent.click(screen.getByRole('button', { name: 'Send code to patient' }));
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(/Something went wrong/);
  });
});

describe('step 2: code entry', () => {
  it('auto-submits at six digits, hands over the token and shows the success moment', async () => {
    post.mockResolvedValueOnce(challenge()).mockResolvedValueOnce({ data: { consentToken: 'tok-123', patientId: 'p1', grantExpiresAt: iso(86400) } });
    await toCodeStep();
    type('123456');
    await flush();
    expect(post).toHaveBeenLastCalledWith('/hospitals/h1/patients/consent/verify', { challengeId: 'c1', code: '123456' });
    expect(onGranted).toHaveBeenCalledWith({ consentToken: 'tok-123', patientId: 'p1', grantExpiresAt: iso(86400) });
    expect(screen.getByText('Consent received', { selector: 'p.font-display' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continue to registration' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Continue to registration' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('never persists the code or the token', async () => {
    const setItem = jest.spyOn(Storage.prototype, 'setItem');
    const log = jest.spyOn(console, 'log').mockImplementation(() => {});
    post.mockResolvedValueOnce(challenge()).mockResolvedValueOnce({ data: { consentToken: 'tok-secret', patientId: 'p1', grantExpiresAt: iso(86400) } });
    await toCodeStep();
    type('987654');
    await flush();
    expect(setItem).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    expect(document.cookie).not.toContain('tok-secret');
    expect(window.location.href).not.toContain('tok-secret');
    expect(document.body.textContent).not.toContain('tok-secret');
    expect(document.body.textContent).not.toContain('987654');
    setItem.mockRestore();
    log.mockRestore();
  });

  it('accepts pasted text with spaces', async () => {
    post.mockResolvedValueOnce(challenge()).mockResolvedValueOnce({ data: { consentToken: 't', patientId: 'p1', grantExpiresAt: iso(86400) } });
    await toCodeStep();
    type('123 456');
    await flush();
    expect(post).toHaveBeenLastCalledWith(expect.any(String), { challengeId: 'c1', code: '123456' });
  });

  it('does not submit fewer than six digits', async () => {
    post.mockResolvedValueOnce(challenge());
    await toCodeStep();
    type('12345');
    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Check code' })).toBeDisabled();
  });

  it('wrong code: plain error, tries left, field cleared and refocused', async () => {
    post.mockResolvedValueOnce(challenge()).mockRejectedValueOnce(err(400, { code: 'CONSENT_CODE_INVALID', attemptsRemaining: 3 }));
    await toCodeStep();
    expect(screen.getByTestId('consent-attempts')).toHaveTextContent('Tries left: 5');
    type('111111');
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(/That code is not right/);
    expect(screen.getByRole('alert')).not.toHaveTextContent('Tries left');
    expect(screen.getByTestId('consent-attempts')).toHaveTextContent('Tries left: 3');
    expect(screen.getByLabelText('Code the patient read out')).toHaveValue('');
    expect(screen.getByLabelText('Code the patient read out')).toHaveFocus();
    expect(screen.getByLabelText('Code the patient read out')).toHaveAttribute('aria-invalid', 'true');
  });

  it('goes to the lockout state on CONSENT_LOCKED and offers a new request', async () => {
    post.mockResolvedValueOnce(challenge()).mockRejectedValueOnce(err(403, { code: 'CONSENT_LOCKED' }));
    await toCodeStep();
    type('111111');
    await flush();
    expect(screen.getByText('Too many wrong codes')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Start a new request' }));
    expect(screen.getByText(/Step 1 of 2/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send code to patient' })).toBeInTheDocument();
  });

  it('locks when the last wrong code leaves 0 tries', async () => {
    post.mockResolvedValueOnce(challenge()).mockRejectedValueOnce(err(400, { code: 'CONSENT_CODE_INVALID', attemptsRemaining: 0 }));
    await toCodeStep();
    type('111111');
    await flush();
    expect(screen.getByText('Too many wrong codes')).toBeInTheDocument();
  });

  it('CONSENT_EXPIRED: asks to send a new code, which starts a fresh challenge', async () => {
    post.mockResolvedValueOnce(challenge()).mockRejectedValueOnce(err(410, { code: 'CONSENT_EXPIRED' }));
    await toCodeStep();
    type('111111');
    await flush();
    expect(screen.getByText('The code has expired')).toBeInTheDocument();
    post.mockResolvedValueOnce(challenge({ challengeId: 'c2' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    await flush();
    expect(screen.getByText(/Step 2 of 2/)).toBeInTheDocument();
    expect(screen.getByTestId('consent-attempts')).toHaveTextContent('Tries left: 5');
  });

  it('CONSENT_ALREADY_USED keeps step 2 open with a message', async () => {
    post.mockResolvedValueOnce(challenge()).mockRejectedValueOnce(err(409, { code: 'CONSENT_ALREADY_USED' }));
    await toCodeStep();
    type('111111');
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(/already used or was replaced/);
    expect(screen.getByLabelText('Code the patient read out')).toBeInTheDocument();
  });

  it('CONSENT_NOT_FOUND on verify offers a new request', async () => {
    post.mockResolvedValueOnce(challenge()).mockRejectedValueOnce(err(404, { code: 'CONSENT_NOT_FOUND' }));
    await toCodeStep();
    type('111111');
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(/could not find this request/);
    expect(screen.getByRole('button', { name: 'Start a new request' })).toBeInTheDocument();
  });

  it('a network failure on verify keeps the dialog usable', async () => {
    post.mockResolvedValueOnce(challenge()).mockRejectedValueOnce(new Error('Network Error'));
    await toCodeStep();
    type('111111');
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(/Something went wrong/);
    expect(screen.getByLabelText('Code the patient read out')).toBeInTheDocument();
  });
});

describe('countdowns and resend', () => {
  it('counts down to expiry every second and flips to the expired state at zero', async () => {
    post.mockResolvedValueOnce(challenge({ expiresAt: iso(65) }));
    await toCodeStep();
    expect(screen.getByTestId('consent-expiry')).toHaveTextContent('Code expires in 1:05');
    act(() => { jest.advanceTimersByTime(5000); });
    expect(screen.getByTestId('consent-expiry')).toHaveTextContent('Code expires in 1:00');
    act(() => { jest.advanceTimersByTime(60000); });
    expect(screen.getByText('The code has expired')).toBeInTheDocument();
  });

  it('announces the last minute once to screen readers', async () => {
    post.mockResolvedValueOnce(challenge({ expiresAt: iso(62) }));
    await toCodeStep();
    act(() => { jest.advanceTimersByTime(3000); });
    expect(screen.getByRole('status')).toHaveTextContent('Code expires in 0:59');
  });

  it('keeps resend disabled with a visible countdown until resendAvailableAt', async () => {
    post.mockResolvedValueOnce(challenge({ resendAvailableAt: iso(60) }));
    await toCodeStep();
    const btn = () => screen.getByRole('button', { name: /Send a new code/ });
    expect(btn()).toBeDisabled();
    expect(btn()).toHaveTextContent('Send a new code in 1:00');
    act(() => { jest.advanceTimersByTime(30000); });
    expect(btn()).toHaveTextContent('Send a new code in 0:30');
    act(() => { jest.advanceTimersByTime(30000); });
    expect(btn()).toBeEnabled();
    expect(btn()).toHaveTextContent('Send a new code');
  });

  it('resend asks again, announces it, clears the field and keeps tries counted across resends', async () => {
    post.mockResolvedValueOnce(challenge({ resendAvailableAt: iso(10) })).mockRejectedValueOnce(err(400, { code: 'CONSENT_CODE_INVALID', attemptsRemaining: 4 }));
    await toCodeStep();
    type('111111');
    await flush();
    expect(screen.getByTestId('consent-attempts')).toHaveTextContent('Tries left: 4');
    act(() => { jest.advanceTimersByTime(11000); });
    post.mockResolvedValueOnce(challenge({ challengeId: 'c2', resendAvailableAt: iso(80) }));
    fireEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    await flush();
    expect(post).toHaveBeenLastCalledWith('/hospitals/h1/patients/p1/consent/request');
    expect(screen.getByRole('status')).toHaveTextContent(/earlier code no longer works/);
    expect(screen.getByTestId('consent-attempts')).toHaveTextContent('Tries left: 4');
    type('222222');
    await flush();
    expect(post).toHaveBeenLastCalledWith(expect.any(String), { challengeId: 'c2', code: '222222' });
  });

  it('CONSENT_RESEND_COOLDOWN from the server re-arms the countdown from retryAfterSeconds', async () => {
    post.mockResolvedValueOnce(challenge({ resendAvailableAt: iso(5) }));
    await toCodeStep();
    act(() => { jest.advanceTimersByTime(6000); });
    post.mockRejectedValueOnce(err(429, { code: 'CONSENT_RESEND_COOLDOWN', retryAfterSeconds: 25 }));
    fireEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(/wait a moment/);
    expect(screen.getByRole('button', { name: /Send a new code in 0:2/ })).toBeDisabled();
  });

  it('CONSENT_SEND_LIMIT disables resend but the current code can still be entered', async () => {
    post.mockResolvedValueOnce(challenge({ resendAvailableAt: iso(1) }));
    await toCodeStep();
    act(() => { jest.advanceTimersByTime(2000); });
    post.mockRejectedValueOnce(err(429, { code: 'CONSENT_SEND_LIMIT' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(/already sent 3 times/);
    expect(screen.getByRole('button', { name: 'Send a new code' })).toBeDisabled();
    expect(screen.getByLabelText('Code the patient read out')).toBeInTheDocument();
  });

  it('CONSENT_RATE_LIMITED on resend shows the hourly-limit message', async () => {
    post.mockResolvedValueOnce(challenge({ resendAvailableAt: iso(1) }));
    await toCodeStep();
    act(() => { jest.advanceTimersByTime(2000); });
    post.mockRejectedValueOnce(err(429, { code: 'CONSENT_RATE_LIMITED' }));
    fireEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent(/last hour/);
  });
});

describe('closing', () => {
  it('Escape closes the dialog', () => {
    setup();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
