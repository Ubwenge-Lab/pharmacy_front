'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { BrandMark } from '@/components/brand/BrandMark';
import { SUPPORT_EMAIL } from '@/lib/constants';

/**
 * Public header and footer shared by the landing page, the legal pages and (later) /how-it-works.
 * `sessionHome` (set only by pages that read the session on the client) swaps Sign in / Get started for "Open app".
 * On the landing page the section links are in-page anchors; elsewhere they point back to `/#section`.
 * Styles: `.lv-*` in src/app/landing.css.
 */

export function SiteHeader({ home = false, sessionHome = null }: { home?: boolean; sessionHome?: string | null }) {
  const { t } = useTranslation();
  const base = home ? '' : '/';
  return (
    <header className="lv-top">
      <div className="lv-wrap lv-nav">
        <Link className="lv-brand" href="/">
          <BrandMark plate className="lv-mark" />
          <b>E-Vuze</b>
          <span>{t('landing.brandTagline')}</span>
        </Link>
        <nav className="lv-links" aria-label={t('landing.navLabel')}>
          <a href={`${base}#how`}>{t('landing.navHow')}</a>
          <a href={`${base}#who`}>{t('landing.navWho')}</a>
          <a href={`${base}#trust`}>{t('landing.navTrust')}</a>
          <a href={`${base}#faq`}>{t('landing.navFaq')}</a>
          <Link href="/how-it-works">{t('howto.navShort')}</Link>
        </nav>
        <div className="lv-actions">
          <span className="lv-lang">
            <LanguageSwitcher touch />
          </span>
          {sessionHome ? (
            <Link className="ev-btn ev-btn--primary lv-signup" href={sessionHome} data-magnet>
              {t('howto.openApp')}
            </Link>
          ) : (
            <>
              <Link className="ev-btn ev-btn--ghost lv-signin" href="/login">
                {t('landing.login')}
              </Link>
              <Link className="ev-btn ev-btn--primary lv-signup" href="/signup" data-magnet>
                {t('landing.signUp')}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function SiteFooter({ home = false, sessionHome = null }: { home?: boolean; sessionHome?: string | null }) {
  const { t } = useTranslation();
  const base = home ? '' : '/';
  return (
    <footer className="lv-footer">
      <div className="lv-wrap lv-foot-grid">
        <div>
          <Link className="lv-brand" href="/">
            <BrandMark plate className="lv-mark" />
            <b>E-Vuze</b>
          </Link>
          <p className="lv-meta">{t('landing.brandTagline')}</p>
          <div className="lv-foot-lang">
            <span>{t('landing.footLang')}</span>
            <LanguageSwitcher touch />
          </div>
        </div>
        <nav aria-label={t('landing.footProduct')}>
          <h2>{t('landing.footProduct')}</h2>
          <a href={`${base}#how`}>{t('landing.navHow')}</a>
          <a href={`${base}#who`}>{t('landing.navWho')}</a>
          <Link href="/how-it-works">{t('howto.navLabel')}</Link>
          <Link href="/find">{t('landing.ctaFind')}</Link>
        </nav>
        <nav aria-label={t('landing.footAccount')}>
          <h2>{t('landing.footAccount')}</h2>
          {sessionHome ? (
            <Link href={sessionHome}>{t('howto.openApp')}</Link>
          ) : (
            <>
              <Link href="/login">{t('landing.login')}</Link>
              <Link href="/signup">{t('landing.signUp')}</Link>
            </>
          )}
        </nav>
        <nav aria-label={t('landing.footLegal')}>
          <h2>{t('landing.footLegal')}</h2>
          <Link href="/privacy">{t('landing.privacy')}</Link>
          <Link href="/terms">{t('landing.terms')}</Link>
        </nav>
        <div>
          <h2>{t('landing.footContact')}</h2>
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </div>
      </div>
      <p className="lv-wrap lv-copy">{t('landing.copyright')}</p>
    </footer>
  );
}
