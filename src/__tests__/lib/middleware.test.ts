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

describe('middleware: patient features flag (on by default, kill switch)', () => {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const patient = `${b64({ alg: 'none' })}.${b64({ role: 'PATIENT' })}.x`;
  const original = process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES;
  afterEach(() => {
    if (original === undefined) delete process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES;
    else process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES = original;
  });

  test.each([undefined, '', 'true', 'TRUE', '1', 'anything'])('flag %p lets a patient into /patient/dashboard', (v) => {
    if (v === undefined) delete process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES;
    else process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES = v;
    const res = middleware(req('/patient/dashboard', { accessToken: patient }));
    expect(res.headers.get('location')).toBeNull();
    expect(res.headers.get('x-middleware-next')).toBe('1');
  });

  test.each(['false', 'FALSE', ' false '])('flag %p redirects /patient/* to /', (v) => {
    process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES = v;
    const res = middleware(req('/patient/dashboard', { accessToken: patient }));
    expect(new URL(res.headers.get('location')!).pathname).toBe('/');
  });

  test('a non-patient is still sent away even with the flag on', () => {
    delete process.env.NEXT_PUBLIC_ENABLE_PATIENT_FEATURES;
    const doc = `${b64({ alg: 'none' })}.${b64({ role: 'DOCTOR' })}.x`;
    const res = middleware(req('/patient/dashboard', { accessToken: doc }));
    expect(new URL(res.headers.get('location')!).pathname).toBe('/');
  });
});
