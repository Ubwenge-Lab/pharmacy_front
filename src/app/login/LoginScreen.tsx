// src/app/login/LoginScreen.tsx
'use client';

import { Suspense } from 'react';
import AuthShell from '@/components/auth/AuthShell';
import LoginForm from './LoginForm';

export default function LoginScreen() {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
