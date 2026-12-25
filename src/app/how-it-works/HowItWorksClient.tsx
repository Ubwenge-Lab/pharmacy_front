'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import HowItWorks from '@/components/landing/HowItWorks';
import { SiteHeader, SiteFooter } from '@/components/landing/SiteChrome';
import { useSessionHome } from '@/hooks/useSessionHome';

/** Standalone page for the animated guides. Same header and footer as the landing page. */
export default function HowItWorksClient() {
  const { t, i18n } = useTranslation();
  // Prerendered HTML is the signed-out page; a signed-in browser swaps in the role's home and guide after hydration.
  const session = useSessionHome();
  useEffect(() => {
    const lang = (i18n.language || 'en').split('-')[0];
    if (['en', 'fr', 'rw'].includes(lang)) document.documentElement.lang = lang;
  }, [i18n.language]);
  return (
    <div className="lv">
      <a className="lv-skip" href="#main">
        {t('landing.skip')}
      </a>
      <SiteHeader sessionHome={session?.home ?? null} />
      <main id="main" className="lv-wrap hw-page">
        {session && (
          <p className="hw-back hw-back--top">
            <Link className="lv-link" href={session.home}>
              &larr; {t('howto.backToDashboard')}
            </Link>
          </p>
        )}
        <HowItWorks headingLevel="h1" defaultTrack={session?.track} />
        {!session && (
          <p className="hw-back">
            <Link className="lv-link" href="/">
              {t('howto.backHome')}
            </Link>
          </p>
        )}
      </main>
      <SiteFooter sessionHome={session?.home ?? null} />
    </div>
  );
}
