'use client';

import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import AuthShell from '@/components/auth/AuthShell';
import PasswordChangeForm from '@/components/auth/PasswordChangeForm';

export default function StaffChangePasswordPage() {
  const router = useRouter();
  const { user, updateUser } = useAuth();
  const firstLogin = !!user?.requiresPasswordChange;

  return (
    <AuthShell
      topLabel="Staff portal"
      kicker={firstLogin ? 'First sign-in' : 'Account security'}
      headline={firstLogin ? <>Set your own password.</> : <>Change your password.</>}
      lede="Your other devices are signed out when it changes, so nobody holding an old session stays in."
      footLeft="Signed-in staff see only their branch"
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
          router.push('/staff/dashboard');
        }}
        onCancel={firstLogin ? undefined : () => router.push('/staff/profile')}
      />
    </AuthShell>
  );
}
