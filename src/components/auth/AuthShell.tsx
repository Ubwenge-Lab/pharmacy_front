// src/components/auth/AuthShell.tsx

'use client';

import { BrandMark } from '@/components/brand/BrandMark';
import type { ReactNode } from 'react';
import Link from 'next/link';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { SUPPORT_EMAIL } from '@/lib/constants';
import { useHydrated } from '@/hooks/useHydrated';
import { useTranslation } from 'react-i18next';

/**
 * The frame every auth screen sits in (sign-in, sign-up, forgot and reset password, verify email,
 * pending approval, rejected, forced password change).
 *
 * From 1024 px: a full-height deep-forest panel on the left that says what the landing page says
 * ("Find your medicine before you leave home") with one fact that is true today, and the form
 * straight on the cream page on the right. Below 1024 px the panel becomes a 60 px forest band with
 * the logo and the language switch, so the brand is on every size.
 *
 * Copy is the landing page's own (`landing.*`), so the two cannot drift. Status pages (pending,
 * submitted, rejected) use `variant="review"`, which swaps the panel text for the review promise.
 * No stock photos and no invented record: only facts the product can stand behind.
 *
 * DOM order: skip link, panel, band, form. The skip link is the first tab stop on a computer, where
 * the panel text comes before the form.
 */

interface AuthShellProps {
  /** `review` is for the status pages: the panel promises a review window instead of the landing line. */
  variant?: 'default' | 'review';
  /** A little wider for forms with more fields (sign-up). */
  wide?: boolean;
  children: ReactNode;
}

function Brand({ onDark = false }: { onDark?: boolean }) {
  return (
    <Link href="/" className={`auth-brand${onDark ? ' is-dark' : ''}`}>
      <BrandMark plate className="auth-mark" />
      <b>E-Vuze</b>
    </Link>
  );
}

export default function AuthShell({ variant = 'default', wide = false, children }: AuthShellProps) {
  const { t } = useTranslation();
  const hydrated = useHydrated();
  // Same markup as the server HTML until hydration is done, so a stored French or Kinyarwanda choice cannot cause a text mismatch.
  if (!hydrated) return <div className="auth-shell" aria-busy="true" />;
  const review = variant === 'review';
  return (
    <div className="auth-shell">
      <a href="#auth-main" className="auth-skip">
        {t('authC.skip', 'Skip to form')}
      </a>

      <aside className="auth-panel">
        <Brand onDark />
        <BrandMark className="auth-leaf" />
        <div className="auth-panel-body">
          <p className="auth-eyebrow">{review ? t('penC.kicker', 'Under review') : t('landing.eyebrow', 'Kigali, Rwanda')}</p>
          <h2 className="auth-headline">
            {review ? (
              <>
                {t('penC.head1', 'Nothing is lost')} <em>{t('penC.head2', 'while you wait.')}</em>
              </>
            ) : (
              <>
                {t('landing.heroTitlePre', 'Find your medicine')} <em>{t('landing.heroTitleEm', 'before you leave home.')}</em>
              </>
            )}
          </h2>
          <p className="auth-fact">{review ? t('penC.footL', 'Typical review: 24 to 48 hours') : t('landing.noAccount', 'No sign-up to search. You pay in cash when you collect.')}</p>
        </div>
      </aside>

      <div className="auth-side">
        <div className="auth-band">
          <Brand onDark />
          <LanguageSwitcher touch tone="dark" />
        </div>
        <div className="auth-top">
          <LanguageSwitcher touch />
        </div>

        <main id="auth-main" className="auth-main" tabIndex={-1}>
          <div className="auth-card" style={wide ? { maxWidth: 480 } : undefined}>
            {children}
          </div>
        </main>

        <footer className="auth-bottom">
          <a href={`mailto:${SUPPORT_EMAIL}`}>{t('authC.needHelp', 'Need help?')}</a>
          <Link href="/privacy">{t('authC.privacy', 'Privacy')}</Link>
          <Link href="/terms">{t('authC.terms', 'Terms')}</Link>
        </footer>
      </div>
    </div>
  );
}
