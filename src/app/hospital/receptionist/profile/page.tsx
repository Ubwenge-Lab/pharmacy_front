'use client';

import { useCallback, useEffect, useState } from 'react';
import { intlLocale, tr } from '@/lib/tr';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import { btnGhost, btnPrimary, field, label } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';

interface ReceptionistProfile {
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
  department?: string | null;
  email?: string | null;
  role?: string | null;
  jobTitle?: string | null;
  createdAt?: string | null;
}

const nr = () => tr('hosB.notRecorded', 'Not recorded');

const joined = (iso?: string | null) => {
  if (!iso) return nr();
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? nr() : d.toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
};

export default function ReceptionistProfilePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const hospitalId = (user as { hospitalId?: string } | null)?.hospitalId || '';

  const [profile, setProfile] = useState<ReceptionistProfile>({});
  const [form, setForm] = useState({ firstName: '', lastName: '', phone: '', department: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    if (!hospitalId) {
      setLoading(false);
      setError(t('hosB.noHospitalSessionFoundSign3', 'No hospital session found. Sign in again to see your profile.'));
      return;
    }
    setLoading(true);
    setError('');
    api
      .get(`/hospitals/${hospitalId}/receptionist/profile`)
      .then((res) => {
        const raw = res.data?.data ?? res.data;
        const data = (raw && typeof raw === 'object' ? raw : {}) as ReceptionistProfile;
        setProfile(data);
        setForm({
          firstName: data.firstName ?? '',
          lastName: data.lastName ?? '',
          phone: data.phone ?? '',
          department: data.department ?? '',
        });
      })
      .catch(() => setError(t('hosB.yourProfileDidNotLoad', 'Your profile did not load.')))
      .finally(() => setLoading(false));
  }, [hospitalId]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      await api.patch(`/hospitals/${hospitalId}/receptionist/profile`, {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        department: form.department.trim(),
      });
      setProfile((p) => ({ ...p, ...form }));
      setEditing(false);
      notifySuccess(t('hosC.profileSaved', 'Profile saved'));
    } catch (err) {
      notifyError(err, t('hosC.profileNotSaved', 'Profile could not be saved'));
    } finally {
      setSaving(false);
    }
  };

  const name = [profile.firstName, profile.lastName].filter(Boolean).join(' ') || nr();

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.receptionAccount', 'Reception - account')}
        title={t('hosB.myProfile', 'My profile')}
        lede={t('hosB.yourDetailsAsTheHospital', 'Your details as the hospital has them on file.')}
        facts={[
          { label: t('hosB.name2', 'Name'), value: loading ? '-' : name },
          { label: t('hosB.department', 'Department'), value: loading ? '-' : profile.department || nr() },
          { label: t('hosB.joined', 'Joined'), value: loading ? '-' : joined(profile.createdAt) },
        ]}
        actions={
          !error && (
            <button onClick={() => setEditing((v) => !v)} className={btnGhost}>{editing ? t('hosB.cancel', 'Cancel') : t('hosB.editProfile', 'Edit profile')}</button>
          )
        }
      />

      <Panel className="p-4">
        {error ? (
          <div className="py-6 text-center">
            <p className="text-[14px] text-ink">{error}</p>
            <button onClick={load} className={`${btnGhost} mt-2`}>{t('hosB.tryAgain', 'Try again')}</button>
          </div>
        ) : loading ? (
          <div className="h-40 animate-pulse rounded-control bg-canvas" />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {([
                [t('hosA.firstName', 'First name'), 'firstName'],
                [t('hosA.lastName', 'Last name'), 'lastName'],
                [t('auth.phone', 'Phone number'), 'phone'],
                [t('hosB.department', 'Department'), 'department'],
              ] as const).map(([text, key]) => (
                <div key={key}>
                  <label htmlFor={`rp-${key}`} className={label}>{text}</label>
                  <input
                    id={`rp-${key}`}
                    value={form[key]}
                    disabled={!editing}
                    placeholder={editing ? '' : nr()}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className={`${field} disabled:cursor-not-allowed disabled:bg-canvas`}
                  />
                </div>
              ))}
              <div className="sm:col-span-2">
                <label htmlFor="rp-email" className={label}>{t('hosB.emailAddress', 'Email address')}</label>
                <input id="rp-email" value={profile.email ?? ''} disabled placeholder={nr()} className={`${field} disabled:cursor-not-allowed disabled:bg-canvas`} />
                <p className="mt-1 text-[12px] text-muted">{t('hosB.yourSignInEmailCannot', 'Your sign-in email cannot be changed here.')}</p>
              </div>
            </div>
            {editing && (
              <div className="mt-4 flex justify-end border-t border-rule pt-3">
                <button onClick={save} disabled={saving} className={btnPrimary}>{saving ? t('hosB.saving2', 'Saving...') : t('hosB.saveChanges', 'Save changes')}</button>
              </div>
            )}
          </>
        )}
      </Panel>
    </div>
  );
}
