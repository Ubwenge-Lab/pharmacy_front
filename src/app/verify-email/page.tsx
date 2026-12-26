// src/app/verify-email/page.tsx
'use client';

import { Suspense, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Trans, useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { CheckIcon } from '@heroicons/react/24/outline';
import { authApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { forgetNext, recallNext, withNext } from '@/lib/safeNext';
import AuthShell from '@/components/auth/AuthShell';

/**
 * Verify email.
 *
 * The backend issues a FIVE-digit code (authApi.verifyEmail), so the card has
 * five boxes — the comp showed six, which would have made the button dead.
 */
function VerifyEmailForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get('email') || '';
  const urlNext = searchParams.get('next');

  const [code, setCode] = useState(['', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, value: string) => {
    if (value.length > 1 || !/^\d*$/.test(value)) return;
    const next = [...code];
    next[index] = value;
    setCode(next);
    if (value && index < 4) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !code[index] && index > 0) inputRefs.current[index - 1]?.focus();
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').slice(0, 5);
    if (!/^\d+$/.test(pasted)) return;
    setCode(pasted.split('').concat(Array(5 - pasted.length).fill('')));
    inputRefs.current[Math.min(pasted.length, 4)]?.focus();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const codeString = code.join('');
    if (codeString.length !== 5) {
      toast.error(t('verify.invalidCode', 'Enter the 5-digit code.'));
      return;
    }
    setLoading(true);
    try {
      const response = await authApi.verifyEmail({ email, code: codeString });
      toast.success(response.message || t('verify.success', 'Email verified.'));
      const back = withNext('/login', recallNext(urlNext));
      forgetNext();
      setTimeout(() => router.push(back), 1200);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      toast.error(t('verify.noEmail', 'No email on this link — start again from sign up.'));
      return;
    }
    setResending(true);
    try {
      await authApi.resendVerificationCode({ email });
      toast.success(t('verify.codeSent', 'A new code is on its way.'));
      setCode(['', '', '', '', '']);
      inputRefs.current[0]?.focus();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthShell
      kicker={t('vfyC.kicker', 'One more step')}
      topLabel={t('vfyC.top', 'Verify email')}
      headline={
        <>
          {t('vfyC.head1', 'Prove the inbox')}
          <br />
          {t('vfyC.head2', 'is yours.')}
        </>
      }
      lede={t('vfyC.lede', 'A five-digit code was sent to your work address. It expires shortly and can only be used once.')}
      footLeft={t('vfyC.footL', 'Codes are single use')}
      footRight={t('vfyC.footR', 'Identity check')}
    >
      <div style={{ width: 44, height: 44, borderRadius: '50%', background: 'var(--color-wash, #EAF2EE)', display: 'grid', placeItems: 'center', marginBottom: 12 }}>
        <CheckIcon className="h-5 w-5" style={{ color: 'var(--color-action, #1F5D4C)' }} aria-hidden />
      </div>

      <h1>{t('vfyC.h1', 'Check your inbox.')}</h1>
      <p className="auth-sub">
        {email ? (
          <>
            <Trans i18nKey="vfyC.sent" values={{ email }} defaults="We sent a code to <b>{{email}}</b>. Enter it below to activate the account." components={{ b: <b /> }} />
          </>
        ) : (
          t('vfyC.enter', 'Enter the five-digit code from the verification email.')
        )}
      </p>

      <form onSubmit={handleSubmit}>
        <div className="auth-field">
          <div className="auth-lab">
            <label>{t('verify.enterCode', 'Verification code')}</label>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            {code.map((digit, index) => (
              <input
                key={index}
                ref={(element) => {
                  inputRefs.current[index] = element;
                }}
                type="text"
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                maxLength={1}
                value={digit}
                onChange={(event) => handleChange(index, event.target.value)}
                onKeyDown={(event) => handleKeyDown(index, event)}
                onPaste={handlePaste}
                disabled={loading}
                aria-label={t('vfyC.digit', 'Digit {{n}}', { n: index + 1 })}
                className="auth-input"
                style={{ flex: 1, minWidth: 0, height: 52, textAlign: 'center', fontSize: 20, fontWeight: 600, padding: 0 }}
              />
            ))}
          </div>
        </div>

        <button type="submit" disabled={loading || code.join('').length !== 5} className="auth-btn">
          {loading ? t('vfyC.verifying', 'Verifying…') : t('verify.verifyButton', 'Verify and continue')}
        </button>
      </form>

      <div className="auth-card-foot">
        {t('verify.didntReceive', "Didn't get it?")}{' '}
        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'var(--color-action, #1F5D4C)', fontWeight: 600, cursor: resending ? 'default' : 'pointer', opacity: resending ? 0.6 : 1 }}
        >
          {resending ? t('verify.resending', 'Sending…') : t('verify.resendCode', 'Resend code')}
        </button>
      </div>

      <p className="auth-below">
        <Link href={withNext('/login', recallNext(urlNext))}>← {t('verify.backToLogin', 'Back to sign in')}</Link>
      </p>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="auth-shell"><div className="auth-side" /></div>}>
      <VerifyEmailForm />
    </Suspense>
  );
}
