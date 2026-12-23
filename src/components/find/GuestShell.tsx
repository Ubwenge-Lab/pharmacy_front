'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '@/components/brand/BrandMark';
import { withNext } from '@/lib/safeNext';

const LANGS = ['en', 'fr', 'rw'] as const;

/** Chrome for the public /find pages. No auth context is read here. */
export default function GuestShell({ next, children }: { next?: string; children: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  const linkCls =
    'inline-flex min-h-11 items-center rounded-control px-3 text-sm font-semibold text-action hover:bg-wash focus-visible:outline-2 focus-visible:outline-action';
  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-rule bg-canvas">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 px-4 py-2">
          <Link href="/" className="inline-flex min-h-11 items-center gap-2 font-display text-lg font-medium tracking-tight text-ink">
            <BrandMark plate className="h-7 w-7 rounded-md" />
            E-Vuze
          </Link>
          <nav className="flex flex-wrap items-center gap-1" aria-label="Account">
            <div className="mr-1 flex items-center" role="group" aria-label="Language">
              {LANGS.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => void i18n.changeLanguage(code)}
                  aria-current={i18n.language?.startsWith(code) ? 'true' : undefined}
                  className={`inline-flex min-h-11 min-w-11 items-center justify-center text-xs font-semibold uppercase ${
                    i18n.language?.startsWith(code) ? 'text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
            <Link href={withNext('/login', next)} className={linkCls}>
              {t('auth.signIn', 'Sign in')}
            </Link>
            <Link href={withNext('/signup', next)} className={linkCls}>
              {t('find.createAccount')}
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
