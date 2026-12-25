'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchMyChecklists, type Checklist } from '@/lib/verification';

/** Required slots that have a document waiting for review or already accepted. */
export function countUploaded(lists: Checklist[]): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const c of lists) {
    for (const s of c.slots ?? []) {
      if (!s.required) continue;
      total += 1;
      if (s.document && (s.document.status === 'PENDING_REVIEW' || s.document.status === 'ACCEPTED')) done += 1;
    }
  }
  return { done, total };
}

/**
 * "N of M required documents uploaded", read from GET /verification/me. Quiet on any failure:
 * the pending pages work without it.
 */
export default function UploadedProgress({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const [counts, setCounts] = useState<{ done: number; total: number } | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    fetchMyChecklists(ctl.signal)
      .then((lists) => setCounts(countUploaded(lists)))
      .catch(() => setCounts(null));
    return () => ctl.abort();
  }, []);

  if (!counts || counts.total === 0) return null;
  return (
    <div className={className} data-testid="uploaded-progress">
      <p className="text-[14px] text-ink tabular-nums">
        {t('verification.applicant.uploaded', '{{done}} of {{total}} required documents uploaded', counts)}
      </p>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-rule"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={counts.total}
        aria-valuenow={counts.done}
        aria-label={t('verification.applicant.uploadedLabel', 'Required documents uploaded')}
      >
        <div className="h-full rounded-full bg-action" style={{ width: `${(counts.done / counts.total) * 100}%` }} />
      </div>
    </div>
  );
}
