import { cookieOptions } from '@/lib/cookieOptions';

describe('cookieOptions', () => {
  test('lax, path-scoped, not Secure on http (localhost dev)', () => {
    const o = cookieOptions(7);
    expect(o).toMatchObject({ expires: 7, path: '/', sameSite: 'lax', secure: false });
  });
});
