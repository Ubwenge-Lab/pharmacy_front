'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { Button } from '@/components/ui';
import { mapResendError } from '@/lib/hospitalStaffOnboard';

type Outcome = { kind: 'sent' } | { kind: 'notSent' } | { kind: 'error'; message: string } | null;

/**
 * Hospital admin: issue new sign-in details for a staff member who has not set their own password yet
 * (POST /auth/hospital-staff/{staffId}/resend-credentials, no body). The API emails a new temporary password and
 * never returns it, so this component only reports whether the email went out. `staffId` is the HospitalStaff id.
 */
export default function ResendSignInDetails({ staffId, onDone, className }: { staffId: string; onDone?: () => void; className?: string }) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);

  const resend = async () => {
    if (busy) return;
    setBusy(true);
    setOutcome(null);
    try {
      const res = await api.post(`/auth/hospital-staff/${encodeURIComponent(staffId)}/resend-credentials`);
      setOutcome(res?.data?.emailSent === true ? { kind: 'sent' } : { kind: 'notSent' });
      onDone?.();
    } catch (err) {
      setOutcome({ kind: 'error', message: t(mapResendError(err).key) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={className}>
      <Button variant="secondary" size="sm" onClick={resend} loading={busy} disabled={busy} className="min-h-11">
        {t('staffResend.button')}
      </Button>
      {outcome?.kind === 'sent' && (
        <p role="status" className="mt-2 text-[12px] leading-snug text-ink">{t('staffResend.sent')}</p>
      )}
      {outcome?.kind === 'notSent' && (
        <p role="status" className="mt-2 rounded-control border border-alert bg-accent-wash px-3 py-2 text-[12px] leading-snug text-alert">{t('staffResend.notSent')}</p>
      )}
      {outcome?.kind === 'error' && (
        <p role="alert" className="mt-2 rounded-control border border-alert bg-accent-wash px-3 py-2 text-[12px] leading-snug text-alert">{outcome.message}</p>
      )}
    </div>
  );
}
