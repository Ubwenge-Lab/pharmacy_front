// frontend/src/app/branch/change-password/page.tsx

'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthShell from '@/components/auth/AuthShell';
import PasswordChangeForm from '@/components/auth/PasswordChangeForm';

export default function BranchChangePasswordPage() {
  const router = useRouter();
  const { user, updateUser } = useAuth();
  const firstLogin = !!user?.requiresPasswordChange;

  return (
    <AuthShell
      topLabel="Branch portal"
      kicker={firstLogin ? 'First sign-in' : 'Account security'}
      headline={firstLogin ? <>Secure your branch account.</> : <>Change your password.</>}
      lede="Your other devices are signed out when it changes, so nobody holding an old session stays in."
      footLeft="Branch managers see only their branch"
      footRight="Branch-scoped"
    >
      <h1>{firstLogin ? 'Choose a permanent password' : 'Change password'}</h1>
      <p className="auth-sub">
        {firstLogin
          ? 'The temporary password you were given works once. Replace it to continue.'
          : 'Enter your current password, then choose a new one.'}
      </p>
      <PasswordChangeForm
        currentLabel={firstLogin ? 'Temporary password' : 'Current password'}
        submitLabel={firstLogin ? 'Set password and continue' : 'Change password'}
        onDone={() => {
          updateUser({ requiresPasswordChange: false });
          router.push('/branch/dashboard');
        }}
        onCancel={firstLogin ? undefined : () => router.push('/branch/dashboard')}
      />
    </AuthShell>
  );
}
