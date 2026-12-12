'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  EnvelopeIcon,
  LockClosedIcon,
  EyeIcon,
  EyeSlashIcon,
} from '@heroicons/react/24/outline';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';

export default function LoginForm() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setLoading(true);
  try {
  await login(email, password);
  } catch {
  // Error handled in AuthContext
  } finally {
  setLoading(false);
  }
  };

  return (
  <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-canvas relative">
  {/* Language Switcher */}
  <div className="absolute top-6 right-6 z-10">
  <LanguageSwitcher />
  </div>

  <div className="w-full max-w-md">
  <div className="text-center mb-8">
  <h2 className="text-4xl font-bold text-ink mb-2">{t('auth.welcomeBack')}</h2>
  <p className="text-muted text-lg">{t('auth.loginSubtitle')}</p>
  </div>

  <form onSubmit={handleSubmit} className="space-y-6">
  <div>
  <label htmlFor="email" className="block text-sm font-semibold text-ink mb-2">
  {t('auth.email')}
  </label>
  <div className="relative">
  <EnvelopeIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
  <input
  id="email"
  type="email"
  value={email}
  onChange={(e) => setEmail(e.target.value)}
  required
  className="w-full pl-12 pr-4 py-3.5 border-2 border-rule-strong rounded-lg focus:ring-2 focus:ring-action/30 focus:border-action/30 outline-none transition-all text-ink"
  placeholder="you@example.com"
  />
  </div>
  </div>

  <div>
  <label htmlFor="password" className="block text-sm font-semibold text-ink mb-2">
  {t('auth.password')}
  </label>
  <div className="relative">
  <LockClosedIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted" />
  <input
  id="password"
  type={showPassword ? 'text' : 'password'}
  value={password}
  onChange={(e) => setPassword(e.target.value)}
  required
  className="w-full pl-12 pr-12 py-3.5 border-2 border-rule-strong rounded-lg focus:ring-2 focus:ring-action/30 focus:border-action/30 outline-none transition-all text-ink"
  placeholder="••••••••"
  />
  <button
  type="button"
  onClick={() => setShowPassword(!showPassword)}
  aria-label={showPassword ? 'Hide password' : 'Show password'}
  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted hover:text-muted"
  >
  {showPassword ? <EyeSlashIcon className="w-5 h-5" /> : <EyeIcon className="w-5 h-5" />}
  </button>
  </div>
  </div>

  <div className="text-right">
  <Link
  href="/forgot-password"
  className="text-sm text-action hover:text-action font-medium hover:underline"
  >
  {t('auth.forgotPassword')}
  </Link>
  </div>

  <button
  type="submit"
  disabled={loading}
  className="w-full bg-action hover:bg-action-press text-white py-4 rounded-control font-semibold transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
  >
  {loading ? (
  <div className="flex items-center justify-center gap-2">
  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
  <span>{t('auth.loading')}</span>
  </div>
  ) : (
  t('auth.login')
  )}
  </button>
  </form>

  <div className="my-6 flex items-center gap-4">
  <div className="flex-1 h-px bg-rule" />
  <span className="text-sm text-muted">{t('auth.or')}</span>
  <div className="flex-1 h-px bg-rule" />
  </div>

  <div className="text-center">
  <p className="text-muted">
  {t('auth.noAccount')}{' '}
  <Link href="/signup" className="text-action hover:text-action font-semibold hover:underline">
  {t('auth.signUp')}
  </Link>
  </p>
  </div>
  </div>

  {/* Footer (mobile only) */}
  <div className="lg:hidden fixed bottom-4 left-0 right-0 text-center text-muted text-sm px-4">
  {t('signup.copyrightYear')}
  </div>
  </div>
  );
}
