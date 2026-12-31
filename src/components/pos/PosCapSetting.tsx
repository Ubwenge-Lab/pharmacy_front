'use client';

import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { Button } from '@/components/ui/Button';
import { usePosSettings } from '@/hooks/usePosSettings';

/** The discount cap for the pharmacy. Only the owner and branch managers see it; the server refuses everyone else. */
export function PosCapSetting({ className }: { className?: string }) {
  const { t } = useTranslation();
  const uid = useId();
  const { capPercent, canEdit, loaded } = usePosSettings();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (loaded) setValue(String(capPercent));
  }, [loaded, capPercent]);

  if (!loaded || !canEdit) return null;

  const n = Number(value);
  const valid = value.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 100;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setMsg(null);
    try {
      await api.put('/pos/settings', { discountCapPercent: Math.round(n * 100) / 100 });
      setMsg({ ok: true, text: t('posRules.capSaved', 'Saved. The new limit applies to the next sale.') });
    } catch (err) {
      setMsg({ ok: false, text: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className={className} noValidate>
      <label htmlFor={`${uid}-cap`} className="text-[14px] font-semibold text-ink">
        {t('posRules.capLabel', 'Discount limit without approval (%)')}
      </label>
      <p id={`${uid}-hint`} className="mt-0.5 text-[14px] text-muted">
        {t('posRules.capHelp', 'Counter staff can discount up to this share of a sale with a reason. Above it, a manager must approve.')}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          id={`${uid}-cap`}
          type="number"
          inputMode="decimal"
          min={0}
          max={100}
          step="0.5"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-describedby={`${uid}-hint`}
          aria-invalid={!valid ? true : undefined}
          className="min-h-12 w-28 rounded-control border border-rule-strong bg-canvas px-3 text-[16px] tabular-nums text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action aria-[invalid=true]:border-alert"
        />
        <Button type="submit" variant="secondary" className="min-h-12" loading={busy} disabled={!valid}>
          {t('posRules.capSave', 'Save limit')}
        </Button>
      </div>
      {!valid && <p className="mt-1 text-[14px] text-alert">{t('posRules.capInvalid', 'Enter a number from 0 to 100.')}</p>}
      <p role="status" aria-live="polite" className={`mt-1 text-[14px] ${msg?.ok === false ? 'text-alert' : 'text-muted'}`}>
        {msg?.text}
      </p>
    </form>
  );
}
