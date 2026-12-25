'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { DocumentArrowUpIcon } from '@heroicons/react/24/outline';
import UploadedProgress from './UploadedProgress';

/** The prominent "send your documents" call to action on the status pages. */
export default function UploadDocumentsCta({ href }: { href: string }) {
  const { t } = useTranslation();
  return (
    <div className="mb-4 rounded-tile border border-rule bg-wash p-4" data-testid="upload-docs-cta">
      <p className="text-sm font-semibold text-ink">
        {t('verification.applicant.ctaTitle', 'Speed up your review')}
      </p>
      <p className="mt-1 text-sm leading-relaxed text-muted">
        {t('verification.applicant.ctaBody', 'Upload your registration and licence documents so a reviewer can confirm them.')}
      </p>
      <UploadedProgress className="mt-3" />
      <Link
        href={href}
        className="mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-control bg-action px-4 text-[15px] font-semibold text-white hover:bg-action-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
      >
        <DocumentArrowUpIcon className="h-5 w-5" aria-hidden />
        {t('verification.applicant.cta', 'Upload your documents')}
      </Link>
    </div>
  );
}
