'use client';

import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpTrayIcon, CameraIcon, DocumentIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { cn } from '@/components/ui';
import { notifySuccess } from '@/lib/notify';
import {
  DEFAULT_TYPES,
  ERROR_DEFAULTS,
  errorKey,
  formatBytes,
  maxMb,
  uploadDocument,
  validateFile,
  type Checklist,
  type DocType,
} from '@/lib/verification';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT, tomorrowInput, toIsoDate } from './parts';

interface Props {
  checklist: Checklist;
  docType: DocType;
  disabled?: boolean;
  onUploaded: () => void;
  onCancel?: () => void;
}

/** Drag and drop, file picker and (on phones) camera capture; checks the file before sending. */
export default function UploadZone({ checklist, docType, disabled, onUploaded, onCancel }: Props) {
  const { t } = useTranslation();
  const uid = useId();
  const pick = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [over, setOver] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [issuer, setIssuer] = useState('');
  const [reference, setReference] = useState('');
  const [expires, setExpires] = useState('');

  const limits = { maxFileBytes: checklist.maxFileBytes, allowedContentTypes: checklist.allowedContentTypes };
  const max = maxMb(checklist.maxFileBytes || 5 * 1024 * 1024);
  const accept = (checklist.allowedContentTypes?.length ? checklist.allowedContentTypes : DEFAULT_TYPES).join(',');
  const busy = progress !== null;
  const showIssuer = docType === 'SECTOR_LICENCE';
  const showReference = docType !== 'OWNER_ID_OR_PASSPORT';

  const take = (f: File | undefined | null) => {
    if (!f || busy) return;
    const bad = validateFile(f, limits);
    if (bad) {
      setFile(null);
      setProblem(
        bad === 'size'
          ? t('verification.errors.tooLarge', 'That file is too large. The limit is {{max}} MB.', { max })
          : bad === 'empty'
            ? t('verification.errors.empty', 'That file is empty. Choose another one.')
            : t('verification.errors.type', 'Use a PDF, JPEG, PNG or WebP file.'),
      );
      return;
    }
    setProblem(null);
    setFile(f);
  };

  const send = async () => {
    if (!file || busy) return;
    setProblem(null);
    setProgress(0);
    try {
      await uploadDocument(
        checklist,
        { file, docType, issuer, referenceNumber: reference, expiresAt: toIsoDate(expires) },
        setProgress,
      );
      notifySuccess(t('verification.sent', 'Sent for review.'), `vf-up-${docType}`);
      setFile(null);
      setIssuer('');
      setReference('');
      setExpires('');
      onUploaded();
    } catch (e) {
      const key = errorKey(e);
      setProblem(t(`verification.errors.${key}`, ERROR_DEFAULTS[key], { max }));
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="mt-4">
      {!file && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (!disabled) take(e.dataTransfer.files?.[0]);
          }}
          data-testid="dropzone"
          className={cn(
            'rounded-control border border-dashed px-4 py-5 text-center transition-colors duration-150',
            over ? 'border-action bg-wash' : 'border-rule-strong bg-canvas',
            disabled && 'opacity-60',
          )}
        >
          <ArrowUpTrayIcon className="mx-auto h-6 w-6 text-action" aria-hidden />
          <p className="mt-2 text-sm text-ink">
            {t('verification.dropHere', 'Drag a file here, or choose one.')}
          </p>
          <p className="mt-1 text-[14px] text-muted">
            {t('verification.fileRules', 'PDF, JPEG, PNG or WebP, up to {{max}} MB.', { max })}
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <button type="button" disabled={disabled} onClick={() => pick.current?.click()} className={BTN_SECONDARY}>
              {t('verification.chooseFile', 'Choose a file')}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => cam.current?.click()}
              className={cn(BTN_SECONDARY, 'hidden [@media(pointer:coarse)]:inline-flex')}
            >
              <CameraIcon className="h-5 w-5" aria-hidden />
              {t('verification.takePhoto', 'Take a photo')}
            </button>
            {onCancel && (
              <button type="button" onClick={onCancel} className={cn(BTN_SECONDARY, 'border-transparent text-muted')}>
                {t('verification.cancel', 'Cancel')}
              </button>
            )}
          </div>
          <input
            ref={pick}
            type="file"
            accept={accept}
            className="sr-only"
            tabIndex={-1}
            aria-label={t('verification.chooseFile', 'Choose a file')}
            data-testid="file-input"
            onChange={(e) => {
              take(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <input
            ref={cam}
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            data-testid="camera-input"
            onChange={(e) => {
              take(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
      )}

      {file && (
        <div className="rounded-control border border-rule bg-canvas p-3">
          <div className="flex items-center gap-3">
            <DocumentIcon className="h-6 w-6 shrink-0 text-action" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{file.name}</p>
              <p className="text-[14px] text-muted tabular-nums">{formatBytes(file.size)}</p>
            </div>
            {!busy && (
              <button
                type="button"
                onClick={() => setFile(null)}
                aria-label={t('verification.removeChosen', 'Remove the chosen file')}
                className="inline-flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-tile hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              >
                <XMarkIcon className="h-5 w-5" aria-hidden />
              </button>
            )}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {showIssuer && (
              <label className="flex flex-col gap-1 text-sm font-semibold text-ink" htmlFor={`${uid}-issuer`}>
                {t('verification.issuer', 'Issued by')}
                <input
                  id={`${uid}-issuer`}
                  className={INPUT}
                  maxLength={200}
                  value={issuer}
                  disabled={busy}
                  onChange={(e) => setIssuer(e.target.value)}
                  placeholder={t('verification.issuerHint', 'For example, Rwanda FDA')}
                />
              </label>
            )}
            {showReference && (
              <label className="flex flex-col gap-1 text-sm font-semibold text-ink" htmlFor={`${uid}-ref`}>
                {t('verification.reference', 'Reference number')}
                <input
                  id={`${uid}-ref`}
                  className={INPUT}
                  maxLength={100}
                  value={reference}
                  disabled={busy}
                  onChange={(e) => setReference(e.target.value)}
                />
              </label>
            )}
            <label className="flex flex-col gap-1 text-sm font-semibold text-ink" htmlFor={`${uid}-exp`}>
              {t('verification.expires', 'Expiry date (if printed on it)')}
              <input
                id={`${uid}-exp`}
                type="date"
                className={INPUT}
                min={tomorrowInput()}
                value={expires}
                disabled={busy}
                onChange={(e) => setExpires(e.target.value)}
              />
            </label>
          </div>

          {busy && (
            <div className="mt-3">
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress ?? 0}
                aria-label={t('verification.uploading', 'Uploading…')}
                className="h-2 overflow-hidden rounded-full bg-rule"
              >
                <div className="vf-bar h-full rounded-full bg-action" style={{ width: `${progress ?? 0}%` }} />
              </div>
              <p className="mt-1 text-[14px] text-muted tabular-nums" aria-live="polite">
                {t('verification.uploadingPct', 'Uploading… {{pct}}%', { pct: progress ?? 0 })}
              </p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy || disabled} onClick={send} className={BTN_PRIMARY}>
              {t('verification.send', 'Send for review')}
            </button>
            {!busy && (
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setProblem(null);
                  onCancel?.();
                }}
                className={cn(BTN_SECONDARY, 'border-transparent text-muted')}
              >
                {t('verification.cancel', 'Cancel')}
              </button>
            )}
          </div>
        </div>
      )}

      {problem && (
        <p role="alert" className="mt-2 rounded-control border-l-2 border-accent bg-accent-wash px-3 py-2 text-sm text-alert">
          {problem}
        </p>
      )}
    </div>
  );
}
