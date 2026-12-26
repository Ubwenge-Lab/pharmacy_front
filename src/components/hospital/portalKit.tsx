import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

/** Shared compact-density tokens for hospital portal pages (same scale as the staff pages). */
export const label = 'text-[14px] font-semibold uppercase tracking-[0.1em] text-muted';
export const field =
  'mt-1 min-h-[44px] w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] text-ink transition-[border-color,box-shadow] duration-150 placeholder:text-muted hover:border-muted focus:border-action focus:outline-none focus:ring-[3px] focus:ring-action/20';
export const btnPrimary =
  'ev-fill inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-control bg-action px-4 py-2 text-[14px] font-semibold text-white transition-transform duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';
export const btnGhost =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-control border border-rule-strong bg-tile px-4 py-2 text-[14px] font-semibold text-action transition-[background-color,border-color,transform] duration-150 hover:border-action hover:bg-wash active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50';

export type PillTone = 'action' | 'amber' | 'accent' | 'muted';
const PILL: Record<PillTone, string> = {
  action: 'bg-wash text-action-press',
  amber: 'bg-amber-wash text-amber',
  accent: 'bg-accent-wash text-alert',
  muted: 'bg-canvas text-muted border border-rule',
};

export function Pill({ tone = 'muted', children }: { tone?: PillTone; children: ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-[14px] font-semibold ${PILL[tone]}`}>{children}</span>;
}

/** Every list closes: "End of appointments - 4 of 4". */
export function ListFooter({ noun, shown, total }: { noun: string; shown: number; total: number }) {
  const { t } = useTranslation();
  return <p className="text-[14px] tabular-nums text-muted">{t('hosA.endOfNounShownOf', { defaultValue: 'End of {{noun}} - {{shown}} of {{total}}', noun: t(`listNoun.${noun.replace(/ (\w)/g, (_m, c: string) => c.toUpperCase())}`, noun), shown, total })}</p>;
}

export function LabeledField({ id, text, children, className = '' }: { id: string; text: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={label}>{text}</label>
      {children}
    </div>
  );
}
