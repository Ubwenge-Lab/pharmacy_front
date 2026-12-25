'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import CountUp from '@/components/landing/CountUp';

/**
 * The find-medicine scene: a staged, illustrative search that types a sample medicine, then shows the price
 * proposition (the lowest sample price, a comparison, three sample rows). Pure CSS motion (steps() typing), the
 * price counts up once on reveal. Static and complete under reduced motion.
 * Every figure here is sample data and the card says so ("Example data"). It is NOT live data and no real
 * pharmacy is named; payment is cash at the counter, so no payment provider appears. The button goes to the
 * real guest search at /find.
 */
const SAMPLE_PRICES = { a: 900, b: 1400, c: 2500 } as const;

export default function FindDemo() {
  const { t, i18n } = useTranslation();
  const locale = (i18n.language || 'en').startsWith('fr') ? 'fr-FR' : 'en-US';
  const money = (n: number) => n.toLocaleString(locale);
  const cur = t('landing.demoCurrency');
  const rows = [
    { key: 'a', name: t('landing.demoA'), km: '0.8', tone: 'ok', label: t('landing.demoInStock'), price: SAMPLE_PRICES.a, best: true },
    { key: 'b', name: t('landing.demoB'), km: '1.6', tone: 'low', label: t('landing.demoLow'), price: SAMPLE_PRICES.b, best: false },
    { key: 'c', name: t('landing.demoC'), km: '2.4', tone: 'ok', label: t('landing.demoInStock'), price: SAMPLE_PRICES.c, best: false },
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
      <div className="lv-best" data-testid="demo-best">
        <p className="lv-best-label">{t('landing.demoCheapest')}</p>
        <p className="lv-best-price">
          <CountUp to={SAMPLE_PRICES.a} />
          <span>{cur}</span>
        </p>
        <p className="lv-best-vs" data-testid="demo-compare">
          {t('landing.demoCompare', { price: `${money(SAMPLE_PRICES.c)} ${cur}`, name: t('landing.demoC') })}
        </p>
      </div>
      <ul className="lv-demo-rows">
        {rows.map((r, i) => (
          <li key={r.key} className={`lv-demo-row${r.best ? ' is-best' : ''}`} style={{ ['--i' as string]: i }}>
            <span className="lv-demo-name">
              <b>{r.name}</b>
              <span>
                {r.km} {t('landing.demoKm')}
              </span>
            </span>
            <span className="lv-demo-end">
              <span className="lv-demo-price">
                {money(r.price)} {cur}
              </span>
              <span className={`lv-stock is-${r.tone}`}>{r.label}</span>
            </span>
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
