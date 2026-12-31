'use client';

import { useTranslation } from 'react-i18next';

export default function HospitalDoctorInventoryPage() {
  const { t } = useTranslation();
  return (
  <div className="space-y-6">
  <div className="rounded-tile p-8" style={{ background: 'var(--color-wash)' }}>
  <h1 className="font-display text-[24px] tracking-[-0.02em]" style={{ color: 'var(--color-action-press)' }}>{t('hospital.inventory')}</h1>
  <p className="mt-1 text-sm font-medium" style={{ color: 'var(--color-action)' }}>{t('hospital.platform')}</p>
  </div>
  </div>
  );
}
