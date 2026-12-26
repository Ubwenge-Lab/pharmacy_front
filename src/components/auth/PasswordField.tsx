// src/components/auth/PasswordField.tsx
'use client';

import { useId, useState } from 'react';
import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline';
import { passwordStrength } from '@/lib/passwordStrength';
import { useTranslation } from 'react-i18next';

interface PasswordFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete?: 'new-password' | 'current-password';
  /** Show the strength meter and hint under the field (sign-up, reset). */
  meter?: boolean;
  /** Message shown under the field once the user has left it. */
  error?: string | null;
  required?: boolean;
  autoFocus?: boolean;
  onBlur?: () => void;
  action?: React.ReactNode;
}

/**
 * Password input for every auth screen: show/hide toggle, optional strength
 * meter, inline error. The toggle is a real button with an accessible name so
 * keyboard and screen-reader users get the same affordance.
 */
export default function PasswordField({
  label,
  value,
  onChange,
  autoComplete = 'new-password',
  meter = false,
  error,
  required,
  autoFocus,
  onBlur,
  action,
}: PasswordFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const [shown, setShown] = useState(false);
  const strength = passwordStrength(value);

  return (
    <div className="auth-field">
      <div className="auth-lab">
        <label htmlFor={id}>{label}</label>
        {action}
      </div>
      <div className="auth-input-wrap">
        <input
          id={id}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          required={required}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : meter ? `${id}-meter` : undefined}
          className="auth-input has-icon"
        />
        <button
          type="button"
          onClick={() => setShown((current) => !current)}
          aria-label={shown ? t('authC.hidePw', 'Hide password') : t('authC.showPw', 'Show password')}
          aria-pressed={shown}
          className="auth-eye"
        >
          {shown ? <EyeSlashIcon className="h-4 w-4" aria-hidden /> : <EyeIcon className="h-4 w-4" aria-hidden />}
        </button>
      </div>
      {meter && value.length > 0 && (
        <div id={`${id}-meter`}>
          <div className="auth-meter" aria-hidden>
            {[1, 2, 3, 4].map((step) => (
              <i key={step} className={strength.score >= step ? `on${strength.score >= 4 ? 3 : strength.score >= 3 ? 2 : 1}` : undefined} />
            ))}
          </div>
          <p className="auth-meter-label">{strength.hint}</p>
        </div>
      )}
      {error && (
        <p id={`${id}-err`} role="alert" className="auth-fieldmsg">
          {error}
        </p>
      )}
    </div>
  );
}
