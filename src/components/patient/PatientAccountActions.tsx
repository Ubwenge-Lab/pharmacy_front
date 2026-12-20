// src/components/patient/PatientAccountActions.tsx

'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { removeAuthTokens, clearUserCache } from '@/lib/auth';
import { Button, Dialog, Field, Input, Panel } from '@/components/ui';

/**
 * Account-level controls on the patient Security tab.
 *
 *  - "Download my data" calls GET /patients/me/export and saves the JSON file.
 *  - "Delete account" opens a confirmation dialog that requires the typed word
 *    DELETE, explains what is kept under an anonymous record, and calls
 *    DELETE /patients/me with { confirm: 'DELETE', reason? }.
 *
 * A delete is never auto-retried (a retry would just 404 after the first success).
 */

function today() {
  return new Date().toISOString().slice(0, 10);
}

export default function PatientAccountActions() {
  const { t } = useTranslation();
  const router = useRouter();

  const [exporting, setExporting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [reason, setReason] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function handleExport() {
    setExporting(true);
    try {
      const res = await api.get('/patients/me/export');
      const payload = (res.data as unknown as { data?: unknown })?.data ?? res.data;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `evuze-my-data-${today()}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(t('profile2.dataDownloaded', 'Your data has been downloaded.'));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setExporting(false);
    }
  }

  function closeDialog() {
    if (deleting) return;
    setDeleteOpen(false);
    setConfirmText('');
    setReason('');
  }

  async function handleDelete() {
    if (confirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    try {
      const body: { confirm: string; reason?: string } = { confirm: 'DELETE' };
      const trimmed = reason.trim();
      if (trimmed) body.reason = trimmed;
      await api.delete('/patients/me', { data: body });
      removeAuthTokens();
      clearUserCache();
      try {
        localStorage.removeItem('language');
      } catch {
        /* storage may be unavailable */
      }
      setDeleteOpen(false);
      toast.success(t('profile2.accountDeleted', 'Your account has been deleted.'));
      router.push('/');
    } catch (error) {
      toast.error(getErrorMessage(error));
      setDeleting(false);
    }
  }

  const readyToDelete = confirmText.trim().toUpperCase() === 'DELETE';

  return (
    <Panel className="space-y-3 p-3">
      <div>
        <p className="text-[12.5px] font-semibold text-ink">{t('profile2.yourData', 'Your data')}</p>
        <p className="text-[11px] text-muted">
          {t(
            'profile2.yourDataNote',
            'Download a copy of your account, profile, appointments, orders, prescriptions and invoices. Deleting your account is permanent.',
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" loading={exporting} onClick={() => void handleExport()}>
          {t('profile2.downloadMyData', 'Download my data')}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="text-alert"
          onClick={() => setDeleteOpen(true)}
        >
          {t('profile2.deleteAccount', 'Delete account')}
        </Button>
      </div>

      <Dialog
        open={deleteOpen}
        onClose={closeDialog}
        title={t('profile2.deleteAccountTitle', 'Delete your account?')}
        description={t(
          'profile2.deleteAccountBody',
          'Your sign-in and identity are erased. Your appointments, prescriptions and invoices stay on record anonymously so the pharmacy and hospital can keep their books.',
        )}
        footer={
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={closeDialog} disabled={deleting}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              type="button"
              variant="danger"
              loading={deleting}
              disabled={!readyToDelete || deleting}
              onClick={() => void handleDelete()}
            >
              {t('profile2.deleteAccountConfirm', 'Delete account')}
            </Button>
          </div>
        }
      >
        <div className="space-y-2.5">
          <Field
            label={t('profile2.typeDeleteToConfirm', 'Type DELETE to confirm')}
            id="delete-confirm"
            hint={t('profile2.typeDeleteHint', 'This cannot be undone.')}
          >
            <Input
              id="delete-confirm"
              autoComplete="off"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
            />
          </Field>
          <Field
            label={t('profile2.deleteReason', 'Reason (optional)')}
            id="delete-reason"
          >
            <Input
              id="delete-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
            />
          </Field>
        </div>
      </Dialog>
    </Panel>
  );
}
