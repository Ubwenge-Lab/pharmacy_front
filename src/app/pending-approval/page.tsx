// src/app/pending-approval/page.tsx

'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { SUPPORT_EMAIL } from '@/lib/constants';
import AuthShell from '@/components/auth/AuthShell';
import UploadDocumentsCta from '@/components/verification/UploadDocumentsCta';
import { applicantVerificationHref } from '@/lib/applicantAccess';

/**
 * Pending approval — the screen a pharmacy waits on.
 *
 * The old version was a centred card with a spinning ring and animated dots,
 * which reads as "something is loading" rather than "a person is reviewing
 * you". This states the status, what has happened and what happens next.
 *
 * There is no review log in the API, so the timeline shows only two real steps:
 * submitted, and the decision that has not arrived. No reference number is
 * invented either.
 */
export default function PendingApprovalPage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    if (user.role === 'HOSPITAL_ADMIN') {
      if (user.hospitalStatus !== 'PENDING') router.push('/hospital/admin/dashboard');
      return;
    }
    if (user.role !== 'PHARMACY') {
      router.push('/dashboard');
      return;
    }
    if (user.pharmacyStatus !== 'PENDING') router.push('/pharmacy/dashboard');
  }, [user, router]);

  const isPendingPharmacy = user?.role === 'PHARMACY' && user.pharmacyStatus === 'PENDING';
  const isPendingHospital = user?.role === 'HOSPITAL_ADMIN' && user.hospitalStatus === 'PENDING';
  if (!user || (!isPendingPharmacy && !isPendingHospital)) return null;
  const verificationHref = applicantVerificationHref(user);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <AuthShell
      kicker={t('penC.kicker', 'Under review')}
      topLabel={t('penC.top', 'Registration')}
      headline={
        <>
          {t('penC.head1', 'Nothing is lost')}
          <br />
          {t('penC.head2', 'while you wait.')}
        </>
      }
      lede={t('penC.lede', "Your facility details sit with an administrator. You'll get an email the moment there is a decision.")}
      footLeft={t('penC.footL', 'Typical review: 24 to 48 hours')}
      footRight={isPendingHospital ? t('penC.hospital', 'Hospital') : t('penC.pharmacy', 'Pharmacy')}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', borderRadius: 999, padding: '3px 8px', background: '#F6EFDD', color: '#6B5216', fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          {t('pending.status', 'Pending review')}
        </span>
      </div>

      <h1 style={{ fontSize: 26 }}>{t('pending.title', 'Application under review')}</h1>
      <p className="auth-sub">
        {user.email ? (
          <>
            {t('pending.subtitle', 'Your registration is waiting for an administrator.')}{' '}<span style={{ display: 'block', marginTop: 4 }}><Trans i18nKey="penC.from" values={{ email: user.email }} defaults="Submitted from <b>{{email}}</b>" components={{ b: <b /> }} /></span>
          </>
        ) : (
          t('pending.subtitle', 'Your registration is waiting for an administrator.')
        )}
      </p>

      {verificationHref && <UploadDocumentsCta href={verificationHref} />}

      <ul style={{ margin: '0 0 14px', padding: 0, listStyle: 'none' }}>
        <li style={{ display: 'flex', gap: 8, padding: '7px 0', borderTop: '1px solid var(--color-rule, #E6E1D6)', fontSize: 14 }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--color-action, #1F5D4C)', marginTop: 4, flex: '0 0 auto' }} aria-hidden />
          <span style={{ flex: 1 }}>
            <b style={{ display: 'block', fontWeight: 600 }}>{t('pending.submitted', 'Submitted')}</b>
            <span style={{ display: 'block', fontSize: 14, color: 'var(--color-muted, #5B6670)' }}>
              {t('pending.submittedNote', 'Facility details received')}
            </span>
          </span>
        </li>
        <li style={{ display: 'flex', gap: 8, padding: '7px 0', borderTop: '1px solid var(--color-rule, #E6E1D6)', fontSize: 14 }}>
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--color-rule, #E6E1D6)', marginTop: 4, flex: '0 0 auto' }} aria-hidden />
          <span style={{ flex: 1 }}>
            <b style={{ display: 'block', fontWeight: 600 }}>{t('pending.decision', 'Administrator decision')}</b>
            <span style={{ display: 'block', fontSize: 14, color: 'var(--color-muted, #5B6670)' }}>
              {t('pending.decisionNote', 'Usually within 24–48 hours')}
            </span>
          </span>
          <em style={{ fontStyle: 'normal', fontSize: 12, color: 'var(--color-muted, #5B6670)' }}>—</em>
        </li>
      </ul>

      <button type="button" onClick={() => router.refresh()} className="auth-btn is-ghost" style={{ marginTop: 0 }}>
        {t('pending.checkAgain', 'Check status again')}
      </button>

      <div className="auth-card-foot">
        <button type="button" onClick={handleLogout} style={{ background: 'none', border: 0, padding: '0 4px', minHeight: 44, font: 'inherit', color: 'var(--color-action, #1F5D4C)', fontWeight: 600, cursor: 'pointer' }}>
          {t('common.logout', 'Sign out')}
        </button>
        <span style={{ margin: '0 6px', color: 'var(--color-rule, #E6E1D6)' }}>·</span>
        <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: 'var(--color-action, #1F5D4C)', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>
          {t('pending.contact', 'Contact support')}
        </a>
      </div>

      <div className="auth-note">
        {t('pending.infoText', 'You can sign in once approved. Until then, this account cannot take orders or manage stock.')}
      </div>
    </AuthShell>
  );
}
