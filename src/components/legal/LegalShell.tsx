import type { ReactNode } from 'react';
import Link from 'next/link';
import { BrandMark } from '@/components/brand/BrandMark';
import { SUPPORT_EMAIL } from '@/lib/constants';

/**
 * Frame for the public, static legal pages (/privacy, /terms).
 * Reuses the landing page header/footer classes (.lp-*) so outside pages
 * look the same. Server component: no auth, no client state.
 */

export const DRAFT_BANNER = 'Draft for owner review - effective date to be set before publishing';

/** Visible marker for a legal fact the owner has not confirmed yet. */
export function Tbc({ children }: { children?: ReactNode }) {
  return (
    <mark className="lg-tbc">
      [{children ? <>{children}: </> : null}to be confirmed by owner]
    </mark>
  );
}

export function Placeholder({ children }: { children: ReactNode }) {
  return <mark className="lg-tbc">[{children}]</mark>;
}

interface Props {
  title: string;
  other: { href: string; label: string };
  children: ReactNode;
}

export default function LegalShell({ title, other, children }: Props) {
  return (
    <div className="lp">
      <header className="lp-top">
        <div className="lp-wrap lp-nav">
          <Link className="lp-brand" href="/">
            <BrandMark plate className="lp-mark" />
            <b>E-Vuze</b>
            <span>Healthcare platform</span>
          </Link>
          <div className="lp-actions" style={{ marginLeft: 'auto' }}>
            <Link className="lp-btn is-plain" href="/login">
              Sign in
            </Link>
            <Link className="lp-btn is-solid" href="/signup">
              Create account
            </Link>
          </div>
        </div>
      </header>

      <main className="lp-wrap lg-main">
        <div role="note" className="lg-banner" data-testid="draft-banner">
          {DRAFT_BANNER}
        </div>
        <h1 className="lg-h1">{title}</h1>
        <p className="lg-lang">
          English. Français and Kinyarwanda: translation pending.
        </p>
        <article className="lg-body">{children}</article>
      </main>

      <footer className="lp-wrap lp-footer">
        <Link className="lp-brand" href="/">
          <BrandMark plate className="lp-mark" />
          <b>E-Vuze</b>
        </Link>
        <div className="lp-cols">
          <div>
            <h4>Legal</h4>
            <Link href="/privacy">Privacy policy</Link>
            <Link href="/terms">Terms of use</Link>
          </div>
          <div>
            <h4>Company</h4>
            <Link href="/login">Sign in</Link>
            <Link href="/signup">Create account</Link>
            <a href={`mailto:${SUPPORT_EMAIL}`}>Contact</a>
          </div>
        </div>
        <div className="lp-base">
          © 2026 E-Vuze
          <br />
          Kigali, Rwanda
          <br />
          <Link href={other.href} style={{ display: 'inline' }}>
            {other.label}
          </Link>
        </div>
      </footer>
    </div>
  );
}
