// src/app/forgot-password/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslation, Trans } from 'react-i18next';
import toast from 'react-hot-toast';
import { authApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import AuthShell from '@/components/auth/AuthShell';

/**
 * Forgot password.
 *
 * Two states on one screen: the request, then what happened. The old version
 * pushed straight to /reset-password after sending, which read as if the code
 * had already been accepted — and its submit button was pale green with white
 * text, so the action was nearly invisible. Both are fixed here.
 */
export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!email.trim()) {
      toast.error(t('form.enterEmail', 'Enter your email address.'));
      return;
    }
    setLoading(true);
    try {
      await authApi.forgotPassword({ email });
      setSent(true);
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
          {t('fpC.h1', 'A way back in,')}
          <br />
          {t('fpC.h2', 'without a phone call.')}
        </>
      }
      lede={t('fpC.lede', 'We send one link to the address on your staff record. It expires in 30 minutes and can only be used once.')}
      footLeft={t('fpC.footL', 'No password is ever sent by email')}
      footRight={t('fpC.footR', '30-minute link')}
    >
      {sent ? (
        <>
          <h1>{t('forgotPassword.checkEmail', 'Check your inbox.')}</h1>
          <p className="auth-sub">
            <Trans i18nKey="fpC.sent" defaults="If <b>{{email}}</b> is on a staff record, a reset link is on its way. It expires in 30 minutes." values={{ email }} components={{ b: <b /> }} />
          </p>

          <Link href={`/reset-password?email=${encodeURIComponent(email)}`} className="auth-btn" style={{ display: 'block', textAlign: 'center', lineHeight: '44px', textDecoration: 'none' }}>
            {t('fpC.enterCode', 'Enter a reset code')}
          </Link>

          <div className="auth-card-foot">
            {t('fpC.wrongAddress', 'Wrong address?')}{' '}
            <button type="button" onClick={() => setSent(false)} style={{ background: 'none', border: 0, padding: 0, font: 'inherit', color: 'var(--color-action, #1F5D4C)', fontWeight: 600, cursor: 'pointer' }}>
              {t('fpC.tryAnother', 'Try another')}
            </button>
          </div>

          <div className="auth-note">
            {t('fpC.notOnRecord', 'If the address is not on a staff record, nothing is sent. Ask your administrator to add you first.')}
          </div>
        </>
      ) : (
        <>
          <h1>{t('fpC.forgot', 'Forgot your password?')}</h1>
          <p className="auth-sub">{t('fpC.enterEmail', 'Enter the email on your account and we’ll send a link to reset it.')}</p>

          <form onSubmit={handleSubmit}>
            <div className="auth-field">
              <div className="auth-lab">
                <label htmlFor="email">{t('auth.email', 'Email address')}</label>
              </div>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="auth-input"
              />
            </div>

            <button type="submit" disabled={loading} className="auth-btn">
              {loading ? t('forgotPassword.sending', 'Sending…') : t('forgotPassword.sendLink', 'Send reset link')}
            </button>
          </form>

          <div className="auth-card-foot">
            <Link href="/login">← {t('forgotPassword.backToLogin', 'Back to sign in')}</Link>
          </div>

          <div className="auth-note">
            {t('fpC.spam', 'Check your spam folder if nothing arrives within a few minutes.')}
          </div>
        </>
      )}
    </AuthShell>
  );
}
