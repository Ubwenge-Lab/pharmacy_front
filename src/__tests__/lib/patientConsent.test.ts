jest.mock('@/lib/api', () => ({ __esModule: true, default: { post: jest.fn() } }));

import api from '@/lib/api';
import {
  cleanCode, formatClock, parseConsentCodeEvent, parseConsentError, requestConsent, secondsUntil, verifyConsent,
} from '@/lib/patientConsent';

const post = api.post as jest.Mock;
beforeEach(() => jest.clearAllMocks());

const httpError = (status: number, data: object, headers: Record<string, string> = {}) => ({ response: { status, data, headers } });

describe('parseConsentError', () => {
  it.each([
    'CONSENT_CODE_INVALID', 'CONSENT_LOCKED', 'CONSENT_EXPIRED', 'CONSENT_ALREADY_USED', 'CONSENT_NOT_FOUND',
    'CONSENT_PATIENT_NOT_FOUND', 'CONSENT_NOT_NEEDED', 'CONSENT_RESEND_COOLDOWN', 'CONSENT_SEND_LIMIT',
    'CONSENT_RATE_LIMITED', 'CONSENT_REQUIRED',
  ])('reads the stable code %s and ignores the message', (code) => {
    expect(parseConsentError(httpError(400, { code, message: 'whatever words' })).code).toBe(code);
  });

  it('reads attemptsRemaining and retryAfterSeconds (body first, then Retry-After header)', () => {
    expect(parseConsentError(httpError(400, { code: 'CONSENT_CODE_INVALID', attemptsRemaining: 3 })).attemptsRemaining).toBe(3);
    expect(parseConsentError(httpError(429, { code: 'CONSENT_RESEND_COOLDOWN', retryAfterSeconds: 42 })).retryAfterSeconds).toBe(42);
    expect(parseConsentError(httpError(429, { code: 'CONSENT_RESEND_COOLDOWN' }, { 'retry-after': '17' })).retryAfterSeconds).toBe(17);
  });

  it('treats network errors, validation errors and unknown codes as UNKNOWN', () => {
    expect(parseConsentError(new Error('Network Error')).code).toBe('UNKNOWN');
    expect(parseConsentError(httpError(400, { message: ['code must be 6 digits'] })).code).toBe('UNKNOWN');
    expect(parseConsentError(httpError(500, { code: 'SOMETHING_ELSE' })).code).toBe('UNKNOWN');
  });
});

describe('API calls', () => {
  it('requests a challenge with no body and maps the response', async () => {
    post.mockResolvedValue({ data: { challengeId: 'c1', expiresAt: 'e', resendAvailableAt: 'r', maxAttempts: 5, message: 'x' } });
    await expect(requestConsent('h1', 'p1')).resolves.toEqual({ challengeId: 'c1', expiresAt: 'e', resendAvailableAt: 'r', maxAttempts: 5 });
    expect(post).toHaveBeenCalledWith('/hospitals/h1/patients/p1/consent/request');
  });

  it('verifies with challengeId and code only', async () => {
    post.mockResolvedValue({ data: { consentToken: 'tok', patientId: 'p1', grantExpiresAt: 'g' } });
    await expect(verifyConsent('h1', 'c1', '123456')).resolves.toEqual({ consentToken: 'tok', patientId: 'p1', grantExpiresAt: 'g' });
    expect(post).toHaveBeenCalledWith('/hospitals/h1/patients/consent/verify', { challengeId: 'c1', code: '123456' });
  });
});

describe('small helpers', () => {
  it('formats a clock', () => {
    expect(formatClock(9)).toBe('0:09');
    expect(formatClock(605)).toBe('10:05');
    expect(formatClock(-4)).toBe('0:00');
  });
  it('counts seconds up to a date, never below zero', () => {
    const now = Date.parse('2030-01-01T00:00:00Z');
    expect(secondsUntil('2030-01-01T00:01:00Z', now)).toBe(60);
    expect(secondsUntil('2029-12-31T00:00:00Z', now)).toBe(0);
    expect(secondsUntil('nope', now)).toBe(0);
  });
  it('cleans pasted codes', () => {
    expect(cleanCode('123 456')).toBe('123456');
    expect(cleanCode('12-34-56-78')).toBe('123456');
    expect(cleanCode('ab1c2')).toBe('12');
  });
  it('accepts only a well-formed patientConsentCode event', () => {
    const ok = { challengeId: 'c', code: '123456', hospitalName: ' CHUK ', expiresAt: '2030-01-01T00:00:00Z' };
    expect(parseConsentCodeEvent(ok)).toEqual({ ...ok, hospitalName: 'CHUK' });
    expect(parseConsentCodeEvent({ ...ok, code: '12345' })).toBeNull();
    expect(parseConsentCodeEvent({ ...ok, code: 123456 })).toBeNull();
    expect(parseConsentCodeEvent({ ...ok, expiresAt: 'x' })).toBeNull();
    expect(parseConsentCodeEvent(null)).toBeNull();
  });
});
