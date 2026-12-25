/**
 * Patient consent (one-time code) helpers. Contract: back-end docs/CONSENT.md.
 *
 * Nothing here stores anything: the code the patient reads out only ever lives
 * in a component's state until it is sent, and the consent token is held by the
 * page in memory (never localStorage, a cookie or the URL).
 */
import api from '@/lib/api';

export type ConsentErrorCode =
  | 'CONSENT_CODE_INVALID'
  | 'CONSENT_LOCKED'
  | 'CONSENT_EXPIRED'
  | 'CONSENT_ALREADY_USED'
  | 'CONSENT_NOT_FOUND'
  | 'CONSENT_PATIENT_NOT_FOUND'
  | 'CONSENT_NOT_NEEDED'
  | 'CONSENT_RESEND_COOLDOWN'
  | 'CONSENT_SEND_LIMIT'
  | 'CONSENT_RATE_LIMITED'
  | 'CONSENT_REQUIRED';

const KNOWN: ReadonlySet<string> = new Set<ConsentErrorCode>([
  'CONSENT_CODE_INVALID', 'CONSENT_LOCKED', 'CONSENT_EXPIRED', 'CONSENT_ALREADY_USED', 'CONSENT_NOT_FOUND',
  'CONSENT_PATIENT_NOT_FOUND', 'CONSENT_NOT_NEEDED', 'CONSENT_RESEND_COOLDOWN', 'CONSENT_SEND_LIMIT',
  'CONSENT_RATE_LIMITED', 'CONSENT_REQUIRED',
]);

export interface ConsentChallenge {
  challengeId: string;
  expiresAt: string;
  resendAvailableAt: string;
  maxAttempts: number;
}

export interface ConsentGrant {
  consentToken: string;
  patientId: string;
  grantExpiresAt: string;
}

export interface ConsentFailure {
  /** The stable `code` of the error body, or 'UNKNOWN' (network, 5xx, anything unrecognised). */
  code: ConsentErrorCode | 'UNKNOWN';
  status?: number;
  attemptsRemaining?: number;
  retryAfterSeconds?: number;
}

/** Branch on `code`, never on the message. */
export function parseConsentError(err: unknown): ConsentFailure {
  const res = (err as { response?: { status?: number; data?: any; headers?: Record<string, unknown> } })?.response;
  const data = res?.data;
  const code = typeof data?.code === 'string' && KNOWN.has(data.code) ? (data.code as ConsentErrorCode) : 'UNKNOWN';
  const out: ConsentFailure = { code, status: res?.status };
  if (typeof data?.attemptsRemaining === 'number') out.attemptsRemaining = Math.max(0, data.attemptsRemaining);
  const header = Number(res?.headers?.['retry-after']);
  const retry = typeof data?.retryAfterSeconds === 'number' ? data.retryAfterSeconds : header;
  if (Number.isFinite(retry) && retry > 0) out.retryAfterSeconds = Math.ceil(retry);
  return out;
}

export async function requestConsent(hospitalId: string, patientId: string): Promise<ConsentChallenge> {
  const res = await api.post(`/hospitals/${hospitalId}/patients/${patientId}/consent/request`);
  const d = res.data ?? {};
  return {
    challengeId: String(d.challengeId),
    expiresAt: String(d.expiresAt),
    resendAvailableAt: String(d.resendAvailableAt),
    maxAttempts: Number(d.maxAttempts) || 5,
  };
}

export async function verifyConsent(hospitalId: string, challengeId: string, code: string): Promise<ConsentGrant> {
  const res = await api.post(`/hospitals/${hospitalId}/patients/consent/verify`, { challengeId, code });
  const d = res.data ?? {};
  return { consentToken: String(d.consentToken), patientId: String(d.patientId), grantExpiresAt: String(d.grantExpiresAt) };
}

/** Whole seconds from `now` until `iso` (0 once passed, 0 for an unreadable date). */
export function secondsUntil(iso: string | undefined, now: number): number {
  const t = iso ? new Date(iso).getTime() : NaN;
  if (!Number.isFinite(t)) return 0;
  return Math.max(0, Math.ceil((t - now) / 1000));
}

/** 9 -> "0:09", 605 -> "10:05". */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Digits only, at most six (handles paste of "123 456" or "123-456"). */
export function cleanCode(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 6);
}

/** The payload of the patient's `patientConsentCode` socket event, or null when malformed. */
export interface ConsentCodeEvent {
  challengeId: string;
  code: string;
  hospitalName: string;
  expiresAt: string;
}
export function parseConsentCodeEvent(raw: unknown): ConsentCodeEvent | null {
  const d = raw as Partial<Record<keyof ConsentCodeEvent, unknown>> | null;
  if (!d || typeof d !== 'object') return null;
  if (typeof d.challengeId !== 'string' || typeof d.code !== 'string' || !/^\d{6}$/.test(d.code)) return null;
  if (typeof d.expiresAt !== 'string' || !Number.isFinite(new Date(d.expiresAt).getTime())) return null;
  return {
    challengeId: d.challengeId,
    code: d.code,
    hospitalName: typeof d.hospitalName === 'string' && d.hospitalName.trim() ? d.hospitalName.trim() : '',
    expiresAt: d.expiresAt,
  };
}
