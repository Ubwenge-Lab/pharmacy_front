'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DocumentTextIcon } from '@heroicons/react/24/outline';
import { Dialog } from '@/components/ui';
import { notifyError, notifySuccess } from '@/lib/notify';
import {
  ERROR_DEFAULTS,
  deleteDocument,
  errorKey,
  formatBytes,
  maxMb,
  type Checklist,
  type DocType,
  type VerificationDocument,
} from '@/lib/verification';
import UploadZone from './UploadZone';
import { BTN_DANGER, BTN_PRIMARY, BTN_SECONDARY, RequiredBadge, StatusChip, docLabel, formatDate } from './parts';

interface Props {
  checklist: Checklist;
  docType: DocType;
  label?: string;
  required: boolean;
  /** one document for a normal slot; the OTHER slot passes its list instead */
  document?: VerificationDocument | null;
  documents?: VerificationDocument[];
  index?: number;
  onChanged: () => void;
}

const canRemove = (d: VerificationDocument) => d.status === 'PENDING_REVIEW' || d.status === 'REJECTED';

function Facts({ doc }: { doc: VerificationDocument }) {
  const { t, i18n } = useTranslation();
  const rows: Array<[string, string]> = [];
  rows.push([
    t('verification.file', 'File'),
    `${doc.contentType === 'application/pdf' ? 'PDF' : doc.contentType.replace('image/', '').toUpperCase()} · ${formatBytes(doc.sizeBytes)}`,
  ]);
  rows.push([t('verification.uploaded', 'Sent'), formatDate(doc.createdAt, i18n?.language)]);
  if (doc.issuer) rows.push([t('verification.issuer', 'Issued by'), doc.issuer]);
  if (doc.referenceNumber) rows.push([t('verification.reference', 'Reference number'), doc.referenceNumber]);
  if (doc.expiresAt) rows.push([t('verification.expiresOn', 'Expires'), formatDate(doc.expiresAt, i18n?.language)]);
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="min-w-0 break-words font-medium text-ink tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function DocumentSlotCard({ checklist, docType, label, required, document, documents, index = 0, onChanged }: Props) {
  const { t } = useTranslation();
  const isOther = docType === 'OTHER';
  const docs = isOther ? (documents ?? []) : document ? [document] : [];
  const [replacing, setReplacing] = useState(false);
  const [removing, setRemoving] = useState<VerificationDocument | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  const only = !isOther ? document ?? null : null;
  const uploadsOff = !checklist.storageConfigured;
  // Uploading again replaces PENDING_REVIEW, REJECTED or expired documents; ACCEPTED ones stay.
  const canUpload = isOther || !only || only.status !== 'ACCEPTED';
  const showZone = canUpload && !uploadsOff && (isOther ? replacing : !only || replacing);
  const title = isOther ? t('verification.otherTitle', 'Other supporting documents') : docLabel(t, docType, label);
  const max = maxMb(checklist.maxFileBytes || 5 * 1024 * 1024);

  const doRemove = async () => {
    if (!removing) return;
    setRemoveBusy(true);
    try {
      await deleteDocument(checklist, removing.id);
      notifySuccess(t('verification.removed', 'Document removed.'), 'vf-rm');
      setRemoving(null);
      onChanged();
    } catch (e) {
      const k = errorKey(e);
      notifyError(e, t(`verification.errors.${k}`, ERROR_DEFAULTS[k], { max }), 'vf-rm');
      setRemoving(null);
      if (k === 'notFound' || k === 'accepted') onChanged();
    } finally {
      setRemoveBusy(false);
    }
  };

  return (
    <article
      className="vf-rise rounded-tile border border-rule bg-tile p-4 sm:p-5"
      style={{ ['--vf-i' as string]: index }}
      data-doc-type={docType}
      aria-labelledby={`vf-${docType}-title`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0 flex-1">
          <h3 id={`vf-${docType}-title`} className="font-display text-[17px] leading-snug tracking-[-0.01em] text-ink">
            {title}
          </h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {!isOther && <RequiredBadge required={required} />}
          </div>
        </div>
        {!isOther && only && <StatusChip status={only.status} />}
      </div>

      <p className="mt-2.5 text-sm leading-relaxed text-muted">{t(`verification.docs.${docType}.help`, '')}</p>

      {!isOther && only && <Facts doc={only} />}
      {!isOther && only?.status === 'REJECTED' && only.rejectionReason && (
        <p role="note" className="mt-3 rounded-control border-l-2 border-accent bg-accent-wash px-3 py-2 text-sm text-alert">
          <span className="font-semibold">{t('verification.rejectedBecause', 'Why it was not accepted:')}</span>{' '}
          {only.rejectionReason}
        </p>
      )}
      {!isOther && only?.status === 'EXPIRED' && (
        <p role="note" className="mt-3 rounded-control border-l-2 border-accent bg-accent-wash px-3 py-2 text-sm text-alert">
          {t('verification.expiredNote', 'This document has expired. Upload a current one.')}
        </p>
      )}
      {!isOther && only?.status === 'PENDING_REVIEW' && (
        <p className="mt-3 text-sm text-muted">{t('verification.pendingNote', 'We received it. A reviewer will check it by hand.')}</p>
      )}
      {!isOther && only?.status === 'ACCEPTED' && (
        <p className="mt-3 text-sm text-muted">{t('verification.acceptedNote', 'Accepted documents are kept. Contact support if something changed.')}</p>
      )}

      {isOther && docs.length > 0 && (
        <ul className="mt-3 divide-y divide-rule rounded-control border border-rule">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
              <DocumentTextIcon className="h-5 w-5 shrink-0 text-muted" aria-hidden />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium text-ink tabular-nums">
                  {(d.contentType === 'application/pdf' ? 'PDF' : d.contentType.replace('image/', '').toUpperCase())} · {formatBytes(d.sizeBytes)}
                </p>
                {d.status === 'REJECTED' && d.rejectionReason && <p className="text-alert">{d.rejectionReason}</p>}
              </div>
              <StatusChip status={d.status} />
              {canRemove(d) && (
                <button type="button" className={BTN_DANGER} onClick={() => setRemoving(d)}>
                  {t('verification.remove', 'Remove')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {uploadsOff && canUpload && (
        <p role="status" className="mt-3 rounded-control border border-rule bg-canvas px-3 py-2 text-sm text-muted">
          {t('verification.errors.unavailable', ERROR_DEFAULTS.unavailable)}
        </p>
      )}

      {!showZone && canUpload && !uploadsOff && (
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={only ? BTN_SECONDARY : BTN_PRIMARY} onClick={() => setReplacing(true)}>
            {isOther
              ? t('verification.addOther', 'Add a document')
              : only
                ? t('verification.replace', 'Replace')
                : t('verification.upload', 'Upload')}
          </button>
          {!isOther && only && canRemove(only) && (
            <button type="button" className={BTN_DANGER} onClick={() => setRemoving(only)}>
              {t('verification.remove', 'Remove')}
            </button>
          )}
        </div>
      )}

      {showZone && (
        <UploadZone
          checklist={checklist}
          docType={docType}
          onCancel={only || isOther ? () => setReplacing(false) : undefined}
          onUploaded={() => {
            setReplacing(false);
            onChanged();
          }}
        />
      )}

      <Dialog
        open={!!removing}
        onClose={() => !removeBusy && setRemoving(null)}
        title={t('verification.removeTitle', 'Remove this document?')}
        description={t('verification.removeBody', 'It will be deleted. You can send another one at any time.')}
        footer={
          <>
            <button type="button" className={BTN_SECONDARY} onClick={() => setRemoving(null)} disabled={removeBusy}>
              {t('verification.cancel', 'Cancel')}
            </button>
            <button type="button" className={BTN_DANGER} onClick={doRemove} disabled={removeBusy}>
              {removeBusy ? t('verification.removing', 'Removing…') : t('verification.remove', 'Remove')}
            </button>
          </>
        }
      />
    </article>
  );
}
