// frontend/src/app/forgot-password/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { authApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { EnvelopeIcon, ShieldCheckIcon, ClockIcon, MapPinIcon, UserGroupIcon } from '@heroicons/react/24/outline';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!email.trim()) { toast.error(t('form.enterEmail')); return; }
  setLoading(true);
  try {
  await authApi.forgotPassword({ email });
  toast.success(t('forgotPassword.success'));
  router.push(`/reset-password?email=${encodeURIComponent(email)}`);
  } catch (error: unknown) {
  toast.error(getErrorMessage(error));
  } finally { setLoading(false); }
  };

  return (
  <div className="min-h-screen flex relative">
  <div className="absolute top-4 right-4 z-10"><LanguageSwitcher /></div>

  {/* LEFT PANEL */}
  <div className="hidden lg:flex lg:w-5/12 bg-action-press p-10 flex-col justify-between text-white">
  <div>
  <div className="mb-8">
  <h1 className="text-3xl font-bold mb-1">E-Vuze</h1>
  <p className="text-white/70 text-sm">{t('auth.healthcarePlatform')}</p>
  </div>
  <div className="mb-8">
  <h2 className="text-2xl font-bold mb-3">{t('forgotPassword.title')}</h2>
  <p className="text-white/70 text-sm leading-relaxed">
  We'll send a secure reset code to your registered email address.
  </p>
  </div>
  <div className="space-y-4">
  {[
  { icon: MapPinIcon, title: 'Find Nearby Pharmacies', desc: 'Locate pharmacies with real-time availability.' },
  { icon: ClockIcon, title: 'Save Time', desc: 'Check availability before visiting.' },
  { icon: UserGroupIcon, title: 'Connect with Healthcare', desc: 'Bridge patients and pharmacies.' },
  { icon: ShieldCheckIcon, title: 'Secure & Private', desc: 'Enterprise-grade security.' },
  ].map(({ icon: Icon, title, desc }) => (
  <div key={title} className="flex items-start gap-3">
  <Icon className="w-5 h-5 shrink-0 mt-0.5 text-white/70" />
  <div>
  <h3 className="font-semibold text-sm mb-0.5">{title}</h3>
  <p className="text-white/70 text-xs">{desc}</p>
  </div>
  </div>
  ))}
  </div>
  </div>
  <p className="text-white/70 text-xs">© 2026 E-Vuze Healthcare Platform. All rights reserved.</p>
  </div>

  {/* RIGHT PANEL */}
  <div className="w-full lg:w-7/12 flex items-center justify-center bg-canvas p-8">
  <div className="w-full max-w-md">
  <div className="w-14 h-14 bg-wash rounded-tile flex items-center justify-center mb-6">
  <EnvelopeIcon className="w-7 h-7 text-action" />
  </div>

  <h2 className="text-2xl font-bold text-ink mb-1">{t('forgotPassword.title')}</h2>
  <p className="text-muted text-sm mb-8">{t('forgotPassword.infoText')}</p>

  <form onSubmit={handleSubmit} className="space-y-5">
  <div>
  <label className="block text-xs font-semibold text-ink mb-1">{t('auth.email')}</label>
  <div className="relative">
  <EnvelopeIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
  placeholder="you@example.com"
  className="w-full pl-10 pr-4 py-2.5 border-2 border-rule-strong rounded-lg focus:ring-2 focus:ring-action/30 focus:border-action/30 outline-none text-sm transition-all" />
  </div>
  </div>

  <button type="submit" disabled={loading}
  className="w-full bg-wash hover:bg-wash text-white py-3 rounded-lg font-semibold text-sm transition-all shadow-md disabled:opacity-50 flex items-center justify-center gap-2">
  {loading
  ? <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> Sending...</>
  : t('forgotPassword.sendCode')}
  </button>
  </form>

  <div className="mt-6 text-center">
  <Link href="/login" className="text-sm text-action font-semibold hover:underline">
  ← {t('forgotPassword.backToLogin')}
  </Link>
  </div>

  <div className="mt-8 p-4 bg-wash border border-action/30 rounded-lg">
  <p className="text-xs text-action">
  Check your spam folder if you don't see the email within a few minutes.
  </p>
  </div>
  </div>
  </div>
  </div>
);
}