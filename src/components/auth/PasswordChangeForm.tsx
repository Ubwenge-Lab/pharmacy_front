'use client';

import { useState } from 'react';
import { EyeIcon, EyeSlashIcon, CheckIcon } from '@heroicons/react/24/outline';
import { authApi } from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import {
  passwordChecks,
  passwordErrors,
  passwordFormValid,
  type PasswordFormValues,
} from '@/lib/passwordRules';

/**
 * The change-password form shared by the pharmacy branch, staff and receptionist
 * screens. Same fields and button as the auth card, with the rules shown live and
 * a problem named under the field it belongs to, not only in a toast.
 */
export default function PasswordChangeForm({
  submitLabel,
  currentLabel,
  onDone,
  onCancel,
  quiet = false,
}: {
  submitLabel: string;
  currentLabel?: string;
  onDone: () => void;
  onCancel?: () => void;
  /** Skip the success toast (the caller shows its own message, for example on the sign-in screen). */
  quiet?: boolean;
}) {
  const { t } = useTranslation();
  const [values, setValues] = useState<PasswordFormValues>({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [touched, setTouched] = useState<Partial<Record<keyof PasswordFormValues, boolean>>>({});
  const [show, setShow] = useState({ current: false, next: false });
  const [loading, setLoading] = useState(false);

  const errors = passwordErrors(values, touched);
  const checks = passwordChecks(values.newPassword);
  const valid = passwordFormValid(values);

  const set = (key: keyof PasswordFormValues) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));
  const blur = (key: keyof PasswordFormValues) => () => setTouched((t) => ({ ...t, [key]: true }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ currentPassword: true, newPassword: true, confirmPassword: true });
    if (!valid) return;
    setLoading(true);
    try {
      await authApi.changePassword(values);
      if (!quiet) toast.success(t('authC.pwChanged', 'Password changed. Your other devices have been signed out.'));
      onDone();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  const err = (id: string, text?: string) =>
    text ? <p id={id} role="alert" className="mt-1 text-[12px] text-alert">{text}</p> : null;

  return (
    <form onSubmit={submit} noValidate>
      <div className="auth-field">
        <div className="auth-lab"><label htmlFor="pc-current">{currentLabel ?? t('authC.currentPw', 'Current password')}</label></div>
        <div className="auth-input-wrap">
          <input
            id="pc-current"
            className="auth-input has-icon"
            type={show.current ? 'text' : 'password'}
            autoComplete="current-password"
            value={values.currentPassword}
            onChange={set('currentPassword')}
            onBlur={blur('currentPassword')}
            aria-invalid={!!errors.currentPassword}
            aria-describedby={errors.currentPassword ? 'pc-current-err' : undefined}
          />
          <button type="button" className="auth-eye" onClick={() => setShow((s) => ({ ...s, current: !s.current }))} aria-label={show.current ? t('authC.hidePw', 'Hide password') : t('authC.showPw', 'Show password')}>
            {show.current ? <EyeSlashIcon className="h-4 w-4" aria-hidden /> : <EyeIcon className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        {err('pc-current-err', errors.currentPassword)}
      </div>

      <div className="auth-field">
        <div className="auth-lab"><label htmlFor="pc-new">{t('authC.newPw', 'New password')}</label></div>
        <div className="auth-input-wrap">
          <input
            id="pc-new"
            className="auth-input has-icon"
            type={show.next ? 'text' : 'password'}
            autoComplete="new-password"
            value={values.newPassword}
            onChange={set('newPassword')}
            onBlur={blur('newPassword')}
            aria-invalid={!!errors.newPassword}
            aria-describedby={errors.newPassword ? 'pc-new-err pc-rules' : 'pc-rules'}
          />
          <button type="button" className="auth-eye" onClick={() => setShow((s) => ({ ...s, next: !s.next }))} aria-label={show.next ? t('authC.hidePw', 'Hide password') : t('authC.showPw', 'Show password')}>
            {show.next ? <EyeSlashIcon className="h-4 w-4" aria-hidden /> : <EyeIcon className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        {err('pc-new-err', errors.newPassword)}
        <ul id="pc-rules" className="mt-1.5 space-y-0.5">
          {checks.map((c) => (
            <li key={c.key} className={`flex items-center gap-1.5 text-[12px] ${c.ok ? 'text-action' : 'text-muted'}`}>
              <span className={`grid h-3 w-3 place-items-center rounded-full border ${c.ok ? 'border-action bg-action text-white' : 'border-rule'}`} aria-hidden>
                {c.ok && <CheckIcon className="h-2 w-2" strokeWidth={3} />}
              </span>
              {c.label}
              <span className="sr-only">{c.ok ? t('authC.metSr', ' (met)') : t('authC.notMetSr', ' (not met)')}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="auth-field">
        <div className="auth-lab"><label htmlFor="pc-confirm">{t('authC.confirmNewPw', 'Confirm new password')}</label></div>
        <input
          id="pc-confirm"
          className="auth-input"
          type={show.next ? 'text' : 'password'}
          autoComplete="new-password"
          value={values.confirmPassword}
          onChange={set('confirmPassword')}
          onBlur={blur('confirmPassword')}
          aria-invalid={!!errors.confirmPassword}
          aria-describedby={errors.confirmPassword ? 'pc-confirm-err' : undefined}
        />
        {err('pc-confirm-err', errors.confirmPassword)}
      </div>

      <button type="submit" className="auth-btn" disabled={loading} style={{ height: 40 }}>
        {loading ? t('authC.saving', 'Saving...') : submitLabel}
      </button>
      {onCancel && (
        <button type="button" className="auth-btn is-ghost" style={{ marginTop: 8, height: 40 }} onClick={onCancel}>
          {t('common.cancel', 'Cancel')}
        </button>
      )}
    </form>
  );
}
