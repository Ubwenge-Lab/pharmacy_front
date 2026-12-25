'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import HowItWorks from '@/components/landing/HowItWorks';
import { SiteHeader, SiteFooter } from '@/components/landing/SiteChrome';

/** Standalone page for the animated guides. Same header and footer as the landing page. */
export default function HowItWorksClient() {
  const { t, i18n } = useTranslation();
  useEffect(() => {
    const lang = (i18n.language || 'en').split('-')[0];
    if (['en', 'fr', 'rw'].includes(lang)) document.documentElement.lang = lang;
  }, [i18n.language]);
  return (
    <div className="lv">
      <a className="lv-skip" href="#main">
        {t('landing.skip')}
      </a>
      <SiteHeader />
      <main id="main" className="lv-wrap hw-page">
        <HowItWorks headingLevel="h1" />
        <p className="hw-back">
          <Link className="lv-link" href="/">
            {t('howto.backHome')}
          </Link>
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
