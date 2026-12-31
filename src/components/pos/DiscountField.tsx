'use client';

import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@/lib/currency';
import { capAmount, discountPercent, discountState, reasonOk } from '@/lib/posRules';

export interface DiscountFieldProps {
  subtotal: number;
  amount: string;
  reason: string;
  capPercent: number;
  /** A branch manager sells above the cap on their own authority. */
  selfApprove: boolean;
  onAmount: (v: string) => void;
  onReason: (v: string) => void;
  className?: string;
}

const FIELD =
  'mt-1 w-full min-h-12 rounded-control border border-rule-strong bg-canvas px-3 text-[16px] text-ink placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action aria-[invalid=true]:border-alert';

/** Discount amount, mandatory reason, and a plain hint about the cap. The server enforces all of it. */
export function DiscountField({ subtotal, amount, reason, capPercent, selfApprove, onAmount, onReason, className }: DiscountFieldProps) {
  const { t } = useTranslation();
  const uid = useId();
  const value = Number(amount) || 0;
  const state = discountState(value, subtotal, capPercent);
  const pct = discountPercent(value, subtotal);
  const noteId = `${uid}-note`;

  let note: { text: string; tone: 'muted' | 'alert' } = {
    text: t('posRules.discountHint', 'Up to {{cap}}% ({{amount}}) without approval. A reason is always required.', {
      cap: capPercent,
      amount: formatCurrency(capAmount(subtotal, capPercent)),
    }),
    tone: 'muted',
  };
  if (state === 'tooLarge') note = { text: t('posRules.tooLarge', 'The discount cannot be more than the subtotal.'), tone: 'alert' };
  else if (state === 'overCap')
    note = {
      text: selfApprove
        ? t('posRules.overCapSelf', '{{pct}}% is above the {{cap}}% cap. It is recorded under your approval.', { pct, cap: capPercent })
        : t('posRules.overCap', '{{pct}}% is above the {{cap}}% cap. A manager will be asked to approve.', { pct, cap: capPercent }),
      tone: selfApprove ? 'muted' : 'alert',
    };
  else if (state === 'withinCap') note = { text: t('posRules.withinCap', '{{pct}}% of the subtotal.', { pct }), tone: 'muted' };

  return (
    <div className={className}>
      <label htmlFor={`${uid}-amt`} className="text-[14px] font-semibold text-muted">
        {t('posRules.discountLabel', 'Discount (RWF)')}
      </label>
      <input
        id={`${uid}-amt`}
        data-no-scan
        value={amount}
        onChange={(e) => onAmount(e.target.value.replace(/[^0-9.]/g, ''))}
        inputMode="decimal"
        autoComplete="off"
        placeholder="0"
        aria-invalid={state === 'tooLarge' ? true : undefined}
        aria-describedby={noteId}
        className={FIELD}
      />
      {value > 0 && (
        <div className="mt-2">
          <label htmlFor={`${uid}-why`} className="text-[14px] font-semibold text-muted">
            {t('posRules.reasonLabel', 'Reason for the discount')}
          </label>
          <input
            id={`${uid}-why`}
            data-no-scan
            value={reason}
            onChange={(e) => onReason(e.target.value)}
            maxLength={200}
            autoComplete="off"
            required
            aria-required="true"
            aria-invalid={reasonOk(reason) ? undefined : true}
            placeholder={t('posRules.reasonPlaceholder', 'For example: loyal customer, near expiry')}
            className={FIELD}
          />
        </div>
      )}
      <p id={noteId} aria-live="polite" className={`mt-1 text-[14px] ${note.tone === 'alert' ? 'text-alert' : 'text-muted'}`}>
        {note.text}
      </p>
    </div>
  );
}
