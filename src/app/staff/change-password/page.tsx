'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthShell from '@/components/auth/AuthShell';
import PasswordChangeForm from '@/components/auth/PasswordChangeForm';
import { useTranslation } from 'react-i18next';

export default function StaffChangePasswordPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, endSessionAfterPasswordChange } = useAuth();
  const firstLogin = !!user?.requiresPasswordChange;

  return (
    <AuthShell
      topLabel="Staff portal"
      kicker={firstLogin ? t('sPos.firstSignIn', 'First sign-in') : t('sPos.accountSecurity', 'Account security')}
      headline={firstLogin ? <>{t('sPos.setYourOwnPassword', 'Set your own password.')}</> : <>{t('sPos.changeYourPassword', 'Change your password.')}</>}
      lede={t('sPos.yourOtherDevicesAreSigned', 'Your other devices are signed out when it changes, so nobody holding an old session stays in.')}
      footLeft="Signed-in staff see only their branch"
      footRight="Branch-scoped"
    >
      <h1>{firstLogin ? t('sPos.chooseAPermanentPassword', 'Choose a permanent password') : t('sPos.changePassword', 'Change password')}</h1>
      <p className="auth-sub">
        {firstLogin
          ? t('sPos.theTemporaryPasswordYouWere', 'The temporary password you were given works once. Replace it to continue.')
          : t('sPos.enterYourCurrentPasswordThen', 'Enter your current password, then choose a new one.')}
      </p>
      {firstLogin && <p className="auth-note" style={{ marginBottom: 14 }}>{t('authC.signInAgainNote', 'When this is saved you will be signed out and asked to sign in again with your new password.')}</p>}
      <PasswordChangeForm
        currentLabel={firstLogin ? t('sPos.temporaryPassword', 'Temporary password') : t('sPos.currentPassword', 'Current password')}
        submitLabel={firstLogin ? t('sPos.setPasswordAndContinue', 'Set password and continue') : t('sPos.changePassword', 'Change password')}
        quiet={firstLogin}
        onDone={() => {
          // A forced first-login change ends every session, this one too: sign in again with the new password.
          if (firstLogin) endSessionAfterPasswordChange();
          else router.push('/staff/dashboard');
        }}
        onCancel={firstLogin ? undefined : () => router.push('/staff/profile')}
      />
    </AuthShell>
  );
}
