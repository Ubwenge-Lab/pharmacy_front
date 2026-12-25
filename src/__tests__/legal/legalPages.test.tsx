import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react';

jest.mock('react-i18next', () => {
  const { en } = jest.requireActual('@/lib/i18n/en');
  const get = (key: string) => key.split('.').reduce<any>((o, k) => (o == null ? o : o[k]), en);
  return {
    useTranslation: () => ({
      i18n: { language: 'en', changeLanguage: jest.fn() },
      t: (key: string) => (typeof get(key) === 'string' ? get(key) : key),
    }),
  };
});
jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));

import PrivacyPage from '@/app/privacy/page';
import TermsPage from '@/app/terms/page';
import AuthShell from '@/components/auth/AuthShell';

const BANNER = 'Draft for owner review - effective date to be set before publishing';

describe('/privacy', () => {
  it('renders without any auth provider, with the draft banner and key sections', () => {
    render(<PrivacyPage />);
    expect(screen.getByTestId('draft-banner')).toHaveTextContent(BANNER);
    expect(screen.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeInTheDocument();
    for (const h of ['Who we are', 'What we collect', 'Why we use it', 'Who sees your information', 'Where it is stored', 'How long we keep it', 'Your rights and choices', 'How we protect it', 'Children', 'Changes to this policy', 'Contact']) {
      expect(screen.getByRole('heading', { level: 2, name: new RegExp(`^\\d+\\. ${h}`) })).toBeInTheDocument();
    }
    expect(screen.getAllByText('[contact email]').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/to be confirmed by owner/).length).toBeGreaterThan(0);
    expect(screen.getByText(/translation pending/)).toBeInTheDocument();
  });

  it('does not claim a hosting country', () => {
    const { container } = render(<PrivacyPage />);
    expect(container.textContent).not.toMatch(/stored in (Rwanda|the EU|Europe|the United States|Singapore)/i);
  });

  it('has footer links to privacy and terms', () => {
    render(<PrivacyPage />);
    expect(screen.getAllByRole('link', { name: 'Privacy policy' }).some((a) => a.getAttribute('href') === '/privacy')).toBe(true);
    expect(screen.getAllByRole('link', { name: 'Terms of use' }).some((a) => a.getAttribute('href') === '/terms')).toBe(true);
  });
});

describe('/terms', () => {
  it('renders as a clearly marked draft', () => {
    render(<TermsPage />);
    expect(screen.getByTestId('draft-banner')).toHaveTextContent(BANNER);
    expect(screen.getByRole('heading', { level: 1, name: 'Terms of use' })).toBeInTheDocument();
  });
});

describe('footer links', () => {
  it('auth shell (login/signup) links to privacy and terms', () => {
    render(<AuthShell kicker="k" headline="h"><div /></AuthShell>);
    expect(screen.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
    expect(screen.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
  });

  it('shared landing footer (also used by the legal pages) links to privacy and terms', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/components/landing/SiteChrome.tsx'), 'utf8');
    expect(src).toContain('href="/privacy"');
    expect(src).toContain('href="/terms"');
  });
});

describe('access', () => {
  it('middleware matcher does not cover the legal pages', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/middleware.tsx'), 'utf8');
    expect(src).not.toMatch(/\/privacy|\/terms/);
    const matcher = src.slice(src.indexOf('matcher'));
    expect(matcher).not.toMatch(/'\/(:path\*|\(\.\*\))/);
  });

  it('robots allows the legal pages', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const robots = require('@/app/robots').default;
    const rule = robots().rules[0];
    expect(rule.allow).toContain('/privacy');
    expect(rule.allow).toContain('/terms');
    expect(rule.disallow).not.toContain('/privacy');
  });
});
