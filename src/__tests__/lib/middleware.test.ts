/** @jest-environment node */
import { NextRequest } from 'next/server';
import { middleware, config } from '@/middleware';

const req = (path: string, cookies: Record<string, string> = {}) => {
  const r = new NextRequest(new URL(path, 'https://evuze.test'));
  for (const [k, v] of Object.entries(cookies)) r.cookies.set(k, v);
  return r;
};

describe('middleware: guest browse stays public, accounts stay private', () => {
  test.each(['/patient/dashboard', '/patient/find', '/patient/orders', '/pharmacy/dashboard', '/branch/dashboard', '/staff/dashboard', '/super-admin/dashboard', '/system-admin/dashboard'])(
    'signed-out %s redirects to /',
    (path) => {
      const res = middleware(req(path));
      expect(res.status).toBe(307);
      expect(new URL(res.headers.get('location')!).pathname).toBe('/');
    },
  );

  test('signed-out /patient/* still redirects when the patient flag/dev cookie is set', () => {
    const res = middleware(req('/patient/dashboard', { dev_mode: 'true' }));
    expect(new URL(res.headers.get('location')!).pathname).toBe('/');
  });

  test.each(['/find', '/find/branch/abc', '/'])('%s is not intercepted', (path) => {
    const res = middleware(req(path));
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  test('/find is not in the matcher (auth middleware never runs there)', () => {
    expect(config.matcher.some((m) => m.startsWith('/find'))).toBe(false);
    expect(config.matcher).toContain('/patient/:path*');
  });

  test('/system-admin is covered by the matcher and gated by role', () => {
    expect(config.matcher).toContain('/system-admin/:path*');
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const tok = (role: string) => `${b64({ alg: 'none' })}.${b64({ role })}.x`;
    const wrong = middleware(req('/system-admin/users', { accessToken: tok('PATIENT') }));
    expect(new URL(wrong.headers.get('location')!).pathname).toBe('/');
    const ok = middleware(req('/system-admin/users', { accessToken: tok('SYSTEM_ADMIN') }));
    expect(ok.headers.get('location')).toBeNull();
  });
});
