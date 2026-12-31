'use client';

import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import type { GatePurpose } from '@/lib/posRules';

export interface PosGateDialogProps {
  open: boolean;
  purpose: GatePurpose;
  /** 'confirm' = the seller is a pharmacist or manager and only confirms; 'signin' = another person signs in. */
  mode: 'confirm' | 'signin';
  capPercent?: number;
  requestedPercent?: number;
  items?: string[];
  busy: boolean;
  error: string | null;
  onSubmit: (approval: { email: string; password: string } | null) => void;
  onCancel: () => void;
}

/** The manager approval and pharmacist confirmation prompt. Never names how the customer pays. */
export function PosGateDialog({ open, purpose, mode, capPercent, requestedPercent, items, busy, error, onSubmit, onCancel }: PosGateDialogProps) {
  const { t } = useTranslation();
  const uid = useId();
  const [email, setEmail] = useState('');
  const [secret, setSecret] = useState('');

  const title =
    purpose === 'DISCOUNT'
      ? t('posRules.approvalTitle', 'Manager approval needed')
      : mode === 'confirm'
        ? t('posRules.rxConfirmTitle', 'Confirm prescription-only items')
        : t('posRules.rxApprovalTitle', 'Pharmacist confirmation needed');

  const description =
    purpose === 'DISCOUNT'
      ? t('posRules.approvalBody', 'This discount is {{pct}}%. Staff can give up to {{cap}}%. A manager or the pharmacy owner must sign in to approve it.', {
          pct: requestedPercent ?? 0,
          cap: capPercent ?? 0,
        })
      : mode === 'confirm'
        ? t('posRules.rxConfirmBody', 'These items need a prescription: {{items}}. No prescription is attached. Confirm only if you have checked it as the pharmacist.', { items: (items ?? []).join(', ') })
        : t('posRules.rxApprovalBody', 'These items need a prescription: {{items}}. No prescription is attached. A pharmacist or manager must sign in to confirm.', { items: (items ?? []).join(', ') });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (mode === 'confirm') onSubmit(null);
    else if (email.trim() && secret) onSubmit({ email: email.trim(), password: secret });
  };

  const close = () => {
    setSecret('');
    onCancel();
  };

  return (
    <Dialog open={open} onClose={busy ? () => undefined : close} title={title} description={description}>
      <form onSubmit={submit} data-no-scan className="space-y-3" noValidate>
        {mode === 'signin' && (
          <>
            <div>
              <label htmlFor={`${uid}-email`} className="text-[14px] font-semibold text-muted">
                {t('posRules.approverEmail', 'Approver email')}
              </label>
              <Input
                id={`${uid}-email`}
                type="email"
                autoComplete="off"
                inputMode="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 min-h-12"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${uid}-err` : undefined}
              />
            </div>
            <div>
              <label htmlFor={`${uid}-pw`} className="text-[14px] font-semibold text-muted">
                {t('posRules.approverPassword', 'Approver password')}
              </label>
              <Input
                id={`${uid}-pw`}
                type="password"
                autoComplete="off"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                className="mt-1 min-h-12"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${uid}-err` : undefined}
              />
              <p className="mt-1 text-[14px] text-muted">{t('posRules.approverNote', 'Checked now and not stored. The approval is recorded on the sale.')}</p>
            </div>
          </>
        )}
        {error && (
          <p id={`${uid}-err`} role="alert" className="rounded-control border border-alert/50 bg-accent-wash px-3 py-2 text-[14px] text-alert">
            {error}
          </p>
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" className="min-h-12" onClick={close} disabled={busy}>
            {t('posRules.cancel', 'Cancel')}
          </Button>
          <Button type="submit" className="min-h-12" loading={busy} disabled={mode === 'signin' && (!email.trim() || !secret)}>
            {mode === 'confirm' ? t('posRules.confirm', 'I confirm') : t('posRules.approve', 'Approve and complete sale')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
