// src/app/pharmacy-rejected/page.tsx
'use client';

import { uiLang } from '@/lib/tr';
import { formatKigaliDate } from '@/lib/time';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { useAuth } from '@/context/AuthContext';
import { SUPPORT_EMAIL } from '@/lib/constants';
import AuthShell from '@/components/auth/AuthShell';
import UploadDocumentsCta from '@/components/verification/UploadDocumentsCta';
import { applicantVerificationHref } from '@/lib/applicantAccess';
import { useTranslation } from 'react-i18next';

/**
 * Rejected application — say what happened, let them fix it, and keep the
 * decision visible while they do.
 *
 * The old screen was a full-page warning with a long form underneath, which read
 * as a dead end. This is a status card with the correction form inside it:
 * rejected → edit → resubmit → pending.
 */

interface PharmacyProfile {
  name?: string;
  representativeName?: string;
  phone?: string;
  address?: string;
  dateOfIncorporation?: string;
  rdbCertificate?: string;
  pharmacyLicense?: string;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
}

export default function PharmacyRejectedPage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<PharmacyProfile | null>(null);

  const [form, setForm] = useState({
    name: '',
    representativeName: '',
    phone: '',
    address: '',
    dateOfIncorporation: '',
    rdbCertificate: '',
    pharmacyLicense: '',
  });

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    if (user.role !== 'PHARMACY') {
      router.push('/dashboard');
      return;
    }
    if (user.pharmacyStatus === 'APPROVED') {
      router.push('/pharmacy/dashboard');
      return;
    }
    if (user.pharmacyStatus === 'PENDING') {
      router.push('/pending-approval');
      return;
    }

    (async () => {
      try {
        const res = await api.get('/pharmacies/profile/me');
        setProfile(res.data);
        setForm({
          name: res.data.name || '',
          representativeName: res.data.representativeName || '',
          phone: res.data.phone || '',
          address: res.data.address || '',
          dateOfIncorporation: res.data.dateOfIncorporation
            ? new Date(res.data.dateOfIncorporation).toISOString().split('T')[0]
            : '',
          rdbCertificate: res.data.rdbCertificate || '',
          pharmacyLicense: res.data.pharmacyLicense || '',
        });
      } catch {
        // Leave the form empty; the user can still correct and resubmit.
      }
    })();
  }, [user, router]);

  if (!user || user.role !== 'PHARMACY' || user.pharmacyStatus !== 'REJECTED') return null;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    try {
      await api.patch('/pharmacies/profile/resubmit', form);
      toast.success(t('prC.resubmitted', 'Application resubmitted. You will be notified once reviewed.'));
      window.location.href = '/pending-approval';
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const signOut = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <AuthShell
      wide
      topLabel={t('prC.top', 'Registration')}
      kicker={t('prC.kicker', 'Application declined')}
      headline={
        <>
          {t('prC.h1', 'Fix what was')}
          <br />
          {t('prC.h2', 'missing, and resubmit.')}
        </>
      }
      lede={t('prC.lede', 'Nothing is deleted. Correct the details below and the application goes back into the review queue.')}
      footLeft={t('prC.footL', 'Typical re-review: 24 to 48 hours')}
      footRight={t('pharmacy.pharmacy', 'Pharmacy')}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            borderRadius: 999,
            padding: '3px 8px',
            background: '#F7E9E4',
            color: 'var(--color-accent, #B4552D)',
            fontSize: 12,
            fontWeight: 600,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
          }}
        >
          {t('prC.notApproved', 'Not approved')}
        </span>
        {profile?.reviewedAt && (
          <span style={{ fontSize: 12.5, color: 'var(--color-muted, #5B6670)' }}>
            {t('prC.reviewed', { defaultValue: 'Reviewed {{date}}', date: formatKigaliDate(profile.reviewedAt, uiLang()) })}
          </span>
        )}
      </div>

      <h1>{profile?.name || t('prC.yourApp', 'Your pharmacy application')}</h1>

      <div style={{ borderLeft: '2px solid #E7C9BE', paddingLeft: 10, margin: '8px 0 12px' }}>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--color-muted, #5B6670)' }}>
          {t('prC.reason', 'Reason given')}
        </p>
        <p style={{ margin: '3px 0 0', fontSize: 14, lineHeight: 1.6, color: 'var(--color-ink, #1B211C)' }}>
          {profile?.rejectionReason?.trim()
            ? profile.rejectionReason
            : t('prC.noReason', 'No reason was recorded against this application. Contact support if you need the detail before resubmitting.')}
        </p>
      </div>

      <UploadDocumentsCta href={applicantVerificationHref(user) ?? '/pharmacy/verification'} />

      <form onSubmit={submit}>
        <Field label={t('signC.pharmacyName', 'Pharmacy name')} value={form.name} onChange={(value) => setForm({ ...form, name: value })} required />
        <div className="auth-grid2">
          <Field label={t('signC.representative', 'Representative')} value={form.representativeName} onChange={(value) => setForm({ ...form, representativeName: value })} />
          <Field label={t('signC.phone', 'Phone')} value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} />
        </div>
        <Field label={t('signC.address', 'Address')} value={form.address} onChange={(value) => setForm({ ...form, address: value })} />
        <div className="auth-grid2">
          <Field label={t('signC.dateIncorporated', 'Date incorporated')} type="date" value={form.dateOfIncorporation} onChange={(value) => setForm({ ...form, dateOfIncorporation: value })} />
          <Field label={t('prC.rdbCert', 'RDB certificate')} value={form.rdbCertificate} onChange={(value) => setForm({ ...form, rdbCertificate: value })} placeholder={t('prC.numberOrUrl', 'Number or URL')} />
        </div>
        <Field label={t('prC.pharmLicence', 'Pharmacy licence')} value={form.pharmacyLicense} onChange={(value) => setForm({ ...form, pharmacyLicense: value })} placeholder={t('prC.licenceNumber', 'Licence number')} />

        <button type="submit" disabled={loading} className="auth-btn">
          {loading ? t('prC.resubmitting', 'Resubmitting…') : t('prC.resubmit', 'Resubmit for review')}
        </button>
      </form>

      <div className="auth-card-foot">
        <a href={`mailto:${SUPPORT_EMAIL}`} style={{ color: 'var(--color-action, #1F5D4C)', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', minHeight: 44 }}>
          {t('prC.contact', 'Contact support')}
        </a>
        <span style={{ margin: '0 6px', color: 'var(--color-rule, #E6E1D6)' }}>·</span>
        <button type="button" onClick={signOut} style={{ background: 'none', border: 0, padding: '0 4px', minHeight: 44, font: 'inherit', color: 'var(--color-muted, #5B6670)', cursor: 'pointer' }}>
          {t('common.logout', 'Sign out')}
        </button>
      </div>
    </AuthShell>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  required,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
}) {
  const id = `rejected-${label.toLowerCase().replace(/[^a-z]+/g, '-')}`;
  return (
    <div className="auth-field">
      <div className="auth-lab">
        <label htmlFor={id}>{label}</label>
      </div>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        className="auth-input"
      />
    </div>
  );
}
