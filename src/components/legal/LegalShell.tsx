'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { Trans } from 'react-i18next';
import { SiteHeader, SiteFooter } from '@/components/landing/SiteChrome';
import { useStaticT as useLegalT } from '@/hooks/useHydrated';
import '../../app/landing.css';

/**
 * Frame for the public legal pages (/privacy, /terms).
 * Uses the same header and footer as the landing page (SiteChrome) so outside pages look the same.
 * The English text is the reference text. These pages are pre-rendered in English; the saved language is applied
 * after hydration (see useHydrated), so the first client render matches the server HTML.
 */

/** Visible marker for a legal fact the owner has not confirmed yet. */
export function Tbc({ children }: { children?: ReactNode }) {
  const { t } = useLegalT();
  return (
    <mark className="lg-tbc">
      [{children ? <>{children}: </> : null}{t('legalC.tbc')}]
    </mark>
  );
}

export function Placeholder({ children }: { children?: ReactNode }) {
  return <mark className="lg-tbc">[{children}]</mark>;
}

/** A sentence from the dictionaries; <b>, <tbc>, <ph> and <lk> tags in the text become elements. */
export function L({ k }: { k: string }) {
  const { t } = useLegalT();
  return (
    <Trans
      t={t}
      i18nKey={k}
      components={{ b: <b />, tbc: <Tbc />, ph: <Placeholder />, lk: <a href="/privacy" /> }}
    />
  );
}

export function Summary({ children }: { children: ReactNode }) {
  const { t } = useLegalT();
  return (
    <section className="lg-sum" aria-label={t('legalC.summary')}>
      <p className="lg-sum-h">{t('legalC.summary')}</p>
      <ul>{children}</ul>
    </section>
  );
}

/** A numbered section. `pending`: the Kinyarwanda text is not written yet, so the English text is shown with a note. */
export function Section({ id, n, headingId, pending, children }: { id: string; n: number; headingId: string; pending?: boolean; children: ReactNode }) {
  const { t, lang } = useLegalT();
  return (
    <>
      <h2 id={id}>
        {n}. {t(headingId)}
      </h2>
      {pending && lang === 'rw' ? <p className="lg-pending">{t('legalC.pending')}</p> : null}
      {children}
    </>
  );
}

interface Props {
  titleId: string;
  otherHref: string;
  otherId: string;
  children: ReactNode;
}

export function LegalShell({ titleId, otherHref, otherId, children }: Props) {
  const { t } = useLegalT();
  return (
    <div className="lv">
      <a className="lv-skip" href="#main">
        {t('legalC.skip')}
      </a>
      <SiteHeader />

      <main id="main" className="lv-wrap lg-main">
        <div role="note" className="lg-banner" data-testid="draft-banner">
          {t('legalC.banner')}
        </div>
        <h1 className="lg-h1">{t(titleId)}</h1>
        <p className="lg-lang">{t('legalC.refNote')}</p>
        <article className="lg-body">{children}</article>
      </main>

      <p className="lv-wrap lg-other">
        <Link className="lv-link" href={otherHref}>
          {t(otherId)}
        </Link>
      </p>
      <SiteFooter />
    </div>
  );
}

export default LegalShell;
