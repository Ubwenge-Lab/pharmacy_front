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
 * The frame every auth screen sits in.
 *
 * A dark editorial panel on the left (inset and rounded, not full bleed), a top
 * bar carrying locale and help, one card in the middle, and a compliance line
 * pinned to the floor. The card is deliberately narrow: an auth screen has one
 * decision on it, and nothing should compete with the fields.
 *
 * Panel copy is passed per screen because recovery flows say something different
 * from sign-in — but the structure never changes, so the seven screens cannot
 * drift apart.
 */

interface AuthShellProps {
  topLabel?: string;
  kicker: string;
  headline: ReactNode;
  lede?: string;
  facts?: Array<[string, string]>;
  footLeft?: string;
  footRight?: string;
  /** Small illustrative card in the panel. Copy only — it never shows real data. */
  record?: { status: string; title: string; meta: string; steps: string[] };
  /** Panel card that reflects the current choice (signup scope, review status). */
  scope?: { label: string; tag: string; title: string; line: string; steps: string[]; active: number };
  /** Short pill shown next to the card heading, e.g. "Step 1 of 2". */
  step?: string;
  /** Wider card for forms with role-specific field sets (signup). */
  wide?: boolean;
  version?: string;
  children: ReactNode;
}

export default function AuthShell({
  topLabel,
  kicker,
  headline,
  lede,
  facts,
  footLeft,
  footRight,
  record,
  scope,
  step,
  wide = false,
  version,
  children,
}: AuthShellProps) {
  const { t } = useTranslation();
  const hydrated = useHydrated();
  // Same markup as the server HTML until hydration is done, so a stored French or Kinyarwanda choice cannot cause a text mismatch.
  if (!hydrated) return <div className="auth-shell" aria-busy="true" />;
  return (
    <div className="auth-shell">
      <aside className="auth-panel">
        <div className="auth-brand">
          <BrandMark plate className="auth-mark" />
          <b>E-Vuze</b>
          <span>{t('authC.healthcare', 'Healthcare platform')}</span>
        </div>

        <div className="auth-panel-body">
          <p className="auth-kicker">{kicker}</p>
          <h2 className="auth-headline">{headline}</h2>
          {lede && <p className="auth-lede">{lede}</p>}

          {scope && (
            <div className="auth-scope">
              <div className="auth-scope-head">
                <span>{scope.label}</span>
                <span className="auth-scope-tag">{scope.tag}</span>
              </div>
              <b>{scope.title}</b>
              <p>{scope.line}</p>
              <div className="auth-scope-steps">
                {scope.steps.map((label, index) => (
                  <span key={label} className={index === scope.active ? 'is-on' : undefined}>
                    <b>{index + 1}.</b>
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}
          {record && (
            <div className="auth-record" aria-hidden>
              <div className="auth-record-head">
                <span>{t('authC.sharedRecord', 'One shared record')}</span>
                <span className="auth-chip">{record.status}</span>
              </div>
              <b>{record.title}</b>
              <p>{record.meta}</p>
              <div className="auth-steps">
                {record.steps.map((step, index) => (
                  <span key={step}>
                    <b>{index + 1}.</b>
                    {step}
                  </span>
                ))}
              </div>
            </div>
          )}

          {facts && facts.length > 0 && (
            <ul className="auth-facts">
              {facts.map(([label, value]) => (
                <li key={label}>
                  <b>{label}</b>
                  <span>{value}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="auth-foot">
          <span>{footLeft ?? t('authC.footLeft', 'Signed-in staff see only their facility')}</span>
          <em>{footRight ?? t('authC.footRight', 'Facility-scoped')}</em>
        </div>
      </aside>

      <div className="auth-side">
        <div className="auth-top">
          <span className="auth-top-label">{topLabel ?? t('authC.portalAccess', 'Portal access')}</span>
          <div className="auth-top-right">
            <LanguageSwitcher />
            <a href={`mailto:${SUPPORT_EMAIL}`}>{t('authC.needHelp', 'Need help?')}</a>
          </div>
        </div>

        <div className="auth-main">
          <div style={{ width: '100%', maxWidth: wide ? 480 : 400 }}>
            <div className="auth-card" style={wide ? { maxWidth: 480 } : undefined}>
              {children}
            </div>
          </div>
        </div>

        <div className="auth-bottom">
          <span>{t('authC.alignment', 'Working towards Rwanda MOH and Rwanda FDA alignment')}</span>
          <span className="auth-legal">
            <Link href="/privacy">{t('authC.privacy', 'Privacy')}</Link>
            <Link href="/terms">{t('authC.terms', 'Terms')}</Link>
          </span>
          <span>{version ?? t('authC.version', 'Email verification · v2')}</span>
        </div>
      </div>
    </div>
  );
}
