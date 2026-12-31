'use client';

import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/api';
import { notifySuccess, notifyError } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';
import PageHeader from '@/components/shell/PageHeader';
import PasswordChangeForm from '@/components/auth/PasswordChangeForm';
import { Panel, Tabs } from '@/components/ui';
import { Pill, btnGhost, btnPrimary, field, label } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { tr } from '@/lib/tr';

type Tab = 'profile' | 'department' | 'password';

interface NurseProfile {
  name: string;
  email: string;
  phone: string;
  role: string;
  specialty: string;
  licenseNumber: string;
  workingHours: string;
  hospitalName: string;
  status: string;
}

const EMPTY: NurseProfile = {
  name: '', email: '', phone: '', role: '', specialty: '', licenseNumber: '', workingHours: '', hospitalName: '', status: '',
};


export default function NurseSettingsPage() {
  const { t } = useTranslation();
  const { user, endSessionAfterPasswordChange } = useAuth();
  // A forced first-login change ends every session: sign in again with the new password.
  const forced = !!user?.requiresPasswordChange;
  const hospitalId = useHospitalId();

  const [tab, setTab] = useState<Tab>('profile');
  const [editing, setEditing] = useState(false);
  const [profile, setProfile] = useState<NurseProfile>(EMPTY);
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', specialization: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const load = useCallback(() => {
    if (!hospitalId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);
    api
      .get(`/hospitals/${hospitalId}/nurse/profile`)
      .then((res) => {
        const d = (res.data && typeof res.data === 'object' ? res.data : {}) as Record<string, string | undefined>;
        const p: NurseProfile = {
          name: d.name ?? '',
          email: d.email ?? '',
          phone: d.phone ?? '',
          role: d.role ?? '',
          specialty: d.specialty ?? d.specialization ?? '',
          licenseNumber: d.licenseNumber ?? '',
          workingHours: d.workingHours ?? '',
          hospitalName: d.hospitalName ?? '',
          status: d.status ?? '',
        };
        setProfile(p);
        setForm({ fullName: p.name, email: p.email, phone: p.phone, specialization: p.specialty });
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [hospitalId]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      await api.patch(`/hospitals/${hospitalId}/nurse/profile`, {
        name: form.fullName,
        email: form.email,
        phone: form.phone,
        specialty: form.specialization,
      });
      setProfile((p) => ({ ...p, name: form.fullName, email: form.email, phone: form.phone, specialty: form.specialization }));
      setEditing(false);
      notifySuccess(t('hosC.profileSaved', 'Profile saved'));
    } catch (err) {
      notifyError(err, t('hosC.profileNotSaved', 'Profile could not be saved'));
    } finally {
      setSaving(false);
    }
  };

  const rows: [string, string][] = [
    [t('hospital.specialization', 'Specialization'), profile.specialty],
    [t('hospital.licenseNumber', 'License number'), profile.licenseNumber],
    [t('hospital.hospitalLabel', 'Hospital'), profile.hospitalName],
    [t('hospital.workingHours', 'Working hours'), profile.workingHours],
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.nurseAccount', 'Nurse - account')}
        title={t('hosB.settings', 'Settings')}
        lede={t('hosB.yourProfileDepartmentDetailsAnd', 'Your profile, department details and password.')}
        facts={[
          { label: t('hosB.name2', 'Name'), value: loading ? '-' : profile.name || tr('hosB.notRecorded', 'Not recorded') },
          { label: t('hosB.role', 'Role'), value: loading ? '-' : profile.role || tr('hosB.notRecorded', 'Not recorded') },
          { label: t('hosB.hospital', 'Hospital'), value: loading ? '-' : profile.hospitalName || tr('hosB.notRecorded', 'Not recorded') },
        ]}
      />

      <Tabs
        items={[
          { id: 'profile', label: t('hosB.profile', 'Profile') },
          { id: 'department', label: t('hosB.department', 'Department') },
          { id: 'password', label: t('hosB.changePassword', 'Change password') },
        ]}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
      />

      {error && (
        <Panel className="p-4 text-center">
          <p className="text-[14px] text-ink">{t('hosB.yourProfileDidNotLoad', 'Your profile did not load.')}</p>
          <button onClick={load} className={`${btnGhost} mt-2`}>{t('hosB.tryAgain', 'Try again')}</button>
        </Panel>
      )}

      {!error && tab === 'profile' && (
        <Panel className="p-4">
          <div className="flex items-center justify-between gap-2 border-b border-rule pb-3">
            <p className={label}>{t('hosB.profileInformation', 'Profile information')}</p>
            <button onClick={() => setEditing((v) => !v)} className={btnGhost}>{editing ? t('hosB.cancel', 'Cancel') : t('hosB.editProfile', 'Edit profile')}</button>
          </div>
          {loading ? (
            <div className="mt-3 h-32 animate-pulse rounded-control bg-canvas" />
          ) : (
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {([
                [t('hospital.fullName', 'Full name'), 'fullName'],
                [t('common.email', 'Email'), 'email'],
                [t('common.phone', 'Phone'), 'phone'],
                [t('hospital.specialization', 'Specialization'), 'specialization'],
              ] as const).map(([text, key]) => (
                <div key={key}>
                  <label htmlFor={`ns-${key}`} className={label}>{text}</label>
                  <input
                    id={`ns-${key}`}
                    value={form[key]}
                    disabled={!editing}
                    placeholder={editing ? '' : tr('hosB.notRecorded', 'Not recorded')}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    className={`${field} disabled:cursor-not-allowed disabled:bg-canvas`}
                  />
                </div>
              ))}
            </div>
          )}
          {editing && (
            <div className="mt-4 flex justify-end border-t border-rule pt-3">
              <button onClick={save} disabled={saving} className={btnPrimary}>{saving ? t('hosB.saving2', 'Saving...') : t('hosB.saveChanges', 'Save changes')}</button>
            </div>
          )}
        </Panel>
      )}

      {!error && tab === 'department' && (
        <Panel className="p-4">
          <div className="flex items-center justify-between gap-2 border-b border-rule pb-3">
            <p className={label}>{t('hosB.departmentDetails', 'Department details')}</p>
            {profile.status ? <Pill tone={profile.status === 'APPROVED' ? 'action' : 'amber'}>{profile.status.toLowerCase()}</Pill> : null}
          </div>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt className={label}>{k}</dt>
                <dd className="mt-1 text-[14px] font-semibold text-ink">{loading ? '-' : v || tr('hosB.notRecorded', 'Not recorded')}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      )}

      {tab === 'password' && (
        <Panel className="max-w-xl p-4">
          <p className={`${label} mb-3`}>{t('hosB.changePassword', 'Change password')}</p>
          <PasswordChangeForm
            key={formKey}
            submitLabel={t('hosB.updatePassword', 'Update password')}
            quiet={forced}
            onDone={() => (forced ? endSessionAfterPasswordChange() : setFormKey((k) => k + 1))}
            onCancel={() => setFormKey((k) => k + 1)}
          />
        </Panel>
      )}
    </div>
  );
}
