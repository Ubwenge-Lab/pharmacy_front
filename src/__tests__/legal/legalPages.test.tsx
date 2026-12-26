import React from 'react';
import fs from 'fs';
import path from 'path';
import { render, screen, act } from '@testing-library/react';

jest.mock('@/components/shared/LanguageSwitcher', () => ({ __esModule: true, default: () => null }));

import i18n from '@/lib/i18n';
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
    expect(screen.getByText(/The English version is the reference text/)).toBeInTheDocument();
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

describe('legal pages in French and Kinyarwanda', () => {
  afterEach(async () => { await act(async () => { await i18n.changeLanguage('en'); }); });

  it('French: headings, summary, markers and the reference note are translated', async () => {
    await act(async () => { await i18n.changeLanguage('fr'); });
    const { container } = render(<PrivacyPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Politique de confidentialité' })).toBeInTheDocument();
    expect(screen.getByText(/La version anglaise est le texte de référence/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '2. Ce que nous collectons' })).toBeInTheDocument();
    expect(screen.getAllByText(/à confirmer par le propriétaire/).length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/Who we are|What we collect|to be confirmed by owner|translation pending/);
    expect(container.querySelector('#collect')).not.toBeNull();
  });

  it('Kinyarwanda: headings are translated and untranslated sections are marked', async () => {
    await act(async () => { await i18n.changeLanguage('rw'); });
    const { container } = render(<PrivacyPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Amabwiriza y’ibanga' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '2. Amakuru dukusanya' })).toBeInTheDocument();
    expect(screen.getAllByText(/Ibisobanuro mu Kinyarwanda biracyategerejwe/).length).toBe(11);
    expect(container.textContent).toMatch(/Icyongereza ni cyo gisobanuro cy’ibanze/);
  });

  it('Kinyarwanda terms are translated in full, without a pending marker', async () => {
    await act(async () => { await i18n.changeLanguage('rw'); });
    const { container } = render(<TermsPage />);
    expect(await screen.findByRole('heading', { level: 2, name: '2. Si inama za muganga' })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/biracyategerejwe|not medical advice/i);
    expect(container.querySelector('a[href="/privacy"]')).not.toBeNull();
  });
});
