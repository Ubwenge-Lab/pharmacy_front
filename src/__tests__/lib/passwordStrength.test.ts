import { passwordStrength } from '@/lib/passwordStrength';

describe('passwordStrength', () => {
  it('asks for 8 characters when empty or short', () => {
    expect(passwordStrength('').score).toBe(0);
    const short = passwordStrength('Ab1!');
    expect(short.score).toBe(1);
    expect(short.hint).toContain('4/8');
  });

  it('rates single-class passwords as weak or fair', () => {
    expect(passwordStrength('aaaaaaaa').label).toBe('Weak');
    expect(passwordStrength('12345678').label).toBe('Fair');
  });

  it('rates mixed passwords good, and long mixed passwords strong', () => {
    expect(passwordStrength('Abcdefg1').label).toBe('Good');
    expect(passwordStrength('Test@1234').label).toBe('Strong');
  });
});
