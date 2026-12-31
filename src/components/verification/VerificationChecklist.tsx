'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ShieldCheckIcon } from '@heroicons/react/24/outline';
import { EmptyState } from '@/components/ui';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { fetchMyChecklists, type Checklist } from '@/lib/verification';
import DocumentSlotCard from './DocumentSlotCard';
import { BTN_SECONDARY, StatusChip } from './parts';

/** The applicant's checklist: GET /verification/me, one block per subject (normally one). */
export default function VerificationChecklist() {
  const { t } = useTranslation();
  const [lists, setLists] = useState<Checklist[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (quiet = false) => {
    if (!quiet) setFailed(false);
    try {
      setLists(await fetchMyChecklists());
      setFailed(false);
    } catch {
      if (!quiet) setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-muted">
          <span aria-hidden className="mr-2 inline-block h-px w-6 translate-y-[-3px] bg-brass align-middle" />
          {t('verification.eyebrow', 'Account')}
        </p>
        <h1 className="mt-1 font-display text-[28px] leading-[1.15] tracking-[-0.022em] text-ink">
          {t('verification.title', 'Verification')}
        </h1>
        <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-muted">
          {t(
            'verification.lede',
            'Send the documents below so we can confirm who you are. A person reads each one. Only you and our review team can see them.',
          )}
        </p>
      </header>

      {lists === null && !failed && (
        <div className="flex justify-center py-16" role="status" aria-label={t('verification.loading', 'Loading…')}>
          <LoadingSpinner />
        </div>
      )}

      {failed && (
        <div role="alert" className="rounded-tile border border-rule bg-tile p-6 text-center">
          <p className="text-sm text-ink">{t('verification.loadFailed', 'We could not load your documents.')}</p>
          <button type="button" className={`${BTN_SECONDARY} mt-3`} onClick={() => void load()}>
            {t('verification.retry', 'Try again')}
          </button>
        </div>
      )}

      {lists?.length === 0 && (
        <div className="rounded-tile border border-rule bg-tile">
          <EmptyState
            icon={<ShieldCheckIcon className="h-10 w-10" />}
            title={t('verification.none', 'Nothing to verify yet')}
            description={t('verification.noneBody', 'Your account is not linked to a pharmacy, hospital or branch that needs documents.')}
          />
        </div>
      )}

      {lists?.map((c) => {
        const required = c.slots.filter((s) => s.required);
        const done = required.filter((s) => s.document?.status === 'ACCEPTED').length;
        return (
          <section key={`${c.subjectType}:${c.subjectId}`} aria-label={c.subjectName} className="space-y-4">
            <div className="rounded-tile border border-rule bg-tile p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[14px] text-muted">{t(`verification.subject.${c.subjectType}`, c.subjectType)}</p>
                  <h2 className="font-display text-[20px] leading-tight text-ink">{c.subjectName}</h2>
                </div>
                <StatusChip status={c.verificationStatus} className="!min-h-9 !text-sm" />
              </div>
              <p className="mt-3 text-sm text-muted tabular-nums">
                {t('verification.progress', '{{done}} of {{total}} required documents accepted', { done, total: required.length })}
              </p>
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-rule"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={required.length}
                aria-valuenow={done}
                aria-label={t('verification.progressLabel', 'Required documents accepted')}
              >
                <div className="vf-bar h-full rounded-full bg-action" style={{ width: `${required.length ? (done / required.length) * 100 : 0}%` }} />
              </div>
              {c.verificationReason && ['REJECTED', 'EXPIRED'].includes(c.verificationStatus) && (
                <p role="note" className="mt-3 rounded-control border-l-2 border-accent bg-accent-wash px-3 py-2 text-sm text-alert">
                  {c.verificationReason}
                </p>
              )}
              {c.inheritsFromPharmacy && (
                <p className="mt-3 text-sm text-muted">
                  {t('verification.inherits', 'The other documents are covered by your pharmacy. A branch only needs its own licence.')}
                </p>
              )}
              {!c.storageConfigured && (
                <p role="status" className="mt-3 rounded-control border border-rule bg-canvas px-3 py-2 text-sm text-muted">
                  {t('verification.errors.unavailable', 'Document uploads are not available right now. Please try again later.')}
                </p>
              )}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              {c.slots.map((s, i) => (
                <DocumentSlotCard
                  key={s.docType}
                  checklist={c}
                  docType={s.docType}
                  label={s.label}
                  required={s.required}
                  document={s.document}
                  index={i}
                  onChanged={() => void load(true)}
                />
              ))}
              <DocumentSlotCard
                checklist={c}
                docType="OTHER"
                required={false}
                documents={c.otherDocuments}
                index={c.slots.length}
                onChanged={() => void load(true)}
              />
            </div>
          </section>
        );
      })}
    </div>
  );
}
