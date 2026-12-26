'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Tag } from '@/components/ui';
import { readCompleteness } from '@/lib/signupVerification';
import type { SubjectType } from '@/lib/verification';

/**
 * Compact "2/3 documents" chip for the pending lists, from `documentCompleteness` on the row
 * (back-end #250). The full sentence is visible text, not a tooltip. Renders nothing when the
 * server did not send the field.
 */
export default function DocumentCompleteness({
  value,
  subjectType,
  subjectId,
  showLink = true,
}: {
  value: unknown;
  subjectType: SubjectType;
  subjectId: string;
  /** Hide the link when the row has its own "Review documents" action. */
  showLink?: boolean;
}) {
  const { t } = useTranslation();
  const c = readCompleteness(value);
  if (!c) return null;

  const parts = [t('verification.completeness.text', '{{done}} of {{total}} required documents accepted', { done: c.requiredAccepted, total: c.requiredTotal })];
  if (c.pendingReview.length) parts.push(t('verification.completeness.pending', '{{n}} waiting for review', { n: c.pendingReview.length }));
  if (c.rejectedOrExpired.length) parts.push(t('verification.completeness.rejected', '{{n}} rejected or expired', { n: c.rejectedOrExpired.length }));
  if (c.missing.length) parts.push(t('verification.completeness.missing', '{{n}} not uploaded', { n: c.missing.length }));

  return (
    <div className="mt-1.5 space-y-1" data-testid="doc-completeness" data-complete={c.complete ? 'true' : 'false'}>
      <Tag tone={c.complete ? 'positive' : c.rejectedOrExpired.length ? 'alert' : 'neutral'}>
        {t('verification.completeness.chip', '{{done}}/{{total}} documents', { done: c.requiredAccepted, total: c.requiredTotal })}
      </Tag>
      <p className="max-w-[26ch] text-[12px] leading-snug text-muted">{parts.join('; ')}</p>
      {showLink && <Link
        href={`/super-admin/verification/${subjectType}/${subjectId}`}
        onClick={(e) => e.stopPropagation()}
        className="inline-flex min-h-11 items-center text-[12px] font-semibold text-action underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
      >
        {t('verification.completeness.review', 'Review documents')}
      </Link>}
    </div>
  );
}
