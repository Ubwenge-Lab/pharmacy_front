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
          <div style={{ width: '100%', maxWidth: 340 }}>
            <div className="auth-card">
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
          <span>E-Vuze Auth · v2</span>
        </div>
      </div>
    </div>
  );
}
