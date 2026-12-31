'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import api from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useTranslation } from 'react-i18next';

interface ScanRow {
  id: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

const MAX_BYTES = 8 * 1024 * 1024;

/**
 * Scans of one prescription, served through the API (short-lived signed URLs).
 * `canUpload` is for the owning patient; staff views are read-only.
 */
export default function PrescriptionScanPanel({
  prescriptionId,
  canUpload = false,
}: {
  prescriptionId: string;
  canUpload?: boolean;
}) {
  const { t } = useTranslation();
  const [scans, setScans] = useState<ScanRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/scans/prescription/${prescriptionId}`);
      setScans(Array.isArray(res.data) ? res.data : []);
    } catch {
      setScans([]);
    }
  }, [prescriptionId]);

  useEffect(() => {
    void load();
  }, [load]);

  const open = async (id: string) => {
    // Open the tab first (user gesture), then point it at the signed URL.
    const win = window.open('', '_blank');
    try {
      const res = await api.get(`/scans/${id}/url`);
      if (win) {
        win.opener = null;
        win.location.href = res.data.url;
      } else {
        window.location.href = res.data.url;
      }
    } catch (e) {
      win?.close();
      notifyError(e, t('lfPrescriptionScanPanel.couldNotOpenTheScan', 'Could not open the scan'));
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      notifyError(new Error(t('lfPrescriptionScanPanel.fileIsLargerThan8', 'File is larger than 8 MB')), t('lfPrescriptionScanPanel.fileIsLargerThan8', 'File is larger than 8 MB'));
      return;
    }
    const form = new FormData();
    form.append('file', file);
    form.append('prescriptionId', prescriptionId);
    setBusy(true);
    try {
      await api.post('/scans', form);
      notifySuccess(t('lfPrescriptionScanPanel.scanUploaded', 'Scan uploaded'));
      await load();
    } catch (e) {
      notifyError(e, t('lfPrescriptionScanPanel.uploadFailedUseAPdf', 'Upload failed. Use a PDF, JPEG, PNG or WebP up to 8 MB'));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const remove = async (id: string) => {
    try {
      await api.delete(`/scans/${id}`);
      notifySuccess(t('lfPrescriptionScanPanel.scanDeleted', 'Scan deleted'));
      await load();
    } catch (e) {
      notifyError(e, t('lfPrescriptionScanPanel.couldNotDeleteTheScan', 'Could not delete the scan'));
    }
  };

  return (
    <div className="space-y-1.5 text-[14px]">
      {scans === null ? (
        <span className="text-muted">{t('shared.loadingScan', 'Loading scan...')}</span>
      ) : scans.length === 0 ? (
        <span className="text-muted">{t('shared.noScanUploaded', 'No scan uploaded')}</span>
      ) : (
        scans.map((s, i) => (
          <div key={s.id} className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void open(s.id)}
              className="text-action underline-offset-2 hover:underline"
            >
              {t('shared.viewScan', 'View scan')}{scans.length > 1 ? ` ${i + 1}` : ''}
            </button>
            {canUpload && (
              <button
                type="button"
                onClick={() => void remove(s.id)}
                className="text-muted underline-offset-2 hover:underline"
              >
                {t('shared.delete', 'Delete')}
              </button>
            )}
          </div>
        ))
      )}
      {canUpload && (
        <div>
          <input
            ref={input}
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            className="sr-only"
            id={`scan-${prescriptionId}`}
            onChange={(e) => void upload(e.target.files?.[0])}
          />
          <label
            htmlFor={`scan-${prescriptionId}`}
            className={`inline-block cursor-pointer rounded-control border border-action px-2.5 py-1 font-semibold text-action ${busy ? 'pointer-events-none opacity-60' : ''}`}
          >
            {busy ? t('shared.uploading', 'Uploading...') : scans && scans.length ? t('shared.addAnotherScan', 'Add another scan') : t('shared.uploadScan', 'Upload scan')}
          </label>
        </div>
      )}
    </div>
  );
}
