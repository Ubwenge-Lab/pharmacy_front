'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { Dialog, Skeleton, SuccessCheck } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import { notifyError, notifySuccess } from '@/lib/notify';
import {
  ERROR_DEFAULTS,
  acceptDocument,
  approveSubject,
  errorKey,
  fetchSubject,
  formatBytes,
  openDocument,
  rejectDocument,
  rejectSubject,
  type ReviewDocument,
  type SubjectDetail,
  type SubjectType,
} from '@/lib/verification';
import { BTN_DANGER, BTN_PRIMARY, BTN_SECONDARY, INPUT, StatusChip, docLabel, formatDate, toIsoDate, tomorrowInput } from './parts';

type Action =
  | { kind: 'accept'; doc: ReviewDocument }
  | { kind: 'reject'; doc: ReviewDocument }
  | { kind: 'approve' }
  | { kind: 'rejectSubject' };

const MAX = 500;

export default function SubjectReview({ type, id }: { type: SubjectType; id: string }) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const [data, setData] = useState<SubjectDetail | null>(null);
  const [failed, setFailed] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [openingId, setOpeningId] = useState<string | null>(null);
  // set after the account decision succeeds, so the decision panel can show a quiet confirmation
  const [decided, setDecided] = useState<'approved' | 'rejected' | null>(null);
  // form fields for the open dialog
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [expires, setExpires] = useState('');
  const [issuer, setIssuer] = useState('');
  const [reference, setReference] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await fetchSubject(type, id));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [type, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const begin = (a: Action) => {
    setReason('');
    setNote('');
    setExpires('');
    setIssuer(a.kind === 'accept' ? a.doc.issuer ?? '' : '');
    setReference(a.kind === 'accept' ? a.doc.referenceNumber ?? '' : '');
    setAction(a);
  };

  const fail = (e: unknown) => {
    const k = errorKey(e);
    notifyError(e, t(`verification.errors.${k}`, ERROR_DEFAULTS[k], { max: 5 }), 'vf-review');
    // review conflicts mean the record changed under us
    if (k === 'accepted' || k === 'notFound') void load();
  };

  const run = async () => {
    if (!action) return;
    setBusy(true);
    try {
      if (action.kind === 'accept') {
        await acceptDocument(action.doc.id, { expiresAt: toIsoDate(expires), issuer, referenceNumber: reference });
        notifySuccess(t('verification.accepted', 'Document accepted.'), 'vf-review');
      } else if (action.kind === 'reject') {
        await rejectDocument(action.doc.id, reason);
        notifySuccess(t('verification.rejected', 'Document rejected.'), 'vf-review');
      } else if (action.kind === 'approve') {
        await approveSubject(type, id, note);
        notifySuccess(t('verification.approved', 'Account approved.'), 'vf-review');
        setDecided('approved');
      } else {
        await rejectSubject(type, id, reason);
        notifySuccess(t('verification.subjectRejected', 'Account rejected.'), 'vf-review');
        setDecided('rejected');
      }
      setAction(null);
      await load();
    } catch (e) {
      // notifyError shows the server's own explanation (for example "documents are not complete")
      fail(e);
      setAction(null);
    } finally {
      setBusy(false);
    }
  };

  const open = async (doc: ReviewDocument) => {
    setOpeningId(doc.id);
    try {
      await openDocument(doc.id);
    } catch (e) {
      const k = errorKey(e);
      notifyError(e, t(`verification.errors.${k}`, ERROR_DEFAULTS[k], { max: 5 }), 'vf-open');
    } finally {
      setOpeningId(null);
    }
  };

  const needsReason = action?.kind === 'reject' || action?.kind === 'rejectSubject';
  const reasonOk = reason.trim().length > 0 && reason.length <= MAX;

  const dialogTitle =
    action?.kind === 'accept'
      ? t('verification.acceptTitle', 'Accept this document?')
      : action?.kind === 'reject'
        ? t('verification.rejectTitle', 'Reject this document?')
        : action?.kind === 'approve'
          ? t('verification.approveTitle', 'Approve this account?')
          : t('verification.rejectSubjectTitle', 'Reject this account?');
  const dialogBody =
    action?.kind === 'accept'
      ? t('verification.acceptBody', 'Check the details against the document. Add the expiry date if one is printed on it.')
      : action?.kind === 'reject'
        ? t('verification.rejectBody', 'The applicant will see your reason. Say what to fix.')
        : action?.kind === 'approve'
          ? t('verification.approveBody', 'The account will be allowed to operate. Required documents must be accepted first.')
          : t('verification.rejectSubjectBody', 'The applicant will see your reason.');

  if (!data && !failed) {
    return (
      <div className="space-y-5" role="status" aria-label={t('verification.loading', 'Loading…')}>
        <Skeleton className="h-11 w-40" />
        <Skeleton className="h-20 w-2/3" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-4">
            <Skeleton className="h-52 w-full" />
            <Skeleton className="h-52 w-full" />
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  const docs = data?.documents ?? [];
  const pendingDocs = docs.filter((d) => d.status === 'PENDING_REVIEW').length;
  const acceptedDocs = docs.filter((d) => d.status === 'ACCEPTED').length;
  const rejectedDocs = docs.filter((d) => d.status === 'REJECTED' || d.status === 'EXPIRED').length;
  const reviewed = docs.length - pendingDocs;
  const pct = docs.length > 0 ? Math.round((reviewed / docs.length) * 100) : 0;

  return (
    <div className="space-y-5">
      <Link
        href="/super-admin/verification"
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
      >
        <ArrowLeftIcon className="h-4 w-4" aria-hidden />
        {t('verification.backToQueue', 'Back to the queue')}
      </Link>

      {failed && !data && (
        <div role="alert" className="rounded-tile border border-rule bg-tile p-6 text-center">
          <p className="text-sm text-ink">{t('verification.subjectFailed', 'We could not load this record.')}</p>
          <button type="button" className={`${BTN_SECONDARY} mt-3`} onClick={() => void load()}>
            {t('verification.retry', 'Try again')}
          </button>
        </div>
      )}

      {data && (
        <>
          <PageHeader
            eyebrow={t(`verification.subject.${data.subjectType}`, data.subjectType)}
            title={data.subjectName}
            lede={
              <>
                {t('verification.operating', 'Account status')}: <span className="font-semibold text-ink">{data.operatingStatus}</span>
              </>
            }
            actions={<StatusChip status={data.verificationStatus} className="!min-h-9 !text-sm" />}
          />

          {data.verificationReason && (
            <p role="note" className="rounded-control border-l-2 border-accent bg-accent-wash px-3 py-2 text-sm text-alert">
              {data.verificationReason}
            </p>
          )}

          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section aria-labelledby={`${uid}-docs`} className="min-w-0 lg:col-start-1 lg:row-start-1">
              <h2 id={`${uid}-docs`} className="mb-3 font-display text-[20px] text-ink">
                {t('verification.documents', 'Documents')}
              </h2>
              {docs.length === 0 && <p className="text-sm text-muted">{t('verification.noDocs', 'No documents sent yet.')}</p>}
              <ul className="space-y-4">
                {docs.map((d, i) => (
                  <li
                    key={d.id}
                    className="vf-rise rounded-tile border border-rule bg-tile p-4 sm:p-5"
                    style={{ ['--vf-i' as string]: Math.min(i, 8) }}
                    data-doc-id={d.id}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-display text-[17px] leading-snug text-ink">{docLabel(t, d.docType)}</h3>
                      <StatusChip status={d.status} />
                    </div>
                    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                      <dt className="text-muted">{t('verification.file', 'File')}</dt>
                      <dd className="font-medium tabular-nums text-ink">
                        {d.contentType === 'application/pdf' ? 'PDF' : d.contentType.replace('image/', '').toUpperCase()} · {formatBytes(d.sizeBytes)}
                      </dd>
                      <dt className="text-muted">{t('verification.uploaded', 'Sent')}</dt>
                      <dd className="font-medium tabular-nums text-ink">{formatDate(d.createdAt, i18n?.language)}</dd>
                      {d.issuer && (<><dt className="text-muted">{t('verification.issuer', 'Issued by')}</dt><dd className="font-medium text-ink">{d.issuer}</dd></>)}
                      {d.referenceNumber && (<><dt className="text-muted">{t('verification.reference', 'Reference number')}</dt><dd className="font-medium text-ink tabular-nums">{d.referenceNumber}</dd></>)}
                      {d.expiresAt && (<><dt className="text-muted">{t('verification.expiresOn', 'Expires')}</dt><dd className="font-medium tabular-nums text-ink">{formatDate(d.expiresAt, i18n?.language)}</dd></>)}
                    </dl>
                    {d.status === 'REJECTED' && d.rejectionReason && (
                      <p role="note" className="mt-3 rounded-control border-l-2 border-accent bg-accent-wash px-3 py-2 text-sm text-alert">
                        {d.rejectionReason}
                      </p>
                    )}
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button type="button" className={BTN_SECONDARY} disabled={openingId === d.id} onClick={() => void open(d)}>
                        {openingId === d.id ? t('verification.opening', 'Opening…') : t('verification.open', 'Open')}
                      </button>
                      {d.status === 'PENDING_REVIEW' && (
                        <>
                          <button type="button" className={BTN_PRIMARY} onClick={() => begin({ kind: 'accept', doc: d })}>
                            {t('verification.accept', 'Accept')}
                          </button>
                          <button type="button" className={BTN_DANGER} onClick={() => begin({ kind: 'reject', doc: d })}>
                            {t('verification.reject', 'Reject')}
                          </button>
                        </>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <aside
              aria-labelledby={`${uid}-decision`}
              className="rounded-tile border border-rule bg-tile p-4 sm:p-5 lg:sticky lg:top-4 lg:col-start-2 lg:row-start-1"
            >
              <h2 id={`${uid}-decision`} className="font-display text-[20px] text-ink">
                {t('verification.decision', 'Decision')}
              </h2>

              <div className="mt-3">
                <div className="flex items-baseline justify-between text-sm">
                  <span className="text-muted">{t('verification.reviewedCount', 'Documents reviewed')}</span>
                  <span className="font-semibold tabular-nums text-ink">
                    {reviewed} / {docs.length}
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label={t('verification.reviewedCount', 'Documents reviewed')}
                  aria-valuemin={0}
                  aria-valuemax={docs.length}
                  aria-valuenow={reviewed}
                  className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-rule"
                >
                  <div className="vf-bar h-full rounded-full bg-action" style={{ width: `${pct}%` }} />
                </div>
                <p className="mt-2 text-[14px] text-muted tabular-nums">
                  {acceptedDocs} {t('verification.status.ACCEPTED', 'Accepted').toLowerCase()} · {pendingDocs}{' '}
                  {t('verification.status.PENDING_REVIEW', 'In review').toLowerCase()} · {rejectedDocs}{' '}
                  {t('verification.status.REJECTED', 'Rejected').toLowerCase()}
                </p>
              </div>

              {decided ? (
                <div role="status" className="mt-4 flex items-center gap-3 rounded-control bg-wash px-3 py-3">
                  {decided === 'approved' ? <SuccessCheck size={32} /> : null}
                  <p className="text-sm font-semibold text-ink">
                    {decided === 'approved'
                      ? t('verification.approved', 'Account approved.')
                      : t('verification.subjectRejected', 'Account rejected.')}
                  </p>
                </div>
              ) : (
                pendingDocs > 0 && (
                  <p className="mt-4 text-[14px] leading-relaxed text-muted">
                    {t('verification.decisionHint', 'Review every document first. Approval needs the required documents accepted.')}
                  </p>
                )
              )}

              <div className="mt-4 flex flex-col gap-2">
                <button type="button" className={`${BTN_PRIMARY} w-full`} onClick={() => begin({ kind: 'approve' })}>
                  {t('verification.approve', 'Approve account')}
                </button>
                <button type="button" className={`${BTN_DANGER} w-full`} onClick={() => begin({ kind: 'rejectSubject' })}>
                  {t('verification.rejectAccount', 'Reject account')}
                </button>
              </div>
            </aside>
          </div>
        </>
      )}

      <Dialog
        open={!!action}
        onClose={() => !busy && setAction(null)}
        title={dialogTitle}
        description={dialogBody}
        footer={
          <>
            <button type="button" className={BTN_SECONDARY} disabled={busy} onClick={() => setAction(null)}>
              {t('verification.cancel', 'Cancel')}
            </button>
            <button
              type="button"
              className={needsReason ? BTN_DANGER : BTN_PRIMARY}
              disabled={busy || (needsReason && !reasonOk)}
              onClick={() => void run()}
            >
              {busy
                ? t('verification.working', 'Working…')
                : action?.kind === 'accept'
                  ? t('verification.accept', 'Accept')
                  : action?.kind === 'approve'
                    ? t('verification.approve', 'Approve account')
                    : needsReason
                      ? t('verification.reject', 'Reject')
                      : ''}
            </button>
          </>
        }
      >
        {action?.kind === 'accept' && (
          <div className="grid gap-3">
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink" htmlFor={`${uid}-iss`}>
              {t('verification.issuer', 'Issued by')}
              <input id={`${uid}-iss`} className={INPUT} maxLength={200} value={issuer} onChange={(e) => setIssuer(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink" htmlFor={`${uid}-ref`}>
              {t('verification.reference', 'Reference number')}
              <input id={`${uid}-ref`} className={INPUT} maxLength={100} value={reference} onChange={(e) => setReference(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink" htmlFor={`${uid}-exp`}>
              {t('verification.expires', 'Expiry date (if printed on it)')}
              <input id={`${uid}-exp`} type="date" className={INPUT} min={tomorrowInput()} value={expires} onChange={(e) => setExpires(e.target.value)} />
            </label>
          </div>
        )}
        {needsReason && (
          <label className="flex flex-col gap-1 text-sm font-semibold text-ink" htmlFor={`${uid}-reason`}>
            {t('verification.reason', 'Reason')}
            <textarea
              id={`${uid}-reason`}
              rows={4}
              maxLength={MAX}
              required
              aria-describedby={`${uid}-count`}
              className={`${INPUT} resize-none`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <span id={`${uid}-count`} className="text-[14px] font-normal text-muted tabular-nums">
              {reason.length}/{MAX}
            </span>
          </label>
        )}
        {action?.kind === 'approve' && (
          <label className="flex flex-col gap-1 text-sm font-semibold text-ink" htmlFor={`${uid}-note`}>
            {t('verification.note', 'Internal note (optional)')}
            <textarea id={`${uid}-note`} rows={3} maxLength={MAX} className={`${INPUT} resize-none`} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        )}
      </Dialog>
    </div>
  );
}
