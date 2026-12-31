'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { BrandMark } from '@/components/brand/BrandMark';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAuth } from '@/context/AuthContext';
import { applicantStatusHref } from '@/lib/applicantAccess';

/**
 * Minimal frame for an applicant whose account is still under review. No navigation to
 * operational pages: only the way back to the status page, language and sign out.
 */
export default function ApplicantShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();

  const signOut = async () => {
    await logout();
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-canvas text-ink" data-testid="applicant-shell">
      <header className="border-b border-rule bg-tile">
        <div className="mx-auto flex max-w-[860px] items-center justify-between gap-3 px-4 py-3">
          <span className="flex items-center gap-2 font-display text-[16px] text-action">
            <BrandMark className="h-7 w-7" />
            E-Vuze
          </span>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={signOut}
              className="inline-flex min-h-[44px] items-center rounded-control px-3 text-sm font-semibold text-action hover:bg-wash focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              {t('common.logout', 'Sign out')}
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[860px] px-4 py-8">
        <Link
          href={applicantStatusHref(user)}
          className="mb-6 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-action hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
        >
          <ArrowLeftIcon className="h-4 w-4" aria-hidden />
          {t('verification.applicant.back', 'Back to application status')}
        </Link>
        {children}
      </main>
    </div>
  );
}
