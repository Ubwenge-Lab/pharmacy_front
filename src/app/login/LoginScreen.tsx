// src/app/login/LoginScreen.tsx
'use client';

import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import AuthShell from '@/components/auth/AuthShell';
import LoginForm from './LoginForm';

export default function LoginScreen() {
  const { t } = useTranslation();
  return (
    <AuthShell
      kicker={t('loginC.kicker', 'Kigali · Rwanda')}
      headline={
        <>
          {t('loginC.h1', 'Every prescription,')}
          <br />
          {t('loginC.h2', 'in the right hands.')}
        </>
      }
      lede={t('loginC.lede', 'Pharmacies, hospitals and patients on one record, so a script never waits in the wrong queue.')}
      record={{
        status: t('loginC.recStatus', 'Ready for pickup'),
        title: t('loginC.recTitle', 'Amoxicillin 500mg · 21 capsules'),
        meta: t('loginC.recMeta', 'RX-4082 · CHUK Cardiology to Kacyiru Pharmacy'),
        steps: [t('loginC.recS1', 'Prescribed'), t('loginC.recS2', 'Verified'), t('loginC.recS3', 'Dispensed')],
      }}
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
