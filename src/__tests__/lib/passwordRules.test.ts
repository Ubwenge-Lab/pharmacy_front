import { PASSWORD_REGEX, passwordChecks, passwordErrors, passwordFormValid } from '@/lib/passwordRules';

describe('password rules', () => {
  it('accepts the shape the API accepts and rejects the rest', () => {
    expect(PASSWORD_REGEX.test('Test@1234')).toBe(true);
    expect(PASSWORD_REGEX.test('short1A')).toBe(false);
    expect(PASSWORD_REGEX.test('alllowercase1')).toBe(false);
    expect(PASSWORD_REGEX.test('ALLUPPERCASE1')).toBe(false);
    expect(PASSWORD_REGEX.test('NoDigitsHere')).toBe(false);
  });

  it('reports each rule separately for the live checklist', () => {
    const byKey = Object.fromEntries(passwordChecks('abcdefgh').map((c) => [c.key, c.ok]));
    expect(byKey).toEqual({ length: true, upper: false, lower: true, numSym: false });
  });

  it('names a problem only for fields the user has touched', () => {
    const values = { currentPassword: '', newPassword: 'weak', confirmPassword: 'other' };
    expect(passwordErrors(values, {})).toEqual({});
    const errs = passwordErrors(values, { currentPassword: true, newPassword: true, confirmPassword: true });
    expect(errs.currentPassword).toBeTruthy();
    expect(errs.newPassword).toBeTruthy();
    expect(errs.confirmPassword).toBeTruthy();
  });

  it('refuses re-using the current password and mismatched confirmation', () => {
    expect(passwordErrors({ currentPassword: 'Test@1234', newPassword: 'Test@1234', confirmPassword: 'Test@1234' }, { newPassword: true }).newPassword).toMatch(/not used/);
    expect(passwordFormValid({ currentPassword: 'Test@1234', newPassword: 'Test@12345', confirmPassword: 'Test@12345' })).toBe(true);
    expect(passwordFormValid({ currentPassword: 'Test@1234', newPassword: 'Test@12345', confirmPassword: 'Test@1234' })).toBe(false);
  });
});
