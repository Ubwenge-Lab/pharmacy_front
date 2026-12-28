'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { LockClosedIcon } from '@heroicons/react/24/outline';
import PasswordField from '@/components/auth/PasswordField';
import { SUPPORT_EMAIL } from '@/lib/constants';
import { getErrorMessage } from '@/lib/errorHandler';
import { safeNextPath, withNext } from '@/lib/safeNext';
import { takeLoginNotice, type LoginNotice } from '@/lib/auth';
import { useTranslation } from 'react-i18next';

/**
 * Sign in — one form, one primary action.
 *
 * Notes on what is real:
 * - Your account's role decides where you land; there is no portal to pick.
 * - Google and Hospital SSO are rendered disabled. There is no OAuth provider
 *   or SSO endpoint behind them yet, and a button that looks live but does
 *   nothing is worse than one that says so.
 * - A failed sign-in shows its message in place. The page never reloads.
 */

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginForm() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const next = safeNextPath(useSearchParams()?.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [notice, setNotice] = useState<LoginNotice | null>(null);
  useEffect(() => { setNotice(takeLoginNotice()); }, []);

  const errRef = useRef<HTMLParagraphElement | null>(null);
  // After a failed submit, move focus to the message so screen-reader and keyboard users hear it.
  useEffect(() => {
    if (error) errRef.current?.focus();
  }, [error]);

  const emailError = emailTouched && email.trim() && !EMAIL_SHAPE.test(email.trim()) ? t('loginC.validEmail', 'Enter a valid email address.') : null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!EMAIL_SHAPE.test(email.trim())) {
      setEmailTouched(true);
      setError(t('loginC.enterEmail', 'Enter the email your facility registered for you.'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await login(email.trim(), password, next);
    } catch (failure) {
      setError(getErrorMessage(failure) || t('loginC.mismatch', 'That email and password did not match.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1>{t('loginC.welcome', 'Welcome back')}</h1>
      <p className="auth-sub">{t('loginC.sub', 'Sign in to continue to your workspace.')}</p>

      {notice === 'password-changed' && (
        <p role="status" className="auth-note" style={{ marginTop: 0, marginBottom: 14 }}>
          {t('authC.passwordChangedSignInAgain', 'Password changed. Please sign in again.')}
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {error && (
          <p ref={errRef} tabIndex={-1} role="alert" className="auth-err">
            {error}
          </p>
        )}

        <div className="auth-field">
          <div className="auth-lab">
            <label htmlFor="email">{t('signC.email', 'Email')}</label>
          </div>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setEmailTouched(true)}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? 'email-err' : undefined}
            className="auth-input"
            placeholder="you@example.com"
            autoFocus
            required
          />
          {emailError && (
            <p id="email-err" className="auth-fieldmsg">
              {emailError}
            </p>
          )}
        </div>

        <PasswordField
          label={t('signC.password', 'Password')}
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          required
          action={<Link href={`/forgot-password?email=${encodeURIComponent(email)}`}>{t('loginC.forgot', 'Forgot password?')}</Link>}
        />

        <button type="submit" disabled={loading || !email.trim() || password.length === 0} className="auth-btn">
          {loading ? t('loginC.signingIn', 'Signing in…') : t('auth.signIn', 'Sign in')}
        </button>
      </form>

      <div className="auth-or">
        <i />
        <span>{t('loginC.orContinue', 'Or continue with')}</span>
        <i />
      </div>

      <div className="auth-alts">
        <button type="button" className="auth-alt" disabled title={t('loginC.noGoogle', 'No Google provider is configured yet')}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
            <path fill="currentColor" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z" />
            <path fill="currentColor" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2a7 7 0 0 1-6.6-4.8H1.4v3.1A12 12 0 0 0 12 24z" />
            <path fill="currentColor" d="M5.4 14.5a7.2 7.2 0 0 1 0-4.6V6.8H1.4a12 12 0 0 0 0 10.8l4-3.1z" />
            <path fill="currentColor" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.8l4 3.1A7 7 0 0 1 12 4.8z" />
          </svg>
          Google
        </button>
        <button type="button" className="auth-alt" disabled title={t('loginC.noSso', 'No SSO endpoint is configured yet')}>
          <LockClosedIcon className="h-4 w-4" aria-hidden />
          {t('loginC.hospitalSso', 'Hospital SSO')}
        </button>
      </div>
      <p className="auth-alt-note">{t('loginC.altNote', 'Google and SSO are not enabled yet. Use your email and password.')}</p>

      <div className="auth-card-foot">
        {t('loginC.newTo', 'New to E-Vuze?')} <Link href={withNext('/signup', next)}>{t('signC.kickerPatient', 'Create an account')}</Link>
      </div>

      <p className="auth-below">
        {t('loginC.trouble', 'Trouble signing in?')} <a href={`mailto:${SUPPORT_EMAIL}`}>{t('loginC.contactAdmin', 'Contact your administrator')}</a>
      </p>
    </>
  );
}
