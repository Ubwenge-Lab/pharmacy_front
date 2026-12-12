// frontend/src/app/branch/change-password/page.tsx

'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { useAuth } from '@/context/AuthContext';

export default function BranchChangePasswordPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { updateUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [showPass, setShowPass] = useState({
  current: false,
  new: false,
  confirm: false,
  });
  const [form, setForm] = useState({
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
  });

  const toggle = (field: keyof typeof showPass) =>
  setShowPass(prev => ({ ...prev, [field]: !prev[field] }));

  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[\d@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (form.newPassword.length < 8) {
  toast.error(t('form.passwordTooShort'));
  return;
  }
  if (!passwordRegex.test(form.newPassword)) {
  toast.error('Password must contain uppercase, lowercase, and a number or special character (@$!%*?&#)');
  return;
  }
  if (form.newPassword !== form.confirmPassword) {
  toast.error(t('form.passwordsDoNotMatch'));
  return;
  }
  setLoading(true);
  try {
  await api.put('/auth/change-password', {
  currentPassword: form.currentPassword,
  newPassword: form.newPassword,
  confirmPassword: form.confirmPassword,
  });
  updateUser({ requiresPasswordChange: false });
  toast.success(t('form.passwordChanged'));
  router.push('/branch/dashboard');
  } catch (error: unknown) {
  toast.error(getErrorMessage(error));
  } finally {
  setLoading(false);
  }
  };

  return (
  <div className="flex items-start justify-center min-h-[calc(100vh-80px)] bg-canvas p-6">
  <div className="w-full max-w-xl bg-tile rounded-tile shadow-sm border border-rule p-10 mt-8">

  {/* Security Setup badge */}
  <div className="mb-5">
  <span className="inline-block px-4 py-1.5 rounded-full border border-[var(--color-action)] text-[var(--color-action)] text-xs font-semibold tracking-wide uppercase">
  Security Setup
  </span>
  </div>

  {/* Heading */}
  <span className="inline-block px-3 py-1 text-xs font-bold text-[var(--color-action)] bg-[#EBF4FF] rounded-full mb-4 tracking-wider uppercase">Security Setup</span>
  <h1 className="text-4xl font-extrabold text-[var(--color-action-press)] mb-3">
  Change Password
  </h1>
  <p className="text-muted text-sm mb-8">
  Please update your password to secure your branch manager account.
  </p>

  <form onSubmit={handleSubmit} className="space-y-6">

  {/* Current Password */}
  <div>
  <label className="block text-sm font-semibold text-[var(--color-action-press)] mb-2">
  Current Password
  </label>
  <div className="relative">
  <input
  type={showPass.current ? 'text' : 'password'}
  required
  value={form.currentPassword}
  onChange={e =>
  setForm(p => ({ ...p, currentPassword: e.target.value }))
  }
  placeholder="Enter current password"
  className="w-full px-4 py-3.5 pr-11 border border-rule rounded-control text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--color-action-press)]/30 focus:border-[var(--color-action-press)] transition"
  />
  <button
  type="button"
  onClick={() => toggle('current')}
  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-muted transition"
  >
  {showPass.current ? (
  <EyeSlashIcon className="w-5 h-5" />
  ) : (
  <EyeIcon className="w-5 h-5" />
  )}
  </button>
  </div>
  </div>

  {/* New Password */}
  <div>
  <label className="block text-sm font-semibold text-[var(--color-action-press)] mb-2">
  New Password
  </label>
  <div className="relative">
  <input
  type={showPass.new ? 'text' : 'password'}
  required
  value={form.newPassword}
  onChange={e =>
  setForm(p => ({ ...p, newPassword: e.target.value }))
  }
  placeholder="Min 8 chars, uppercase, number, special char"
  className="w-full px-4 py-3.5 pr-11 border border-rule rounded-control text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--color-action-press)]/30 focus:border-[var(--color-action-press)] transition"
  />
  <button
  type="button"
  onClick={() => toggle('new')}
  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-muted transition"
  >
  {showPass.new ? (
  <EyeSlashIcon className="w-5 h-5" />
  ) : (
  <EyeIcon className="w-5 h-5" />
  )}
  </button>
  </div>
  </div>

  <p className="text-xs text-muted -mt-4">
  8+ characters with uppercase, lowercase, and a number or special character (@$!%*?&#)
  </p>

  {/* Confirm New Password */}
  <div>
  <label className="block text-sm font-semibold text-[var(--color-action-press)] mb-2">
  Confirm New Password
  </label>
  <div className="relative">
  <input
  type={showPass.confirm ? 'text' : 'password'}
  required
  value={form.confirmPassword}
  onChange={e =>
  setForm(p => ({ ...p, confirmPassword: e.target.value }))
  }
  placeholder="Confirm your new password"
  className="w-full px-4 py-3.5 pr-11 border border-rule rounded-control text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[var(--color-action-press)]/30 focus:border-[var(--color-action-press)] transition"
  />
  <button
  type="button"
  onClick={() => toggle('confirm')}
  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-muted transition"
  >
  {showPass.confirm ? (
  <EyeSlashIcon className="w-5 h-5" />
  ) : (
  <EyeIcon className="w-5 h-5" />
  )}
  </button>
  </div>
  </div>

  {/* Submit */}
  <button
  type="submit"
  disabled={loading}
  className="w-full bg-[var(--color-action)] hover:bg-[var(--color-action-press)] disabled:opacity-50 text-white font-semibold py-4 rounded-control transition-colors text-sm flex items-center justify-center gap-2 mt-2"
  >
  {loading ? (
  <>
  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
  {t('branch.saving')}
  </>
  ) : (
 'Update Password'
  )}
  </button>
  </form>
  </div>
  </div>
  );
}
