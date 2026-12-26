import { tr } from '@/lib/tr';
// src/lib/passwordStrength.ts

export interface PasswordStrength {
  /** 0 (empty) to 4 (strong). */
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  /** One concrete next step, never a lecture. */
  hint: string;
}

/**
 * Cheap, honest strength read for the sign-up and reset screens. The server
 * decides what is acceptable (8+ characters); this only guides the user.
 */
export function passwordStrength(value: string): PasswordStrength {
  if (!value) return { score: 0, label: 'Too short', hint: tr('pwStrength.min8', 'Use at least 8 characters.') };
  if (value.length < 8) return { score: 1, label: 'Too short', hint: tr('pwStrength.min8n', 'Use at least 8 characters ({{n}}/8).', { n: value.length }) };

  const hasUpper = /[A-Z]/.test(value);
  const hasLower = /[a-z]/.test(value);
  const hasDigit = /\d/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);
  const variety = [hasUpper && hasLower, hasDigit, hasSymbol].filter(Boolean).length;
  const long = value.length >= 12;

  if (variety === 0) return { score: 2, label: 'Weak', hint: tr('pwStrength.mix', 'Mix upper and lower case and add a number.') };
  if (variety === 1 && !long) return { score: 2, label: 'Fair', hint: hasDigit ? tr('pwStrength.addCase', 'Add upper and lower case letters.') : tr('pwStrength.addNumSym', 'Add a number or symbol.') };
  if (variety >= 3 || (variety === 2 && long)) return { score: 4, label: 'Strong', hint: tr('pwStrength.strong', 'Strong password.') };
  return { score: 3, label: 'Good', hint: long ? tr('pwStrength.goodSymbol', 'Good. Add a symbol to make it stronger.') : tr('pwStrength.goodLonger', 'Good. A longer password is stronger.') };
}
