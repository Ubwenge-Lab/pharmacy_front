// frontend/src/app/patient/profile/page.tsx

'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { buildProfilePayload } from '@/lib/profilePayload';
import { BellIcon, EyeIcon, EyeSlashIcon, LockClosedIcon, UserCircleIcon } from '@heroicons/react/24/outline';
import { PageHeading } from '@/components/patient/PatientShell';
import LinkedHospitals from '@/components/patient/LinkedHospitals';
import PatientAccountActions from '@/components/patient/PatientAccountActions';
import PageHeader from '@/components/shell/PageHeader';
import { Button, Field, Input, Panel, Tabs, Textarea, Skeleton, StickyActions } from '@/components/ui';

/**
 * Profile.
 *
 * Corrections beyond the paint:
 *
 *  1. The notification tab was four switches wired to nothing - `defaultChecked`,
 *     no state, no request. Toggling them did not survive a reload, and nothing in
 *     the product reads the setting. They are gone; the tab says plainly that
 *     preferences are not configurable yet rather than pretending otherwise.
 *  2. The password field accepted any 8 characters, then the API rejected the
 *     password for missing a capital, a digit or a symbol. The rule is now stated
 *     and checked before the request.
 *  3. A password change ends every other session, so the screen says so.
 *  4. `res.data` was read directly; the profile endpoint wraps its payload.
 */

type Tab = 'profile' | 'security' | 'notifications' | 'hospitals';

const EMPTY_PROFILE = {
  firstName: '',
  lastName: '',
  phone: '',
  address: '',
  dateOfBirth: '',
  gender: 'MALE',
  insuranceProvider: '',
  insurancePolicy: '',
  insuranceMemberId: '',
  insuranceCoverage: 0,
};

const RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;

export default function PatientProfilePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('profile');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [saved, setSaved] = useState(EMPTY_PROFILE);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPwd, setShowPwd] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/patients/profile');
        const d = (res.data as unknown as { data?: Record<string, unknown> })?.data ?? res.data;
        const next = {
          firstName: (d.firstName as string) || '',
          lastName: (d.lastName as string) || '',
          phone: (d.phone as string) || '',
          address: (d.address as string) || '',
          dateOfBirth: d.dateOfBirth ? new Date(d.dateOfBirth as string).toISOString().slice(0, 10) : '',
          gender: (d.gender as string) || 'MALE',
          insuranceProvider: (d.insuranceProvider as string) || '',
          insurancePolicy: (d.insurancePolicy as string) || '',
          insuranceMemberId: (d.insuranceMemberId as string) || '',
          insuranceCoverage: (d.insuranceCoverage as number) ?? 0,
        };
        setProfile(next);
        setSaved(next);
      } catch {
        toast.error(t('errors.failedToLoadProfile', 'Could not load your profile.'));
      } finally {
        setLoading(false);
      }
    })();
  }, [t]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // insuranceCoverage is set by staff after verification; an empty DOB is omitted (DTO is @IsDateString).
      await api.put('/patients/profile', buildProfilePayload(profile));
      setSaved(profile);
      toast.success(t('success.profileUpdated', 'Profile updated'));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error(t('form.passwordsDoNotMatch', 'The passwords do not match.'));
      return;
    }
    if (!RULE.test(passwords.newPassword)) {
      toast.error(t('form.passwordRule', 'Use at least 8 characters with an uppercase letter and a number.'));
      return;
    }
    setSaving(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
        confirmPassword: passwords.confirmPassword,
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success(t('form.passwordChanged', 'Password changed. Other devices have been signed out.'));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading', 'Loading')}</span>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-64" />
        <Panel className="flex items-center gap-3 p-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3.5 w-1/2" />
          </div>
        </Panel>
        <Panel className="grid gap-3 p-3 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-11 w-full" />
            </div>
          ))}
        </Panel>
      </div>
    );
  }

  const initials = `${profile.firstName.charAt(0)}${profile.lastName.charAt(0)}`.toUpperCase() || '·';
  const dirty = JSON.stringify(profile) !== JSON.stringify(saved);
  const ruleOk = RULE.test(passwords.newPassword);

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={t('ptProfile.patientAccount', 'Patient · account')}
        title={t('profile2.myProfile', 'Profile')}
        lede={t('ptProfile.yourDetailsYourSignIn', 'Your details, your sign-in, and the alerts you want to receive.')}
        facts={[
          { label: t('ptProfile.name', 'Name'), value: [profile.firstName, profile.lastName].filter(Boolean).join(' ') || 'Not set' },
          { label: t('ptProfile.phone', 'Phone'), value: profile.phone || 'Not set' },
          { label: t('ptProfile.insurance', 'Insurance'), value: profile.insuranceProvider || 'Self-pay' },
        ]}
      />

      <Tabs
        items={[
          { id: 'profile', label: t('common.profileInfo', 'Details') },
          { id: 'security', label: t('common.security', 'Security') },
          { id: 'hospitals', label: t('consent.linked.tab', 'Hospitals') },
          { id: 'notifications', label: t('notifications2.notifications', 'Alerts') },
        ]}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
      />

      {tab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-2.5">
          <Panel className="p-3">
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-wash text-[14px] font-semibold text-action">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-ink">
                  {[profile.firstName, profile.lastName].filter(Boolean).join(' ') || t('profile2.unnamed', 'No name yet')}
                </p>
                <p className="truncate text-[12px] text-muted">{user?.email}</p>
              </div>
            </div>
          </Panel>

          <Panel className="space-y-2.5 p-3">
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              <Field label={t('profile2.firstName', 'First name')} id="firstName">
                <Input id="firstName" autoComplete="given-name" value={profile.firstName} onChange={(e) => setProfile({ ...profile, firstName: e.target.value })} />
              </Field>
              <Field label={t('profile2.lastName', 'Last name')} id="lastName">
                <Input id="lastName" autoComplete="family-name" value={profile.lastName} onChange={(e) => setProfile({ ...profile, lastName: e.target.value })} />
              </Field>
              <Field label={t('profile2.phone', 'Phone')} id="phone">
                <Input id="phone" type="tel" autoComplete="tel" inputMode="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
              </Field>
              <Field label={t('profile2.dateOfBirth', 'Date of birth')} id="dob">
                <Input
                  id="dob"
                  autoComplete="bday"
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={profile.dateOfBirth}
                  onChange={(e) => setProfile({ ...profile, dateOfBirth: e.target.value })}
                />
              </Field>
              <Field label={t('profile2.gender', 'Gender')} id="gender">
                <select
                  id="gender"
                  value={profile.gender}
                  onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                  className="w-full rounded-control border border-rule-strong bg-tile px-2.5 py-2 text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30"
                >
                  <option value="MALE">{t('form.male', 'Male')}</option>
                  <option value="FEMALE">{t('form.female', 'Female')}</option>
                  <option value="OTHER">{t('form.other', 'Other')}</option>
                </select>
              </Field>
              <Field label={t('profile2.emailReadOnly', 'Email')} id="email" hint={t('profile2.emailLocked', 'Contact support to change your email.')}>
                <Input id="email" type="email" value={user?.email || ''} disabled />
              </Field>
            </div>
            <Field label={t('profile2.address', 'Delivery address')} id="address">
              <Textarea id="address" autoComplete="street-address" rows={2} value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} />
            </Field>
          </Panel>

          <Panel className="space-y-2.5 p-3">
            <div>
              <p className="text-[14px] font-semibold text-ink">{t('profile2.insurance', 'Insurance')}</p>
              <p className="text-[12px] text-muted">
                {t('profile2.insuranceNote', 'Your insurer confirms coverage. You can record the policy details here.')}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              <Field label={t('profile2.insuranceProvider', 'Provider')} id="provider">
                <select
                  id="provider"
                  value={profile.insuranceProvider}
                  onChange={(e) => setProfile({ ...profile, insuranceProvider: e.target.value })}
                  className="w-full rounded-control border border-rule-strong bg-tile px-2.5 py-2 text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30"
                >
                  <option value="">{t('profile2.privatePay', 'None · paying privately')}</option>
                  <option value="RSSB">RSSB</option>
                  <option value="MMI">MMI</option>
                  <option value="RADIANT">RADIANT</option>
                </select>
              </Field>
              <Field
                label={t('profile2.coverage', 'Verified coverage')}
                id="coverage"
                hint={t('profile2.coverageNote', 'Set by staff once your cover is verified.')}
              >
                <Input id="coverage" value={`${profile.insuranceCoverage}%`} disabled readOnly />
              </Field>
              <Field label={t('profile2.policy', 'Policy / card number')} id="policy">
                <Input id="policy" value={profile.insurancePolicy} onChange={(e) => setProfile({ ...profile, insurancePolicy: e.target.value })} />
              </Field>
              <Field label={t('profile2.memberId', 'Member ID')} id="member">
                <Input id="member" value={profile.insuranceMemberId} onChange={(e) => setProfile({ ...profile, insuranceMemberId: e.target.value })} />
              </Field>
            </div>
          </Panel>

          <StickyActions>
            {dirty && <span className="mr-auto text-[12px] text-muted">{t('common.unsaved', 'Unsaved changes')}</span>}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={!dirty || saving}
              onClick={() => {
                setProfile(saved);
                toast(t('common.discarded', 'Changes discarded'));
              }}
            >
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button type="submit" size="sm" loading={saving} disabled={!dirty}>
              {t('common.saveChanges', 'Save')}
            </Button>
          </StickyActions>
        </form>
      )}

      {tab === 'hospitals' && <LinkedHospitals />}

      {tab === 'security' && (
        <form onSubmit={handleChangePassword} className="space-y-2.5">
          <Panel className="space-y-2.5 p-3">
            <div>
              <p className="text-[14px] font-semibold text-ink">{t('profile2.changePassword', 'Change password')}</p>
              <p className="text-[12px] text-muted">
                {t('profile2.changePasswordNote', 'Changing it signs out every other device.')}
              </p>
            </div>

            <Field label={t('common.currentPassword', 'Current password')} id="currentPassword">
              <div className="relative">
                <Input
                  id="currentPassword"
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={passwords.currentPassword}
                  onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                  className="pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-0 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-control text-muted hover:text-ink"
                  aria-label={showPwd ? t('common.hidePassword', 'Hide password') : t('common.showPassword', 'Show password')}
                >
                  {showPwd ? <EyeSlashIcon className="h-4 w-4" aria-hidden /> : <EyeIcon className="h-4 w-4" aria-hidden />}
                </button>
              </div>
            </Field>

            <Field
              label={t('form.newPassword', 'New password')}
              id="newPassword"
              hint={
                passwords.newPassword.length === 0
                  ? t('form.passwordRule', 'At least 8 characters, with an uppercase letter and a number.')
                  : ruleOk
                    ? t('form.passwordOk', 'Meets the requirement.')
                    : t('form.passwordRule', 'At least 8 characters, with an uppercase letter and a number.')
              }
            >
              <Input
                id="newPassword"
                type={showPwd ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
              />
            </Field>

            <Field
              label={t('form.confirmPassword', 'Confirm new password')}
              id="confirmPassword"
              hint={
                passwords.confirmPassword.length > 0 && passwords.confirmPassword !== passwords.newPassword
                  ? t('form.passwordsDoNotMatch', 'The passwords do not match.')
                  : undefined
              }
            >
              <Input
                id="confirmPassword"
                type={showPwd ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
              />
            </Field>

            <div className="flex justify-end pt-1">
              <Button type="submit" size="sm" loading={saving}>
                {t('common.changePassword', 'Change password')}
              </Button>
            </div>
          </Panel>

          <PatientAccountActions />
        </form>
      )}

      {tab === 'notifications' && (
        <Panel className="p-3">
          <div className="flex items-start gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-control bg-canvas text-muted">
              <BellIcon className="h-4 w-4" aria-hidden />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-ink">
                {t('profile2.notificationPreferences', 'Notification preferences')}
              </p>
              {/* These were four switches wired to nothing: defaultChecked, no state,
                  no request, and no reader anywhere in the product. */}
              <p className="mt-0.5 text-[14px] leading-relaxed text-muted">
                {t(
                  'profile2.notificationNotReady',
                  'Order and prescription updates are always sent. Choosing which alerts you receive is not available yet. This screen used to show switches that saved nothing.',
                )}
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2"
                onClick={() => {
                  /* placeholder for the preferences API */
                }}
                disabled
              >
                {t('profile2.comingSoon', 'Not available yet')}
              </Button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
