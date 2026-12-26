/** @jest-environment node */
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';
import {
  applicantVerificationHref,
  isApplicantVerificationPath,
  mayViewVerificationWhileUnderReview,
} from '@/lib/applicantAccess';

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const tok = (claims: object) => `${b64({ alg: 'none' })}.${b64(claims)}.x`;
const run = (path: string, claims: object) => {
  const r = new NextRequest(new URL(path, 'https://evuze.test'));
  r.cookies.set('accessToken', tok(claims));
  const res = middleware(r);
  const loc = res.headers.get('location');
  return loc ? new URL(loc).pathname : 'ALLOW';
};

describe('middleware gating matrix for applicants', () => {
  const pharm = (s: string) => ({ role: 'PHARMACY', pharmacyStatus: s });
  test.each([
    ['PENDING', '/pharmacy/verification', 'ALLOW'],
    ['REJECTED', '/pharmacy/verification', 'ALLOW'],
    ['APPROVED', '/pharmacy/verification', 'ALLOW'],
    ['PENDING', '/pharmacy/dashboard', '/pending-approval'],
    ['PENDING', '/pharmacy/orders', '/pending-approval'],
    ['PENDING', '/pharmacy/verification/evil', '/pending-approval'],
    ['REJECTED', '/pharmacy/dashboard', '/pharmacy-rejected'],
    ['REJECTED', '/pharmacy/inventory', '/pharmacy-rejected'],
    ['APPROVED', '/pharmacy/dashboard', 'ALLOW'],
  ])('pharmacy %s on %s -> %s', (status, path, expected) => {
    expect(run(path, pharm(status))).toBe(expected);
  });

  test.each([
    ['PENDING', '/hospital/admin/verification', 'ALLOW'],
    ['PENDING', '/hospital/admin/dashboard', '/pending-approval'],
    ['PENDING', '/hospital/admin/finance', '/pending-approval'],
    ['APPROVED', '/hospital/admin/dashboard', 'ALLOW'],
    ['APPROVED', '/hospital/admin/verification', 'ALLOW'],
  ])('hospital admin %s on %s -> %s', (status, path, expected) => {
    expect(run(path, { role: 'HOSPITAL_ADMIN', status })).toBe(expected);
  });

  test('a pharmacy applicant cannot use the hospital or branch verification pages', () => {
    expect(run('/hospital/admin/verification', pharm('PENDING'))).toBe('/');
    expect(run('/branch/verification', pharm('PENDING'))).toBe('/');
  });

  test('signed-out visitors never reach a verification page', () => {
    const r = new NextRequest(new URL('/pharmacy/verification', 'https://evuze.test'));
    expect(new URL(middleware(r).headers.get('location')!).pathname).toBe('/');
  });
});

describe('applicant helpers', () => {
  test('href per role and status', () => {
    expect(applicantVerificationHref({ role: 'PHARMACY', pharmacyStatus: 'PENDING' })).toBe('/pharmacy/verification');
    expect(applicantVerificationHref({ role: 'PHARMACY', pharmacyStatus: 'REJECTED' })).toBe('/pharmacy/verification');
    expect(applicantVerificationHref({ role: 'PHARMACY', pharmacyStatus: 'APPROVED' })).toBeNull();
    expect(applicantVerificationHref({ role: 'HOSPITAL_ADMIN', hospitalStatus: 'PENDING' })).toBe('/hospital/admin/verification');
    expect(applicantVerificationHref({ role: 'HOSPITAL_ADMIN', hospitalStatus: 'APPROVED' })).toBeNull();
    expect(applicantVerificationHref({ role: 'BRANCH_MANAGER', branchStatus: 'INVITED' })).toBe('/branch/verification');
    expect(applicantVerificationHref({ role: 'BRANCH_MANAGER', branchStatus: 'PENDING' })).toBe('/branch/verification');
    expect(applicantVerificationHref({ role: 'BRANCH_MANAGER', branchStatus: 'APPROVED' })).toBeNull();
    expect(applicantVerificationHref({ role: 'CASHIER', branchStatus: 'PENDING' })).toBeNull();
    expect(applicantVerificationHref(null)).toBeNull();
  });

  test('only the applicant\'s own verification path opens', () => {
    const u = { role: 'PHARMACY', pharmacyStatus: 'PENDING' };
    expect(mayViewVerificationWhileUnderReview(u, '/pharmacy/verification')).toBe(true);
    expect(mayViewVerificationWhileUnderReview(u, '/pharmacy/verification/')).toBe(true);
    expect(mayViewVerificationWhileUnderReview(u, '/pharmacy/dashboard')).toBe(false);
    expect(mayViewVerificationWhileUnderReview(u, '/branch/verification')).toBe(false);
    expect(isApplicantVerificationPath('/pharmacy/verification')).toBe(true);
    expect(isApplicantVerificationPath('/pharmacy/orders')).toBe(false);
  });
});
