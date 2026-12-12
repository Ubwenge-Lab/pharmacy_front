// frontend/src/app/pending-approval/page.tsx

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { SUPPORT_EMAIL } from '@/lib/constants';

export default function PendingApprovalPage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();
  const [dots, setDots] = useState('');

  useEffect(() => {
  const interval = setInterval(() => {
  setDots((prev) => (prev.length >= 3 ? '' : prev + '.'));
  }, 500);
  return () => clearInterval(interval);
  }, []);

  useEffect(() => {
  if (!user) { router.push('/login'); return; }
  if (user.role !== 'PHARMACY') { router.push('/dashboard'); return; }
  if (user.pharmacyStatus !== 'PENDING') { router.push('/pharmacy/dashboard'); }
  }, [user, router]);

  const handleLogout = async () => {
  await logout();
  router.push('/login');
  };

  if (!user || user.role !== 'PHARMACY' || user.pharmacyStatus !== 'PENDING') {
  return null;
  }

  return (
  <div className="min-h-screen bg-canvas  flex items-center justify-center px-4 py-8 relative overflow-hidden">
  {/* Background Pattern */}
  <div className="absolute inset-0 opacity-10">
  <div className="absolute top-0 left-0 w-64 h-64 bg-tile rounded-full blur-3xl"></div>
  <div className="absolute bottom-0 right-0 w-96 h-96 bg-tile rounded-full blur-3xl"></div>
  </div>

  {/* Language Switcher - Top Right */}
  <div className="absolute top-6 right-6 z-20">
  <LanguageSwitcher />
  </div>

  {/* Main Card */}
  <div className="max-w-2xl w-full bg-tile rounded-tile shadow-lg p-8 md:p-12 relative z-10">
  {/* Animated Loading Spinner */}
  <div className="text-center mb-8">
  <div className="inline-flex items-center justify-center mb-6">
  <div className="relative">
  <div className="w-32 h-32 rounded-full border-8 border-rule"></div>
  <div className="absolute inset-0 w-32 h-32 rounded-full border-8 border-transparent border-t-green-500 animate-spin"></div>
  <div className="absolute inset-0 flex items-center justify-center">
  <div className="text-5xl"></div>
  </div>
  </div>
  </div>

  <h1 className="text-3xl md:text-4xl font-bold text-action mb-4">
  {t('pending.title')}
  </h1>
 
  <p className="text-xl text-ink mb-2">
  {t('pending.subtitle')}
  </p>

  <p className="text-lg text-muted font-medium">
  {t('pending.processing')}
  <span className="inline-block w-8 text-left">{dots}</span>
  </p>
  </div>

  {/* Info Box */}
  <div className="bg-wash border-2 border-action/30 rounded-tile p-6 mb-8">
  <div className="flex items-start gap-4">
  <div className="text-3xl">ℹ</div>
  <div className="flex-1">
  <h3 className="font-bold text-ink mb-2">
  {t('pending.infoTitle')}
  </h3>
  <p className="text-sm text-ink">
  {t('pending.infoText')}
  </p>
  </div>
  </div>
  </div>

  {/* Timeline */}
  <div className="text-center mb-8">
  <p className="text-sm text-muted mb-2">
  {t('pending.timeline')}
  </p>
  <p className="text-2xl font-bold text-muted">
  24-48 {t('pending.hours')}
  </p>
  </div>

  {/* Action Buttons */}
  <div className="flex flex-col sm:flex-row gap-4 justify-center">
  <button
  onClick={handleLogout}
  className="px-8 py-3 bg-tile text-ink border-2 border-rule-strong rounded-control font-bold hover:bg-canvas transition-all transform hover:scale-105"
  >
  {t('common.logout')}
  </button>
  </div>

  {/* Contact Info */}
  <div className="mt-8 pt-6 border-t-2 border-rule text-center">
  <p className="text-sm text-muted">
  {t('pending.contactInfo')}
  </p>
  <p className="text-sm text-muted mt-2">
  {t('pending.email')}: <span className="text-muted font-medium">{SUPPORT_EMAIL}</span>
  </p>
  </div>
  </div>

  {/* Footer */}
  <div className="absolute bottom-4 left-0 right-0 text-center text-white text-sm opacity-75">
  © 2025 E-Vuze Healthcare Platform. All rights reserved.
  </div>
  </div>
);
}