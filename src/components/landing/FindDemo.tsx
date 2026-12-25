'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';

/**
 * The find-medicine scene: a staged, illustrative search that types a sample medicine, then lets three sample
 * results rise in. Pure CSS motion (steps() typing), no timers. Static and complete under reduced motion.
 * It is NOT live data and says so; the button goes to the real guest search at /find.
 */
export default function FindDemo() {
  const { t } = useTranslation();
  const rows = [
    { name: t('landing.demoA'), km: '0.8', tone: 'ok', label: t('landing.demoInStock') },
    { name: t('landing.demoB'), km: '1.6', tone: 'low', label: t('landing.demoLow') },
    { name: t('landing.demoC'), km: '2.4', tone: 'out', label: t('landing.demoOut') },
  ];
  const sample = t('landing.demoSample');
  return (
    <figure className="lv-demo ev-card" aria-label={t('landing.demoLabel')} data-testid="find-demo">
      <figcaption className="lv-demo-cap">
        <span className="lv-dot" aria-hidden="true" />
        {t('landing.demoLabel')}
      </figcaption>
      <div className="lv-demo-field" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <circle cx="8.5" cy="8.5" r="5.5" />
          <path d="M13 13l4 4" />
        </svg>
        <span className="lv-type" style={{ ['--chars' as string]: sample.length }}>
          {sample}
        </span>
      </div>
      <ul className="lv-demo-rows">
        {rows.map((r, i) => (
          <li key={r.name} className="lv-demo-row" style={{ ['--i' as string]: i }}>
            <span className="lv-demo-name">
              <b>{r.name}</b>
              <span>
                {r.km} {t('landing.demoKm')}
              </span>
            </span>
            <span className={`lv-stock is-${r.tone}`}>{r.label}</span>
          </li>
        ))}
      </ul>
      <p className="lv-demo-note">{t('landing.demoNote')}</p>
      <Link href="/find" className="ev-btn ev-btn--primary lv-demo-cta" data-magnet data-testid="demo-find-link">
        {t('landing.demoCta')}
      </Link>
    </figure>
  );
}
