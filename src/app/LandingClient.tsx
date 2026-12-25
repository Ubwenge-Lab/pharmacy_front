// src/app/LandingClient.tsx

'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { removeAuthTokens, clearUserCache } from '@/lib/auth';
import { isPatientEnabled, checkAndSetDevMode } from '@/lib/features';
import { prefersReducedMotion } from '@/hooks/useReveal';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { BrandMark } from '@/components/brand/BrandMark';
import FindDemo from '@/components/landing/FindDemo';
import CountUp from '@/components/landing/CountUp';
import SmoothScroll from '@/components/landing/SmoothScroll';
import { SUPPORT_EMAIL, BETA_REQUEST_URL } from '@/lib/constants';
import { SEARCH_RADIUS_KM } from '@/lib/publicFind';

/**
 * Public landing page.
 *
 * Warm canvas, Fraunces headlines, one dark forest chapter, honest status chips. No stock photography, no invented
 * counts, quotes or partners. Motion is CSS first (scroll timelines with an IntersectionObserver fallback), the
 * pointer effects run on fine pointers only, and Lenis smooth scroll is lazy-loaded for desktop only.
 * Every string comes from the i18n dictionaries (landing.*).
 */

const FAQ_KEYS = ['1', '2', '3', '4', '5'] as const;
const STEP_KEYS = ['1', '2', '3'] as const;

type StatusKind = 'beta' | 'dev' | 'planned';

function Chip({ kind, label }: { kind: StatusKind; label: string }) {
  return (
    <span className={`lv-chip is-${kind}`}>
      <i aria-hidden="true" />
      {label}
    </span>
  );
}

/** Tilt toward the pointer on `.lv-tilt` cards: fine pointers only, rAF-throttled, passive. */
function usePointerTilt() {
  useEffect(() => {
    const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;
    if (!fine || prefersReducedMotion()) return;
    let frame = 0;
    let last: HTMLElement | null = null;
    const reset = (el: HTMLElement | null) => {
      el?.style.removeProperty('--rx');
      el?.style.removeProperty('--ry');
    };
    const onMove = (e: PointerEvent) => {
      if (frame) return;
      const { clientX, clientY, target } = e;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const card = target instanceof Element ? target.closest<HTMLElement>('.lv-tilt') : null;
        if (last && last !== card) reset(last);
        last = card;
        if (!card) return;
        const r = card.getBoundingClientRect();
        const px = (clientX - r.left) / r.width - 0.5;
        const py = (clientY - r.top) / r.height - 0.5;
        card.style.setProperty('--ry', `${(px * 5).toFixed(2)}deg`);
        card.style.setProperty('--rx', `${(-py * 5).toFixed(2)}deg`);
      });
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      document.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
      reset(last);
    };
  }, []);
}

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { t, i18n } = useTranslation();
  const rootRef = useScrollReveal<HTMLDivElement>();
  usePointerTilt();

  useEffect(() => {
    if (loading || !user) return;
    switch (user.role) {
      case 'PATIENT':
        router.push('/patient/dashboard');
        break;
      case 'PHARMACY':
        if (user.pharmacyStatus === 'APPROVED') router.push('/pharmacy/dashboard');
        else if (user.pharmacyStatus === 'PENDING') router.push('/pending-approval');
        else if (user.pharmacyStatus === 'REJECTED') router.push('/pharmacy-rejected');
        else {
          removeAuthTokens();
          clearUserCache();
          setTimeout(() => window.location.reload(), 100);
        }
        break;
      case 'SUPER_ADMIN':
        router.push('/super-admin/dashboard');
        break;
      case 'BRANCH_MANAGER':
        router.push('/branch/dashboard');
        break;
      case 'PHARMACIST':
      case 'CASHIER':
      case 'NURSE':
        router.push('/staff/dashboard');
        break;
      default:
        removeAuthTokens();
        clearUserCache();
        setTimeout(() => window.location.reload(), 100);
        break;
    }
  }, [user, loading, router]);

  useEffect(() => {
    checkAndSetDevMode();
  }, []);

  // Keep the document language in step with the language switcher (screen readers, hyphenation, translation prompts).
  useEffect(() => {
    const lang = (i18n.language || 'en').split('-')[0];
    if (['en', 'fr', 'rw'].includes(lang)) document.documentElement.lang = lang;
  }, [i18n.language]);

  const patientEnabled = isPatientEnabled();

  const statusItems: { key: string; label: string; kind: StatusKind }[] = [
    { key: 'patient', label: t('landing.stPatient'), kind: 'beta' },
    { key: 'pharmacy', label: t('landing.stPharmacy'), kind: 'dev' },
    { key: 'hospital', label: t('landing.stHospital'), kind: 'dev' },
    { key: 'sharing', label: t('landing.stSharing'), kind: 'dev' },
    { key: 'admin', label: t('landing.stAdmin'), kind: 'planned' },
    { key: 'ai', label: t('landing.stAi'), kind: 'planned' },
  ];
  const kindLabel = (k: StatusKind) => (k === 'beta' ? t('landing.statusBeta') : k === 'dev' ? t('landing.statusDev') : t('landing.statusPlanned'));

  return (
    <div className="lv" ref={rootRef}>
      <a className="lv-skip" href="#main">
        {t('landing.skip')}
      </a>
      <SmoothScroll />

      <header className="lv-top">
        <div className="lv-wrap lv-nav">
          <Link className="lv-brand" href="/">
            <BrandMark plate className="lv-mark" />
            <b>E-Vuze</b>
            <span>{t('landing.brandTagline')}</span>
          </Link>
          <nav className="lv-links" aria-label={t('landing.navLabel')}>
            <a href="#how">{t('landing.navHow')}</a>
            <a href="#who">{t('landing.navWho')}</a>
            <a href="#trust">{t('landing.navTrust')}</a>
            <a href="#faq">{t('landing.navFaq')}</a>
          </nav>
          <div className="lv-actions">
            <span className="lv-lang">
              <LanguageSwitcher touch />
            </span>
            <Link className="ev-btn ev-btn--ghost lv-signin" href="/login">
              {t('landing.login')}
            </Link>
            <Link className="ev-btn ev-btn--primary lv-signup" href="/signup" data-magnet>
              {t('landing.signUp')}
            </Link>
          </div>
        </div>
      </header>

      <main id="main">
        {/* 1 · Hero */}
        <section className="lv-hero" aria-labelledby="lv-h1">
          <svg className="lv-hero-art" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
            <path d="M20 76C20 40 44 20 76 20C76 52 56 76 20 76Z" />
            <path d="M20 76C34 58 50 42 70 26" />
          </svg>
          <div className="lv-wrap lv-hero-grid">
            <div className="lv-hero-copy">
              <p className="ev-eyebrow lv-in" style={{ ['--d' as string]: 0 }}>
                {t('landing.eyebrow')}
              </p>
              <h1 id="lv-h1" className="lv-h1 lv-in" style={{ ['--d' as string]: 1 }}>
                {t('landing.heroTitlePre')} <em>{t('landing.heroTitleEm')}</em>
              </h1>
              <p className="lv-lede lv-in" style={{ ['--d' as string]: 2 }}>
                {t('landing.heroLede')}
              </p>
              <div className="lv-cta lv-in" style={{ ['--d' as string]: 3 }}>
                <Link className="ev-btn ev-btn--primary ev-btn--lg" href="/find" data-testid="cta-find-medicine" data-magnet>
                  {t('landing.ctaFind')}
                </Link>
                <Link className="ev-btn ev-btn--ghost ev-btn--lg" href="/signup" data-magnet>
                  {t('landing.ctaCreate')}
                </Link>
              </div>
              <p className="lv-fine lv-in" style={{ ['--d' as string]: 4 }} data-testid="no-account-line">
                {t('landing.noAccount')}
              </p>
              <p className="lv-fine lv-in" style={{ ['--d' as string]: 4 }}>
                {t('landing.haveAccount')}{' '}
                <Link className="lv-link" href="/login">
                  {t('landing.login')}
                </Link>
                <span aria-hidden="true"> · </span>
                <a className="lv-link" href={BETA_REQUEST_URL} data-testid="cta-android-beta">
                  {t('landing.betaLink')}
                </a>
              </p>
              <p className="lv-fine lv-in" style={{ ['--d' as string]: 5 }}>
                {t('landing.betaLine')}
              </p>
            </div>
            <div className="lv-hero-demo lv-in" style={{ ['--d' as string]: 2 }}>
              <FindDemo />
            </div>
          </div>
          <div className="lv-wrap">
            <dl className="lv-facts">
              <div>
                <dt>{t('landing.factLanguages')}</dt>
                <dd>
                  <CountUp to={3} />
                </dd>
              </div>
              <div>
                <dt>{t('landing.factPortals')}</dt>
                <dd>
                  <CountUp to={3} />
                </dd>
              </div>
              <div>
                <dt>{t('landing.factRadius')}</dt>
                <dd>
                  <CountUp to={SEARCH_RADIUS_KM} />
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* 2 · How it works */}
        <section className="lv-section" id="how" aria-labelledby="lv-how">
          <div className="lv-wrap">
            <header className="lv-head lv-r">
              <p className="ev-eyebrow">{t('landing.howEyebrow')}</p>
              <h2 id="lv-how" className="lv-h2">
                {t('landing.howTitle')}
              </h2>
              <p className="lv-sub">{t('landing.howLede')}</p>
            </header>
            <ol className="lv-steps">
              <span className="lv-steps-line" aria-hidden="true" />
              {STEP_KEYS.map((n) => (
                <li key={n} className="lv-step lv-r">
                  <span className="lv-step-n" aria-hidden="true">
                    {n}
                  </span>
                  <div>
                    <h3>
                      <span className="lv-sr">
                        {t('landing.stepLabel')} {n}:{' '}
                      </span>
                      {t(`landing.step${n}Title`)}
                    </h3>
                    <p>{t(`landing.step${n}Body`)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 3 · Who it is for */}
        <section className="lv-section lv-who" id="who" aria-labelledby="lv-who">
          <div className="lv-wrap">
            <header className="lv-head lv-r">
              <p className="ev-eyebrow">{t('landing.whoEyebrow')}</p>
              <h2 id="lv-who" className="lv-h2">
                {t('landing.whoTitle')}
              </h2>
              <p className="lv-sub">{t('landing.whoLede')}</p>
            </header>
            <ul className="lv-cards">
              <li className="lv-card ev-card ev-sweep lv-tilt lv-r">
                <Chip kind="beta" label={t('landing.statusBeta')} />
                <h3>{t('landing.patients')}</h3>
                <p>{t('landing.patientsBody')}</p>
                <div className="lv-card-links">
                  <Link className="lv-link" href="/find">
                    {t('landing.linkPatients')} <span aria-hidden="true">→</span>
                  </Link>
                  {patientEnabled ? (
                    <Link className="lv-link" href="/signup">
                      {t('landing.linkPatientsCreate')} <span aria-hidden="true">→</span>
                    </Link>
                  ) : (
                    <span className="lv-meta">{t('landing.patientsSoon')}</span>
                  )}
                </div>
              </li>
              <li className="lv-card ev-card ev-sweep lv-tilt lv-r">
                <Chip kind="dev" label={t('landing.statusDev')} />
                <h3>{t('landing.pharmacies')}</h3>
                <p>{t('landing.pharmaciesBody')}</p>
                <div className="lv-card-links">
                  <Link className="lv-link" href="/signup?type=pharmacy">
                    {t('landing.linkPharmacies')} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </li>
              <li className="lv-card ev-card ev-sweep lv-tilt lv-r">
                <Chip kind="dev" label={t('landing.statusDev')} />
                <h3>{t('landing.hospitals')}</h3>
                <p>{t('landing.hospitalsBody')}</p>
                <div className="lv-card-links">
                  <Link className="lv-link" href="/signup?type=hospital">
                    {t('landing.linkHospitals')} <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </li>
            </ul>

            <div className="lv-status lv-r" role="group" aria-labelledby="lv-status-t">
              <h3 id="lv-status-t">{t('landing.statusTitle')}</h3>
              <ul>
                {statusItems.map((s) => (
                  <li key={s.key}>
                    <span>{s.label}</span>
                    <Chip kind={s.kind} label={kindLabel(s.kind)} />
                  </li>
                ))}
              </ul>
              <p className="lv-meta">{t('landing.statusNote')}</p>
            </div>
          </div>
        </section>

        {/* 4 · Trust: the one dark chapter */}
        <section className="lv-chapter" id="trust" aria-labelledby="lv-trust">
          <div className="lv-wrap">
            <header className="lv-head lv-r">
              <p className="ev-eyebrow">{t('landing.trustEyebrow')}</p>
              <h2 id="lv-trust" className="lv-h2">
                {t('landing.trustTitle')}
              </h2>
              <p className="lv-sub">{t('landing.trustLede')}</p>
            </header>
            <ul className="lv-trust">
              {(['1', '2', '3', '4'] as const).map((n) => (
                <li key={n} className="lv-trust-item lv-r">
                  <span className="lv-trust-n" aria-hidden="true">
                    {n}
                  </span>
                  <h3>{t(`landing.trust${n}Title`)}</h3>
                  <p>{t(`landing.trust${n}Body`)}</p>
                </li>
              ))}
            </ul>
            <p className="lv-reg lv-r">{t('landing.regulatory')}</p>
          </div>
        </section>

        {/* 5 · FAQ */}
        <section className="lv-section" id="faq" aria-labelledby="lv-faq">
          <div className="lv-wrap lv-faq-wrap">
            <header className="lv-head lv-r">
              <p className="ev-eyebrow">{t('landing.faqEyebrow')}</p>
              <h2 id="lv-faq" className="lv-h2">
                {t('landing.faqTitle')}
              </h2>
            </header>
            <div className="lv-faq lv-r">
              {FAQ_KEYS.map((n) => (
                <details key={n} className="lv-q">
                  <summary>{t(`landing.q${n}`)}</summary>
                  <p>{t(`landing.a${n}`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* 6 · Closing */}
        <section className="lv-close" aria-labelledby="lv-close">
          <div className="lv-wrap lv-close-box lv-r">
            <h2 id="lv-close" className="lv-h2">
              {t('landing.closeTitle')}
            </h2>
            <p className="lv-sub">{t('landing.closeBody')}</p>
            <div className="lv-cta">
              <Link className="ev-btn ev-btn--primary ev-btn--lg" href="/find" data-magnet>
                {t('landing.ctaFind')}
              </Link>
              <Link className="ev-btn ev-btn--ghost ev-btn--lg" href="/signup" data-magnet>
                {t('landing.ctaCreate')}
              </Link>
            </div>
          </div>
        </section>
      </main>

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
            <a href="#how">{t('landing.navHow')}</a>
            <a href="#who">{t('landing.navWho')}</a>
            <Link href="/find">{t('landing.ctaFind')}</Link>
          </nav>
          <nav aria-label={t('landing.footAccount')}>
            <h2>{t('landing.footAccount')}</h2>
            <Link href="/login">{t('landing.login')}</Link>
            <Link href="/signup">{t('landing.signUp')}</Link>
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
    </div>
  );
}
