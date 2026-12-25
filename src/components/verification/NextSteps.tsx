'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { DocumentArrowUpIcon } from '@heroicons/react/24/outline';
import type { SignupVerification } from '@/lib/signupVerification';
import { docLabel, RequiredBadge } from './parts';

export interface NextStepsProps {
  slots: SignupVerification;
  /** Page where documents are uploaded (reachable while the account is PENDING). */
  uploadHref: string;
  /** Sign-up path: email code, then sign in. A signed-in branch manager skips both. */
  signedIn?: boolean;
  verifyHref?: string;
  loginHref?: string;
}

/**
 * "What happens next" after sign-up. Required and optional documents are rendered from the
 * server response, never hard-coded here.
 */
export default function NextSteps({ slots, uploadHref, signedIn = false, verifyHref, loginHref = '/login' }: NextStepsProps) {
  const { t } = useTranslation();

  const steps: Array<{ key: string; title: string; body: string; link?: { href: string; label: string } }> = [];
  if (!signedIn) {
    steps.push(
      {
        key: 'email',
        title: t('signupNext.step.email.title', 'Verify your email'),
        body: t('signupNext.step.email.body', 'Enter the 5-digit code we sent you.'),
        link: verifyHref ? { href: verifyHref, label: t('signupNext.step.email.cta', 'Enter verification code') } : undefined,
      },
      {
        key: 'signin',
        title: t('signupNext.step.signin.title', 'Sign in'),
        body: t('signupNext.step.signin.body', 'Use the email and password you just chose.'),
      },
    );
  }
  steps.push(
    {
      key: 'upload',
      title: t('signupNext.step.upload.title', 'Upload your documents'),
      body: t('signupNext.step.upload.body', 'Send each document below, one at a time. A PDF or a clear photo works.'),
    },
    {
      key: 'review',
      title: t('signupNext.step.review.title', 'We review by hand'),
      body: t('signupNext.step.review.body', 'A person reads every document and emails you the decision, usually within 24 to 48 hours.'),
    },
  );

  return (
    <section aria-labelledby="signup-next-title" data-testid="next-steps" className="mt-1 text-left">
      <h2 id="signup-next-title" className="font-display text-[19px] leading-tight text-ink">
        {t('signupNext.title', 'What happens next')}
      </h2>

      <ol className="mt-3 list-none space-y-0 p-0">
        {steps.map((s, i) => (
          <li key={s.key} className="flex gap-3 border-t border-rule py-3 first:border-t-0">
            <span
              aria-hidden
              className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border border-brass/60 bg-tile text-[12px] font-semibold tabular-nums text-ink"
            >
              {i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold text-ink">{s.title}</p>
              <p className="text-[14px] leading-snug text-muted">{s.body}</p>
              {s.link && (
                <Link
                  href={s.link.href}
                  className="mt-1 inline-flex min-h-11 items-center text-[14px] font-semibold text-action underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                >
                  {s.link.label}
                </Link>
              )}
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-2 rounded-tile border border-rule bg-wash p-3" data-testid="next-steps-docs">
        <p className="text-[14px] font-semibold text-ink">{t('signupNext.docsTitle', 'Documents you will upload')}</p>
        <ul className="mt-2 list-none space-y-1.5 p-0">
          {slots.required.map((d) => (
            <li key={d} data-slot={d} className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-ink">
              <span>{docLabel(t, d as never)}</span>
              <RequiredBadge required />
            </li>
          ))}
          {slots.optional.map((d) => (
            <li key={d} data-slot={d} className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-ink">
              <span>{docLabel(t, d as never)}</span>
              <RequiredBadge required={false} />
            </li>
          ))}
        </ul>
      </div>

      <Link
        href={signedIn ? uploadHref : loginHref}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-action px-4 text-[15px] font-semibold text-white hover:bg-action-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
      >
        <DocumentArrowUpIcon className="h-5 w-5" aria-hidden />
        {signedIn ? t('verification.applicant.cta', 'Upload your documents') : t('signupNext.cta', 'Sign in to upload my documents')}
      </Link>
      {!signedIn && (
        <p className="mt-2 text-[14px] text-muted">
          {t('signupNext.ctaNote', 'Your documents page opens after you have verified your email and signed in.')}
        </p>
      )}
    </section>
  );
}
