// src/app/reset-password/page.tsx
'use client';

import { Suspense, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation, Trans } from 'react-i18next';
import toast from 'react-hot-toast';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { authApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import AuthShell from '@/components/auth/AuthShell';

/**
 * Reset password — the 6-digit code from the email, then the new password.
 *
 * Two fixes from the old screen: the submit button was pale green with white
 * text (effectively invisible) and the requirement checklist used empty span
 * glyphs, so nothing distinguished met from unmet except colour.
 */
function ResetPasswordForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get('email') || '';

  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleCodeChange = (index: number, value: string) => {
    if (value.length > 1 || !/^\d*$/.test(value)) return;
    const next = [...code];
    next[index] = value;
    setCode(next);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !code[index] && index > 0) inputRefs.current[index - 1]?.focus();
  };

  const handlePaste = (event: React.ClipboardEvent) => {
    event.preventDefault();
    const pasted = event.clipboardData.getData('text').slice(0, 6);
    if (!/^\d+$/.test(pasted)) return;
    setCode(pasted.split('').concat(Array(6 - pasted.length).fill('')));
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const checks = [
    { key: 'length', ok: newPassword.length >= 8, label: t('resetPassword.minLength', '8+ characters') },
    { key: 'upper', ok: /[A-Z]/.test(newPassword), label: t('resetPassword.uppercase', 'One uppercase') },
    { key: 'lower', ok: /[a-z]/.test(newPassword), label: t('resetPassword.lowercase', 'One lowercase') },
    { key: 'numSym', ok: /[\d\W]/.test(newPassword), label: t('resetPassword.numberOrSymbol', 'A number or symbol') },
  ];

  const ready = code.join('').length === 6 && checks.every((check) => check.ok) && newPassword === confirmPassword;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const codeString = code.join('');
    if (codeString.length !== 6) {
      toast.error(t('resetPassword.invalidCode', 'Enter the 6-digit code.'));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(t('resetPassword.passwordMismatch', 'Passwords do not match.'));
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ email, resetCode: codeString, newPassword, confirmPassword });
      toast.success(t('resetPassword.success', 'Password updated.'));
      setTimeout(() => router.push('/login'), 1200);
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      kicker={t('fpC.kicker', 'Account recovery')}
      topLabel={t('fpC.kicker', 'Account recovery')}
      headline={
        <>
          {t('rpC.h1', 'Choose something')}
          <br />
          {t('rpC.h2', "you'll remember.")}
        </>
      }
      lede={t('rpC.lede', "You'll be signed out everywhere else once this is saved. That is the point.")}
      footLeft={t('rpC.footL', 'Link valid for 30 minutes')}
      footRight={t('rpC.footR', 'Single use')}
    >
      <h1>{t('rpC.title', 'Set a new password.')}</h1>
      <p className="auth-sub">
        {email ? (
          <>
            <Trans i18nKey="rpC.forEmail" defaults="For <b>{{email}}</b>. Enter the code from the email and choose a new password." values={{ email }} components={{ b: <b /> }} />
          </>
        ) : (
          t('rpC.noEmail', 'Enter the code from your email and choose a new password.')
        )}
      </p>

      <form onSubmit={handleSubmit}>
        <div className="auth-field">
          <div className="auth-lab">
            <label>{t('resetPassword.resetCode', 'Reset code')}</label>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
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
                onChange={(event) => handleCodeChange(index, event.target.value)}
                onKeyDown={(event) => handleKeyDown(index, event)}
                onPaste={handlePaste}
                disabled={loading}
                aria-label={t('rpC.digit', { defaultValue: 'Digit {{n}}', n: index + 1 })}
                className="auth-input"
                style={{ flex: 1, minWidth: 0, height: 48, textAlign: 'center', fontSize: 18, fontWeight: 600, padding: 0 }}
              />
            ))}
          </div>
        </div>

        <div className="auth-field">
          <div className="auth-lab">
            <label htmlFor="new-password">{t('resetPassword.newPassword', 'New password')}</label>
          </div>
          <div className="auth-input-wrap">
            <input
              id="new-password"
              type={showPwd ? 'text' : 'password'}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              className="auth-input has-icon"
              placeholder="••••••••••"
            />
            <button type="button" onClick={() => setShowPwd((current) => !current)} className="auth-eye" aria-label={showPwd ? t('authC.hidePw', 'Hide password') : t('authC.showPw', 'Show password')}>
              {showPwd ? <EyeSlashIcon className="h-4 w-4" aria-hidden /> : <EyeIcon className="h-4 w-4" aria-hidden />}
            </button>
          </div>

          <ul style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2px 8px', margin: '6px 0 0', padding: 0, listStyle: 'none' }}>
            {checks.map((check) => (
              <li key={check.key} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12.5, color: check.ok ? 'var(--color-action, #1F5D4C)' : 'var(--color-muted, #5B6670)' }}>
                <span aria-hidden style={{ width: 10, display: 'inline-block' }}>{check.ok ? '✓' : '·'}</span>
                {check.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="auth-field">
          <div className="auth-lab">
            <label htmlFor="confirm-password">{t('resetPassword.confirmPassword', 'Confirm password')}</label>
          </div>
          <div className="auth-input-wrap">
            <input
              id="confirm-password"
              type={showPwd ? 'text' : 'password'}
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="auth-input has-icon"
              placeholder="••••••••••"
            />
            <button type="button" onClick={() => setShowPwd((current) => !current)} className="auth-eye" aria-label={showPwd ? t('authC.hidePw', 'Hide password') : t('authC.showPw', 'Show password')}>
              {showPwd ? <EyeSlashIcon className="h-4 w-4" aria-hidden /> : <EyeIcon className="h-4 w-4" aria-hidden />}
            </button>
          </div>
          {confirmPassword && newPassword !== confirmPassword && (
            <p style={{ margin: '5px 0 0', fontSize: 12, color: 'var(--color-accent, #B4552D)' }}>
              {t('form.passwordsDoNotMatch', 'Passwords do not match.')}
            </p>
          )}
        </div>

        <button type="submit" disabled={loading || !ready} className="auth-btn">
          {loading ? t('rpC.saving', 'Saving…') : t('rpC.save', 'Save password')}
        </button>
      </form>

      <div className="auth-card-foot">
        <Link href="/login">← {t('forgotPassword.backToLogin', 'Back to sign in')}</Link>
      </div>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="auth-shell"><div className="auth-side" /></div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
