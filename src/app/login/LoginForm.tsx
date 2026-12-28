'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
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
 * - There are no Google or SSO buttons: no provider or SSO endpoint exists yet,
 *   and a button that does nothing is worse than none. Add them back with the feature.
 * - A failed sign-in shows one message, in place, and moves focus to it. The page never reloads.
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
  const emailRef = useRef<HTMLInputElement | null>(null);
  // Focus the email field on a computer only: on a phone the keyboard would cover the form before it is seen.
  useEffect(() => {
    if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) emailRef.current?.focus();
  }, []);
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
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setEmailTouched(true)}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? 'email-err' : undefined}
            className="auth-input"
            placeholder="you@example.com"
            ref={emailRef}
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

      <div className="auth-card-foot">
        {t('loginC.newTo', 'New to E-Vuze?')} <Link href={withNext('/signup', next)}>{t('signC.kickerPatient', 'Create an account')}</Link>
      </div>

      <p className="auth-below">
        {t('loginC.trouble', 'Trouble signing in?')} <a href={`mailto:${SUPPORT_EMAIL}`}>{t('loginC.contactAdmin', 'Contact your administrator')}</a>
      </p>
    </>
  );
}
