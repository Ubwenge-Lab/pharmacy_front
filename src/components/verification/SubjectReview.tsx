'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import { Dialog } from '@/components/ui';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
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
      } else {
        await rejectSubject(type, id, reason);
        notifySuccess(t('verification.subjectRejected', 'Account rejected.'), 'vf-review');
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
      <div className="flex justify-center py-16" role="status" aria-label={t('verification.loading', 'Loading…')}>
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
          <header className="rounded-tile border border-rule bg-tile p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] text-muted">{t(`verification.subject.${data.subjectType}`, data.subjectType)}</p>
                <h1 className="font-display text-[26px] leading-tight tracking-[-0.02em] text-ink">{data.subjectName}</h1>
                <p className="mt-1 text-sm text-muted">
                  {t('verification.operating', 'Account status')}: <span className="font-semibold text-ink">{data.operatingStatus}</span>
                </p>
              </div>
              <StatusChip status={data.verificationStatus} className="!min-h-9 !text-sm" />
            </div>
            {data.verificationReason && (
              <p role="note" className="mt-3 rounded-control border-l-2 border-accent bg-accent-wash px-3 py-2 text-sm text-alert">
                {data.verificationReason}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className={BTN_PRIMARY} onClick={() => begin({ kind: 'approve' })}>
                {t('verification.approve', 'Approve account')}
              </button>
              <button type="button" className={BTN_DANGER} onClick={() => begin({ kind: 'rejectSubject' })}>
                {t('verification.rejectAccount', 'Reject account')}
              </button>
            </div>
          </header>

          <h2 className="font-display text-[20px] text-ink">{t('verification.documents', 'Documents')}</h2>
          {data.documents.length === 0 && <p className="text-sm text-muted">{t('verification.noDocs', 'No documents sent yet.')}</p>}
          <ul className="grid gap-4 lg:grid-cols-2">
            {data.documents.map((d, i) => (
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
            <span id={`${uid}-count`} className="text-[13px] font-normal text-muted tabular-nums">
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
