'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { SUPPORT_EMAIL } from '@/lib/constants';

/**
 * Sign-in form, built for the card in AuthShell.
 *
 * The tab strip above it is the card's own navigation (Sign in / Create
 * account) — there is no marketing column and no second headline, so the eye
 * goes straight to the two fields.
 */
export default function LoginForm() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
    } catch {
      // AuthContext surfaces the error as a toast and keeps us on this page.
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <h1>Welcome back.</h1>
      <p className="auth-sub">Use the email your pharmacy or hospital registered for you.</p>

      <form onSubmit={handleSubmit}>
        <div className="auth-field">
          <div className="auth-lab">
            <label htmlFor="email">{t('auth.email', 'Email address')}</label>
          </div>
          <input
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            className="auth-input"
            placeholder="you@example.com"
          />
        </div>

        <div className="auth-field">
          <div className="auth-lab">
            <label htmlFor="password">{t('auth.password', 'Password')}</label>
            <Link href="/forgot-password">Forgot password?</Link>
          </div>
          <div className="auth-input-wrap">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              className="auth-input has-icon"
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((current) => !current)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="auth-eye"
            >
              {showPassword ? <EyeSlashIcon className="h-4 w-4" aria-hidden /> : <EyeIcon className="h-4 w-4" aria-hidden />}
            </button>
          </div>
        </div>

        <button type="submit" disabled={loading} className="auth-btn">
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>

      <div className="auth-card-foot">
        New to E-Vuze? <Link href="/signup">Create an account</Link>
      </div>

      <p className="auth-below">
        Trouble signing in?{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`}>Contact your administrator</a>
      </p>
    </>
  );
}
