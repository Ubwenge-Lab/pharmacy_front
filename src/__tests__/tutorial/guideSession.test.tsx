import React from 'react';
import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { en } from '@/lib/i18n/en';
import { fr } from '@/lib/i18n/fr';
import { rw } from '@/lib/i18n/rw';

jest.mock('react-i18next', () => {
  const d: any = { en: jest.requireActual('@/lib/i18n/en').en };
  return {
    useTranslation: () => ({
      i18n: { language: 'en' },
      t: (key: string) => {
        const v = key.split('.').reduce<any>((o, k) => (o == null ? o : o[k]), d.en);
        return typeof v === 'string' ? v : key;
      },
    }),
  };
});
jest.mock('next/link', () => ({ __esModule: true, default: ({ href, children, ...r }: any) => <a href={href} {...r}>{children}</a> }));
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/brand/BrandMark', () => ({ BrandMark: () => null }));
const mockUser = jest.fn();
jest.mock('@/lib/auth', () => ({ getUserFromToken: () => mockUser() }));

import HowItWorksClient from '@/app/how-it-works/HowItWorksClient';
import { roleHome, roleTrack } from '@/lib/roleHome';

beforeEach(() => {
  mockUser.mockReset();
  window.history.replaceState(null, '', '/how-it-works');
  Element.prototype.scrollIntoView = jest.fn();
});

describe('roleHome / roleTrack', () => {
  const cases: [any, string, string][] = [
    [{ role: 'PATIENT' }, '/patient/dashboard', 'patient'],
    [{ role: 'PHARMACY', pharmacyStatus: 'APPROVED' }, '/pharmacy/dashboard', 'pharmacy'],
    [{ role: 'PHARMACY', pharmacyStatus: 'PENDING' }, '/pending-approval', 'pharmacy'],
    [{ role: 'BRANCH_MANAGER' }, '/branch/dashboard', 'pharmacy'],
    [{ role: 'PHARMACIST' }, '/staff/dashboard', 'pharmacy'],
    [{ role: 'CASHIER' }, '/staff/dashboard', 'pharmacy'],
    [{ role: 'NURSE', hospitalId: 'h1' }, '/hospital/nurse/dashboard', 'hospital'],
    [{ role: 'NURSE' }, '/staff/dashboard', 'pharmacy'],
    [{ role: 'DOCTOR' }, '/hospital/doctor/dashboard', 'hospital'],
    [{ role: 'HOSPITAL_ADMIN', hospitalStatus: 'APPROVED' }, '/hospital/admin/dashboard', 'hospital'],
    [{ role: 'RECEPTIONIST' }, '/hospital/receptionist/dashboard', 'hospital'],
    [{ role: 'SUPER_ADMIN' }, '/super-admin/dashboard', 'admin'],
    [{ role: 'SYSTEM_ADMIN' }, '/system-admin/dashboard', 'admin'],
  ];
  test.each(cases)('%j -> %s, guide %s', (u, home, track) => {
    expect(roleHome(u)).toBe(home);
    expect(roleTrack(u)).toBe(track);
  });
  test('unknown or missing role has no home', () => {
    expect(roleHome(null)).toBeNull();
    expect(roleHome({ role: 'MARTIAN' })).toBeNull();
    expect(roleTrack(null)).toBe('patient');
  });
});

describe('/how-it-works and the session', () => {
  test('the prerendered (server) HTML is the signed-out page even if a session exists', () => {
    mockUser.mockReturnValue({ role: 'PATIENT' });
    const html = renderToString(<HowItWorksClient />);
    expect(html).toContain('Sign in');
    expect(html).not.toContain('Back to my dashboard');
    expect(html).not.toContain('Open app');
  });

  test('signed out in the browser: Sign in and Get started, link back to the home page', () => {
    mockUser.mockReturnValue(null);
    render(<HowItWorksClient />);
    expect(screen.getAllByRole('link', { name: 'Sign in' })[0]).toHaveAttribute('href', '/login');
    expect(screen.getAllByRole('link', { name: en.landing.signUp }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /Open app/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Back to the home page' })).toHaveAttribute('href', '/');
  });

  test('signed-in pharmacist: Open app + Back to my dashboard, pharmacy guide first', () => {
    mockUser.mockReturnValue({ role: 'PHARMACIST' });
    render(<HowItWorksClient />);
    expect(screen.getAllByRole('link', { name: 'Open app' })[0]).toHaveAttribute('href', '/staff/dashboard');
    expect(screen.getByRole('link', { name: /Back to my dashboard/ })).toHaveAttribute('href', '/staff/dashboard');
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Pharmacy' })).toHaveAttribute('aria-selected', 'true');
  });

  test('?track= wins over the role default', () => {
    mockUser.mockReturnValue({ role: 'PHARMACIST' });
    window.history.replaceState(null, '', '/how-it-works?track=hospital');
    render(<HowItWorksClient />);
    expect(screen.getByRole('tab', { name: 'Hospital' })).toHaveAttribute('aria-selected', 'true');
  });

  test('a step link (#step) opens that step for a signed-in patient', () => {
    mockUser.mockReturnValue({ role: 'PATIENT' });
    window.history.replaceState(null, '', '/how-it-works?track=patient#book');
    render(<HowItWorksClient />);
    expect(screen.getByRole('tab', { name: 'Patient' })).toHaveAttribute('aria-selected', 'true');
    expect(document.getElementById('book')).not.toBeNull();
  });

  test('admins land on the text-only admin guide; the other guides stay one link away', () => {
    mockUser.mockReturnValue({ role: 'SYSTEM_ADMIN' });
    render(<HowItWorksClient />);
    expect(screen.getAllByRole('link', { name: 'Open app' })[0]).toHaveAttribute('href', '/system-admin/dashboard');
    expect(screen.getByTestId('admin-guide')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryAllByRole('img')).toHaveLength(0); // no screenshots
    expect(screen.getAllByRole('listitem').filter((li) => li.id.startsWith('admin'))).toHaveLength(4);
    expect(screen.getByRole('link', { name: 'Patient' })).toHaveAttribute('href', '/how-it-works?track=patient');
  });

  test('?track=admin opens the admin guide for anyone; ?track=patient wins for an admin', () => {
    window.history.replaceState(null, '', '/how-it-works?track=admin');
    const a = render(<HowItWorksClient />);
    expect(screen.getByTestId('admin-guide')).toBeInTheDocument();
    a.unmount();
    mockUser.mockReturnValue({ role: 'SUPER_ADMIN' });
    window.history.replaceState(null, '', '/how-it-works?track=patient');
    render(<HowItWorksClient />);
    expect(screen.queryByTestId('admin-guide')).toBeNull();
    expect(screen.getByRole('tab', { name: 'Patient' })).toHaveAttribute('aria-selected', 'true');
  });

  test('a public visitor never sees an Admin tab', () => {
    render(<HowItWorksClient />);
    expect(screen.queryByRole('tab', { name: /admin/i })).toBeNull();
  });
});

describe('strings', () => {
  test('openApp and backToDashboard exist in en, fr, rw', () => {
    for (const d of [en, fr, rw]) {
      expect((d as any).howto.openApp).toBeTruthy();
      expect((d as any).howto.backToDashboard).toBeTruthy();
    }
  });
});
