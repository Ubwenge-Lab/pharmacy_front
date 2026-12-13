// src/components/auth/AuthShell.tsx

'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { SUPPORT_EMAIL } from '@/lib/constants';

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
  /** Which tab reads as active. Omit for screens with no tabs (recovery). */
  tab?: 'signin' | 'signup';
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
  tab,
  topLabel = 'Portal access',
  kicker,
  headline,
  lede,
  facts,
  footLeft = 'Signed-in staff see only their facility',
  footRight = 'Facility-scoped',
  record,
  scope,
  step,
  wide = false,
  version = 'Email verification · v2',
  children,
}: AuthShellProps) {
  return (
    <div className="auth-shell">
      <aside className="auth-panel">
        <div className="auth-brand">
          <span className="auth-mark">E</span>
          <b>E-Vuze</b>
          <span>Healthcare platform</span>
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
                <span>One shared record</span>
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
          <span>{footLeft}</span>
          <em>{footRight}</em>
        </div>
      </aside>

      <div className="auth-side">
        <div className="auth-top">
          <span className="auth-top-label">{topLabel}</span>
          <div className="auth-top-right">
            <LanguageSwitcher />
            <a href={`mailto:${SUPPORT_EMAIL}`}>Need help?</a>
          </div>
        </div>

        <div className="auth-main">
          <div style={{ width: '100%', maxWidth: wide ? 360 : 322 }}>
            <div className="auth-card" style={wide ? { maxWidth: 360 } : undefined}>
              {tab && (
                <nav className="auth-tabs" aria-label="Sign in or create an account">
                  <Link href="/login" className={`auth-tab${tab === 'signin' ? ' is-on' : ''}`} aria-current={tab === 'signin' ? 'page' : undefined}>
                    Sign in
                  </Link>
                  <Link href="/signup" className={`auth-tab${tab === 'signup' ? ' is-on' : ''}`} aria-current={tab === 'signup' ? 'page' : undefined}>
                    Create account
                  </Link>
                </nav>
              )}
              {children}
            </div>
          </div>
        </div>

        <div className="auth-bottom">
          <span>MOH &amp; Rwanda FDA aligned</span>
          <span>{version}</span>
        </div>
      </div>
    </div>
  );
}
