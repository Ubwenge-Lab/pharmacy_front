// frontend/src/app/branch/change-password/page.tsx

'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthShell from '@/components/auth/AuthShell';
import PasswordChangeForm from '@/components/auth/PasswordChangeForm';
import { useTranslation } from 'react-i18next';

export default function BranchChangePasswordPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user, endSessionAfterPasswordChange } = useAuth();
  const firstLogin = !!user?.requiresPasswordChange;

  return (
    <AuthShell
      topLabel={t('branch.portal', 'Branch portal')}
      kicker={firstLogin ? t('bPg.firstSignIn', 'First sign-in') : t('bPg.accountSecurity', 'Account security')}
      headline={firstLogin ? <>{t('bPg.secureYourBranchAccount', 'Secure your branch account.')}</> : <>{t('bPg.changeYourPassword', 'Change your password.')}</>}
      lede={t('bPg.yourOtherDevicesAreSigned', 'Your other devices are signed out when it changes, so nobody holding an old session stays in.')}
      footLeft={t('brC.footLeft', 'Branch managers see only their branch')}
      footRight={t('brC.footRight', 'Branch-scoped')}
    >
      <h1>{firstLogin ? t('bPg.chooseAPermanentPassword', 'Choose a permanent password') : t('bPg.changePassword', 'Change password')}</h1>
      <p className="auth-sub">
        {firstLogin
          ? t('bPg.theTemporaryPasswordYouWere', 'The temporary password you were given works once. Replace it to continue.')
          : t('bPg.enterYourCurrentPasswordThen', 'Enter your current password, then choose a new one.')}
      </p>
      {firstLogin && <p className="auth-note" style={{ marginBottom: 14 }}>{t('authC.signInAgainNote', 'When this is saved you will be signed out and asked to sign in again with your new password.')}</p>}
      <PasswordChangeForm
        currentLabel={firstLogin ? t('bPg.temporaryPassword', 'Temporary password') : t('bPg.currentPassword', 'Current password')}
        submitLabel={firstLogin ? t('bPg.setPasswordAndContinue', 'Set password and continue') : t('bPg.changePassword', 'Change password')}
        quiet={firstLogin}
        onDone={() => {
          // A forced first-login change ends every session, this one too: sign in again with the new password.
          if (firstLogin) endSessionAfterPasswordChange();
          else router.push('/branch/dashboard');
        }}
        onCancel={firstLogin ? undefined : () => router.push('/branch/dashboard')}
      />
    </AuthShell>
  );
}
