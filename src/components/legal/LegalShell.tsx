import type { ReactNode } from 'react';
import Link from 'next/link';
import { SiteHeader, SiteFooter } from '@/components/landing/SiteChrome';
import '../../app/landing.css';

/**
 * Frame for the public, static legal pages (/privacy, /terms).
 * Uses the same header and footer as the landing page (SiteChrome) so outside pages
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
    <div className="lv">
      <a className="lv-skip" href="#main">
        Skip to content
      </a>
      <SiteHeader />

      <main id="main" className="lv-wrap lg-main">
        <div role="note" className="lg-banner" data-testid="draft-banner">
          {DRAFT_BANNER}
        </div>
        <h1 className="lg-h1">{title}</h1>
        <p className="lg-lang">
          English. Français and Kinyarwanda: translation pending.
        </p>
        <article className="lg-body">{children}</article>
      </main>

      <p className="lv-wrap lg-other">
        <Link className="lv-link" href={other.href}>
          {other.label}
        </Link>
      </p>
      <SiteFooter />
    </div>
  );
}
