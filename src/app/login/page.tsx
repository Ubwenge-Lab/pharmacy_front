// src/app/login/page.tsx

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
      tab="signin"
      kicker="Kigali · Rwanda"
      headline={
        <>
          Every prescription,
          <br />
          in the right hands.
        </>
      }
      lede="Pharmacies, hospitals and patients on one record — so a script never waits in the wrong queue."
      facts={[
        ['Patients', 'order and track their own medication'],
        ['Pharmacy', 'stock, orders, and branches in one place'],
        ['Hospital', 'patients, ward, and billing on the same record'],
      ]}
    >
      <LoginForm />
    </AuthShell>
  );
}
