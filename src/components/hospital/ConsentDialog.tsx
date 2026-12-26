'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog, Progress, SuccessCheck, Tag } from '@/components/ui';
import {
  cleanCode,
  formatClock,
  parseConsentError,
  requestConsent,
  secondsUntil,
  verifyConsent,
  type ConsentChallenge,
  type ConsentFailure,
  type ConsentGrant,
} from '@/lib/patientConsent';

type Phase = 'intro' | 'code' | 'success' | 'locked' | 'expired' | 'dead';
type Busy = 'send' | 'verify' | null;
interface Msg { key: string; params?: Record<string, unknown> }

export interface ConsentPatient {
  id: string;
  /** Masked by the API for patients not linked to the hospital (first name + last initial). */
  name: string;
  /** Masked by the API (***123). */
  phone?: string;
}

/**
 * "Patient consent": the two-step flow to link an existing patient who has no
 * link to this hospital. Step 1 explains and asks the API to send a one-time code
 * to the patient. Step 2 takes the code the patient reads out. The code lives only
 * in this component's state (never stored, logged or put in a URL), and the
 * consent token goes straight to `onGranted`, which keeps it in memory.
 *
 * Mount it only while it is open: closing unmounts it, which also resets it.
 */
export default function ConsentDialog({
  hospitalId,
  patient,
  onClose,
  onGranted,
  onAlreadyLinked,
}: {
  hospitalId: string;
  patient: ConsentPatient;
  onClose: () => void;
  onGranted: (grant: ConsentGrant) => void;
  onAlreadyLinked: () => void;
}) {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>('intro');
  const [busy, setBusy] = useState<Busy>(null);
  const [challenge, setChallenge] = useState<ConsentChallenge | null>(null);
  const [resendAt, setResendAt] = useState<string | undefined>();
  const [attemptsLeft, setAttemptsLeft] = useState<number | null>(null);
  const [sendLimited, setSendLimited] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<Msg | null>(null);
  const [notice, setNotice] = useState('');
  const [deadMsg, setDeadMsg] = useState<Msg>({ key: 'notFound' });
  const [now, setNow] = useState(() => Date.now());

  const inputRef = useRef<HTMLInputElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);
  const announcedMinute = useRef(false);
  const propsRef = useRef({ onClose, onGranted, onAlreadyLinked });
  useEffect(() => {
    propsRef.current = { onClose, onGranted, onAlreadyLinked };
  });
  // Dialog re-runs its focus effect when onClose changes identity, so keep it stable.
  const close = useCallback(() => propsRef.current.onClose(), []);

  const tt = (m: Msg) => t(`consent.${m.key}`, m.params as Record<string, unknown> | undefined);

  // One ticking clock while a code is live.
  useEffect(() => {
    if (phase !== 'code') return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [phase]);

  const expiresIn = phase === 'code' ? secondsUntil(challenge?.expiresAt, now) : 0;
  const resendIn = phase === 'code' ? secondsUntil(resendAt, now) : 0;

  useEffect(() => {
    if (phase === 'code' && challenge && expiresIn === 0 && !busy) setPhase('expired');
  }, [phase, challenge, expiresIn, busy]);

  // Quiet reminder for screen readers; the ticking number itself is not a live region.
  useEffect(() => {
    if (phase === 'code' && expiresIn > 0 && expiresIn <= 60 && !announcedMinute.current) {
      announcedMinute.current = true;
      setNotice(t('consent.expiresIn', { time: formatClock(expiresIn) }));
    }
  }, [phase, expiresIn, t]);

  // Focus: the code field while entering it, the main action in every other state.
  useEffect(() => {
    if (phase === 'code' && !busy) inputRef.current?.focus();
    else if (phase !== 'code') primaryRef.current?.focus();
  }, [phase, busy]);

  function fail(f: ConsentFailure) {
    switch (f.code) {
      case 'CONSENT_NOT_NEEDED':
        propsRef.current.onAlreadyLinked();
        return;
      case 'CONSENT_LOCKED':
        setPhase('locked');
        return;
      case 'CONSENT_EXPIRED':
        setPhase('expired');
        return;
      case 'CONSENT_NOT_FOUND':
        setDeadMsg({ key: 'notFound' });
        setPhase('dead');
        return;
      case 'CONSENT_PATIENT_NOT_FOUND':
        setDeadMsg({ key: 'patientNotFound' });
        setPhase('dead');
        return;
      case 'CONSENT_ALREADY_USED':
        setError({ key: 'alreadyUsed' });
        return;
      case 'CONSENT_CODE_INVALID':
        if (f.attemptsRemaining === 0) {
          setPhase('locked');
          return;
        }
        if (typeof f.attemptsRemaining === 'number') setAttemptsLeft(f.attemptsRemaining);
        setError({ key: 'invalid' });
        return;
      case 'CONSENT_RESEND_COOLDOWN':
        if (f.retryAfterSeconds) setResendAt(new Date(Date.now() + f.retryAfterSeconds * 1000).toISOString());
        setError({ key: 'cooldown' });
        return;
      case 'CONSENT_SEND_LIMIT':
        setSendLimited(true);
        setError({ key: 'sendLimit' });
        return;
      case 'CONSENT_RATE_LIMITED':
        setError({ key: 'rateLimited' });
        return;
      case 'CONSENT_REQUIRED':
        setError({ key: 'required' });
        return;
      default:
        setError({ key: 'generic' });
    }
  }

  async function send(isResend: boolean) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy('send');
    setError(null);
    try {
      const c = await requestConsent(hospitalId, patient.id);
      setChallenge(c);
      setResendAt(c.resendAvailableAt);
      if (!isResend) setAttemptsLeft(c.maxAttempts); // tries are counted across resends
      setCode('');
      setNow(Date.now());
      announcedMinute.current = false;
      setPhase('code');
      setNotice(t(isResend ? 'consent.resent' : 'consent.sentNotice'));
    } catch (err) {
      fail(parseConsentError(err));
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  async function verify(digits: string) {
    if (inFlight.current || !challenge || digits.length !== 6) return;
    inFlight.current = true;
    setBusy('verify');
    setError(null);
    try {
      const grant = await verifyConsent(hospitalId, challenge.challengeId, digits);
      setCode('');
      setPhase('success');
      setNotice(t('consent.successTitle'));
      propsRef.current.onGranted(grant);
    } catch (err) {
      setCode('');
      fail(parseConsentError(err));
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  }

  function onCodeChange(raw: string) {
    const digits = cleanCode(raw);
    setCode(digits);
    if (error) setError(null);
    if (digits.length === 6) void verify(digits);
  }

  function startNew() {
    setChallenge(null);
    setResendAt(undefined);
    setAttemptsLeft(null);
    setSendLimited(false);
    setCode('');
    setError(null);
    setNotice('');
    setPhase('intro');
  }

  const step = phase === 'intro' ? 1 : 2;
  const showSteps = phase === 'intro' || phase === 'code' || phase === 'success';

  return (
    <Dialog
      open
      onClose={close}
      title={t('consent.title')}
      description={phase !== 'success' && showSteps ? t('consent.step', { n: step }) + ' · ' + t(step === 1 ? 'consent.stepSend' : 'consent.stepEnter') : undefined}
      className="sm:max-w-[480px]"
    >
      <div className="space-y-3">
        {showSteps && <Progress value={phase === 'intro' ? 1 : 2} max={2} label={t('consent.step', { n: step })} />}

        <div className="flex items-center justify-between gap-3 rounded-control border border-rule bg-canvas px-3 py-2">
          <div className="min-w-0">
            <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('consent.patient')}</p>
            <p className="truncate text-[14px] font-semibold text-ink">{patient.name}</p>
            {patient.phone && <p className="text-[12px] tabular-nums text-muted">{patient.phone}</p>}
          </div>
          <Tag tone="brass">{t('consent.notLinked')}</Tag>
        </div>

        {/* Screen-reader announcements: sent, resent, success. Never the code. */}
        <p role="status" aria-live="polite" className="sr-only">{notice}</p>

        {phase === 'intro' && (
          <>
            <p className="text-[14px] leading-relaxed text-ink">{t('consent.introLead')}</p>
            <p className="text-[14px] leading-relaxed text-ink">{t('consent.introHow')}</p>
            <p className="text-[14px] leading-relaxed text-muted">{t('consent.introNote')}</p>
            {error && <p role="alert" className="text-[14px] font-medium text-alert">{tt(error)}</p>}
            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button variant="quiet" onClick={close}>{t('consent.cancel')}</Button>
              <Button ref={primaryRef} loading={busy === 'send'} onClick={() => void send(false)}>
                {busy === 'send' ? t('consent.sending') : t('consent.sendCode')}
              </Button>
            </div>
          </>
        )}

        {phase === 'code' && (
          <>
            <div>
              <label htmlFor="consent-code" className="text-sm font-semibold text-ink">{t('consent.codeLabel')}</label>
              <input
                id="consent-code"
                ref={inputRef}
                value={code}
                onChange={(e) => onCodeChange(e.target.value)}
                readOnly={busy === 'verify'}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={12}
                pattern="[0-9]*"
                spellCheck={false}
                aria-invalid={error?.key === 'invalid' || undefined}
                aria-describedby={`consent-code-hint${error ? ' consent-code-error' : ''}`}
                placeholder="------"
                className="mt-1 min-h-14 w-full rounded-control border border-rule-strong border-b-brass bg-tile px-3 py-2 text-center font-display text-[30px] font-semibold tabular-nums tracking-[0.45em] text-ink placeholder:text-muted/60 focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)] aria-[invalid=true]:border-alert"
              />
              <p id="consent-code-hint" className="mt-1 text-[12px] text-muted">
                {busy === 'verify' ? t('consent.checking') : t('consent.codeHint')}
              </p>
              {error && (
                <p id="consent-code-error" role="alert" className="mt-1 text-[14px] font-medium text-alert">
                  {tt(error)}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[14px] tabular-nums text-muted">
              <span data-testid="consent-expiry">{t('consent.expiresIn', { time: formatClock(expiresIn) })}</span>
              {attemptsLeft !== null && <span data-testid="consent-attempts">{t('consent.attemptsLeft', { count: attemptsLeft })}</span>}
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <Button
                variant="secondary"
                disabled={resendIn > 0 || sendLimited || busy !== null}
                loading={busy === 'send'}
                onClick={() => void send(true)}
              >
                {resendIn > 0 ? t('consent.resendIn', { time: formatClock(resendIn) }) : t('consent.resend')}
              </Button>
              <Button disabled={code.length !== 6 || busy !== null} loading={busy === 'verify'} onClick={() => void verify(code)}>
                {t('consent.verifyButton')}
              </Button>
            </div>
          </>
        )}

        {phase === 'success' && (
          <div className="flex flex-col items-center gap-2 py-2 text-center">
            <SuccessCheck size={56} />
            <p className="font-display text-[20px] text-ink">{t('consent.successTitle')}</p>
            <p className="text-[14px] leading-relaxed text-muted">{t('consent.success')}</p>
            <Button ref={primaryRef} className="mt-2 w-full sm:w-auto" onClick={close}>{t('consent.continue')}</Button>
          </div>
        )}

        {(phase === 'locked' || phase === 'expired' || phase === 'dead') && (
          <div className="space-y-3">
            <p className="font-display text-[18px] text-ink">
              {phase === 'locked' ? t('consent.lockedTitle') : phase === 'expired' ? t('consent.expiredTitle') : t('consent.title')}
            </p>
            <p role="alert" className="text-[14px] leading-relaxed text-ink">
              {phase === 'locked' ? t('consent.locked') : phase === 'expired' ? t('consent.expired') : tt(deadMsg)}
            </p>
            {error && <p role="alert" className="text-[14px] font-medium text-alert">{tt(error)}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="quiet" ref={phase === 'dead' && deadMsg.key === 'patientNotFound' ? primaryRef : undefined} onClick={close}>{t('consent.close')}</Button>
              {phase === 'expired' ? (
                <Button ref={primaryRef} loading={busy === 'send'} onClick={() => void send(false)}>{t('consent.sendNew')}</Button>
              ) : phase === 'dead' && deadMsg.key === 'patientNotFound' ? null : (
                <Button ref={primaryRef} onClick={startNew}>{t('consent.startNew')}</Button>
              )}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
