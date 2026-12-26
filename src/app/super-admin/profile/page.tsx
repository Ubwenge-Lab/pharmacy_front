'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { useAuth } from '@/context/AuthContext';
import { Button, Field, Input, Panel, PanelBody, PanelHeader, Tag } from '@/components/ui';

interface Passwords {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

interface Errors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

export default function SuperAdminProfilePage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();

  const [passwords, setPasswords] = useState<Passwords>({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  const email = user?.email ?? '';
  const initials = (() => {
    const local = email.split('@')[0] ?? '';
    const parts = local.split(/[._-]+/).filter(Boolean);
    const raw = parts.length > 1 ? parts[0][0] + parts[1][0] : local.slice(0, 2);
    return (raw || 'SA').toUpperCase();
  })();

  const setField = (key: keyof Passwords, value: string) => {
    setPasswords((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  // Validation happens here rather than only in a toast, so the message sits on the
  // field it belongs to and does not disappear after three seconds.
  // the backend requires upper, lower and a number or symbol - the form used to promise
  // only '8 characters', so a password that passed here could still be refused by the API
  const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[\d\W]).{8,}$/;

  const validate = (): boolean => {
    const next: Errors = {};
    if (!passwords.currentPassword) next.currentPassword = 'Enter your current password.';
    if (!passwords.newPassword) next.newPassword = 'Enter a new password.';
    else if (passwords.newPassword.length < 8) next.newPassword = 'Use at least 8 characters.';
    else if (!PASSWORD_RULE.test(passwords.newPassword))
      next.newPassword = 'Add an uppercase letter, a lowercase letter and a number or symbol.';
    if (!passwords.confirmPassword) next.confirmPassword = 'Repeat the new password.';
    else if (passwords.newPassword !== passwords.confirmPassword)
      next.confirmPassword = 'The two passwords do not match.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validate()) return;

    setSaving(true);
    try {
      await api.put('/auth/change-password', passwords);
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setErrors({});
      // The backend bumps tokenVersion on a password change, so every session - this one
      // included - is now invalid. Say so, then show the sign-in screen instead of letting
      // the next request fail with a 401.
      toast.success(t('saProfile.passwordChangedPleaseSignIn', 'Password changed. Please sign in again.'));
      logout();
      router.push('/login');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[760px] space-y-3">
      <div>
        <h1 className="font-display text-[22px] leading-tight tracking-[-0.02em] text-ink">
          {t('common.profile', 'Account')}
        </h1>
        <p className="mt-0.5 text-[14px] text-muted">
          {t('saProfile.theAccountYouAreSigned', 'The account you are signed in with, and how to change its password.')}
        </p>
      </div>

      <Panel>
        <PanelHeader title={t('saProfile.account', 'Account')} />
        <PanelBody className="pt-2">
          <div className="flex items-center gap-3">
            <span className="font-display grid h-10 w-10 place-items-center rounded-full bg-action text-[14px] italic text-white">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-ink">{email || 'Signed in'}</p>
              <div className="mt-1 flex items-center gap-2">
                <Tag tone="positive">{t('roles.superAdministrator', 'Super administrator')}</Tag>
                <span className="text-[12px] text-muted">{t('saProfile.fullPlatformAccess', 'full platform access')}</span>
              </div>
            </div>
          </div>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelHeader title={t('profile2.changePassword', 'Change password')} />
        <PanelBody className="pt-2">
          <form onSubmit={handleSubmit} className="max-w-[420px] space-y-3">
            <Field id="current-password" label={t('saProfile.currentPassword', 'Current password')} error={errors.currentPassword}>
              <Input
                type="password"
                autoComplete="current-password"
                value={passwords.currentPassword}
                onChange={(e) => setField('currentPassword', e.target.value)}
              />
            </Field>

            <Field
              id="new-password"
              label={t('saProfile.newPassword', 'New password')}
              hint={t('saProfile.atLeast8CharactersWith', 'At least 8 characters, with upper and lower case and a number or symbol.')}
              error={errors.newPassword}
            >
              <Input
                type="password"
                autoComplete="new-password"
                value={passwords.newPassword}
                onChange={(e) => setField('newPassword', e.target.value)}
              />
            </Field>

            <Field id="confirm-password" label={t('saProfile.repeatNewPassword', 'Repeat new password')} error={errors.confirmPassword}>
              <Input
                type="password"
                autoComplete="new-password"
                value={passwords.confirmPassword}
                onChange={(e) => setField('confirmPassword', e.target.value)}
              />
            </Field>

            <div className="flex items-center gap-2 pt-1">
              <Button type="submit" loading={saving}>
                {t('saProfile.changePassword', 'Change password')}
              </Button>
              <Button
                type="button"
                variant="quiet"
                disabled={saving}
                onClick={() => {
                  setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
                  setErrors({});
                }}
              >
                {t('saProfile.clear', 'Clear')}
              </Button>
            </div>

            <p className="text-[12px] leading-relaxed text-muted">
              {t('saProfile.changingThePasswordEndsEvery', 'Changing the password ends every session, including this one, because a password change is usually a response to suspecting one. You will be asked to sign in again.')}
            </p>
          </form>
        </PanelBody>
      </Panel>
    </div>
  );
}
