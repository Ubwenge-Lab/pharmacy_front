// src/app/login/page.tsx

import { Suspense } from 'react';
import type { Metadata } from 'next';
import AuthShell from '@/components/auth/AuthShell';
import LoginForm from './LoginForm';

export const metadata: Metadata = {
  title: 'Sign in — E-Vuze',
  description:
    'Sign in to E-Vuze to manage your pharmacy, place medication orders, or access your patient dashboard.',
};

export default function LoginPage() {
  return (
    <AuthShell
      kicker="Kigali · Rwanda"
      headline={
        <>
          Every prescription,
          <br />
          in the right hands.
        </>
      }
      lede="Pharmacies, hospitals and patients on one record — so a script never waits in the wrong queue."
      record={{
        status: 'Ready for pickup',
        title: 'Amoxicillin 500mg · 21 capsules',
        meta: 'RX-4082 · CHUK Cardiology — Kacyiru Pharmacy',
        steps: ['Prescribed', 'Verified', 'Dispensed'],
      }}
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
