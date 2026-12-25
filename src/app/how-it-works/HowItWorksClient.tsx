'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import HowItWorks from '@/components/landing/HowItWorks';
import AdminGuide from '@/components/landing/AdminGuide';
import { SiteHeader, SiteFooter } from '@/components/landing/SiteChrome';
import { useSessionHome } from '@/hooks/useSessionHome';
import { ADMIN_STEP_IDS, isTrackId } from '@/lib/tutorial/tracks';

/** Standalone page for the animated guides. Same header and footer as the landing page. */
export default function HowItWorksClient() {
  const { t, i18n } = useTranslation();
  // Prerendered HTML is the signed-out page; a signed-in browser swaps in the role's home and guide after hydration.
  const session = useSessionHome();
  // The admin guide is text only and not a public tab: ?track=admin or an admin step anchor opens it, and a signed-in admin
  // sees it first unless the link names another guide.
  const [asked, setAsked] = useState<'admin' | 'other' | null>(null);
  useEffect(() => {
    const track = new URLSearchParams(window.location.search).get('track');
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ''));
    setAsked(track === 'admin' || (ADMIN_STEP_IDS as readonly string[]).includes(hash) ? 'admin' : track || hash ? 'other' : null);
  }, []);
  const showAdmin = asked === 'admin' || (asked === null && session?.track === 'admin');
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
        {showAdmin ? (
          <AdminGuide headingLevel="h1" />
        ) : (
          <HowItWorks headingLevel="h1" defaultTrack={session?.track && isTrackId(session.track) ? session.track : undefined} />
        )}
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
