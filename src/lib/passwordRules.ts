import { tr } from '@/lib/tr';
/**
 * The password rule the API enforces on change-password: 8+ characters with an
 * uppercase letter, a lowercase letter and a number or one of @$!%*?&#.
 */
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[\d@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;

export interface PasswordCheck {
  key: 'length' | 'upper' | 'lower' | 'numSym';
  ok: boolean;
  label: string;
}

export function passwordChecks(password: string): PasswordCheck[] {
  return [
    { key: 'length', ok: password.length >= 8, label: tr('pwRules.len', '8 or more characters') },
    { key: 'upper', ok: /[A-Z]/.test(password), label: tr('pwRules.upper', 'One uppercase letter') },
    { key: 'lower', ok: /[a-z]/.test(password), label: tr('pwRules.lower', 'One lowercase letter') },
    { key: 'numSym', ok: /[\d@$!%*?&#]/.test(password), label: tr('pwRules.numSym', 'A number or one of @$!%*?&#') },
  ];
}

export interface PasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

/** Field-level problems, only for fields the user has already touched. */
export function passwordErrors(values: PasswordFormValues, touched: Partial<Record<keyof PasswordFormValues, boolean>>) {
  const errors: Partial<Record<keyof PasswordFormValues, string>> = {};
  if (touched.currentPassword && !values.currentPassword) errors.currentPassword = tr('pwRules.enterCurrent', 'Enter your current password.');
  if (touched.newPassword) {
    if (!values.newPassword) errors.newPassword = tr('pwRules.enterNew', 'Enter a new password.');
    else if (!PASSWORD_REGEX.test(values.newPassword)) errors.newPassword = tr('pwRules.notEveryRule', 'Does not meet every rule below yet.');
    else if (values.currentPassword && values.newPassword === values.currentPassword) errors.newPassword = tr('pwRules.notUsed', 'Choose a password you have not used here.');
  }
  if (touched.confirmPassword && values.confirmPassword !== values.newPassword) errors.confirmPassword = tr('pwRules.noMatch', 'The two passwords do not match.');
  return errors;
}

export function passwordFormValid(values: PasswordFormValues) {
  return (
    !!values.currentPassword &&
    PASSWORD_REGEX.test(values.newPassword) &&
    values.newPassword !== values.currentPassword &&
    values.confirmPassword === values.newPassword
  );
}
