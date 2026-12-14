'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { EyeIcon, EyeSlashIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { SUPPORT_EMAIL } from '@/lib/constants';
import { getErrorMessage } from '@/lib/errorHandler';

/**
 * Sign in — portal choice, then identifier, then password.
 *
 * Notes on what is real:
 * - The portal pills set the context line and are remembered on this device.
 *   They do not change how authentication works: the account's role decides
 *   where you land.
 * - Google and Hospital SSO are rendered disabled. There is no OAuth provider
 *   or SSO endpoint behind them yet, and a button that looks live but does
 *   nothing is worse than one that says so.
 * - The backend takes an email, not a phone, so the label says work email.
 */

type Portal = 'hospital' | 'pharmacy' | 'patient';

const PORTALS: Array<{ key: Portal; label: string; line: string }> = [
  { key: 'hospital', label: 'Hospital', line: 'your hospital workspace' },
  { key: 'pharmacy', label: 'Pharmacy', line: 'your pharmacy workspace' },
  { key: 'patient', label: 'Patient', line: 'your patient account' },
];

const PORTAL_KEY = 'evuze.portal';

export default function LoginForm() {
  const { login } = useAuth();
  const [portal, setPortal] = useState<Portal>('hospital');
  const [step, setStep] = useState<'identify' | 'password'>('identify');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(PORTAL_KEY) as Portal | null;
    if (saved && PORTALS.some((option) => option.key === saved)) setPortal(saved);
  }, []);

  const choosePortal = (next: Portal) => {
    setPortal(next);
    window.localStorage.setItem(PORTAL_KEY, next);
  };

  const active = PORTALS.find((option) => option.key === portal) ?? PORTALS[0];

  const handleIdentify = (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim()) {
      setError('Enter the email your facility registered for you.');
      return;
    }
    setError(null);
    setStep('password');
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await login(email, password);
    } catch (failure) {
      setError(getErrorMessage(failure) || 'That email and password did not match.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {step === 'identify' ? (
        <>
          <div className="auth-select">
            <p className="auth-select-label">Select portal</p>
            <div className="auth-pills" role="tablist" aria-label="Portal">
              {PORTALS.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  role="tab"
                  aria-selected={portal === option.key}
                  onClick={() => choosePortal(option.key)}
                  className={`auth-pill${portal === option.key ? ' is-on' : ''}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <h1>Sign in to E-Vuze</h1>
          <p className="auth-sub">
            Sign in to {active.line}.
          </p>

          <button type="button" className="auth-alt" disabled title="No Google provider is configured yet">
            <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden>
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9z" />
              <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2a7 7 0 0 1-6.6-4.8H1.4v3.1A12 12 0 0 0 12 24z" />
              <path fill="#FBBC05" d="M5.4 14.5a7.2 7.2 0 0 1 0-4.6V6.8H1.4a12 12 0 0 0 0 10.8l4-3.1z" />
              <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.8l4 3.1A7 7 0 0 1 12 4.8z" />
            </svg>
            Continue with Google
          </button>
          <button type="button" className="auth-alt" disabled title="No SSO endpoint is configured yet">
            <LockClosedIcon className="h-3.5 w-3.5" aria-hidden />
            Sign in with Hospital SSO
          </button>
          <p className="auth-alt-note">SSO isn't enabled here yet — use your work email.</p>

          <div className="auth-or">
            <i />
            <span>Or</span>
            <i />
          </div>

          <form onSubmit={handleIdentify}>
            <div className="auth-field">
              <div className="auth-lab">
                <label htmlFor="email">Work email</label>
              </div>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="auth-input"
                placeholder="you@example.com"
                required
              />
            </div>

            {error && (
              <p role="alert" style={{ margin: '0 0 10px', fontSize: 10, color: 'var(--color-accent, #B4552D)' }}>
                {error}
              </p>
            )}

            <button type="submit" className="auth-btn">
              Continue
            </button>
          </form>

          <div className="auth-card-foot">
            New to E-Vuze? <Link href="/signup">Create an account</Link>
          </div>
        </>
      ) : (
        <>
          <h1>Welcome back.</h1>
          <p className="auth-sub">
            Signing in as <b>{email}</b> to {active.line}.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <div className="auth-lab">
                <label htmlFor="password">Password</label>
                <Link href={`/forgot-password?email=${encodeURIComponent(email)}`}>Forgot password?</Link>
              </div>
              <div className="auth-input-wrap">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="auth-input has-icon"
                  placeholder="••••••••"
                  autoFocus
                  required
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

            {error && (
              <p role="alert" style={{ margin: '0 0 10px', fontSize: 10, color: 'var(--color-accent, #B4552D)' }}>
                {error}
              </p>
            )}

            <button type="submit" disabled={loading || password.length === 0} className="auth-btn">
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>

          <div className="auth-card-foot">
            <button
              type="button"
              onClick={() => {
                setStep('identify');
                setPassword('');
                setError(null);
              }}
              style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'var(--color-action, #1F5D4C)', fontWeight: 600, cursor: 'pointer' }}
            >
              Use a different email
            </button>
          </div>

          <p className="auth-below">
            Trouble signing in? <a href={`mailto:${SUPPORT_EMAIL}`}>Contact your administrator</a>
          </p>
        </>
      )}
    </>
  );
}
