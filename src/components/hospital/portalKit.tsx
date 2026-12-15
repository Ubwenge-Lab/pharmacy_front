import type { ReactNode } from 'react';

/** Shared compact-density tokens for hospital portal pages (same scale as the staff pages). */
export const label = 'text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted';
export const field =
  'mt-1 min-h-[44px] w-full rounded-control border border-rule bg-tile px-2.5 py-1.5 text-[12px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 sm:min-h-9';
export const btnPrimary =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white transition-colors duration-100 hover:bg-action-press disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9';
export const btnGhost =
  'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-control border border-rule bg-tile px-3 py-1.5 text-[11.5px] font-semibold text-action transition-colors duration-100 hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9';

export type PillTone = 'action' | 'amber' | 'accent' | 'muted';
const PILL: Record<PillTone, string> = {
  action: 'bg-wash text-action-press',
  amber: 'bg-amber-wash text-amber',
  accent: 'bg-accent-wash text-accent',
  muted: 'bg-canvas text-muted border border-rule',
};

export function Pill({ tone = 'muted', children }: { tone?: PillTone; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-[9px] font-semibold ${PILL[tone]}`}>{children}</span>;
}

/** Every list closes: "End of appointments - 4 of 4". */
export function ListFooter({ noun, shown, total }: { noun: string; shown: number; total: number }) {
  return <p className="text-[9.5px] tabular-nums text-muted">End of {noun} - {shown} of {total}</p>;
}

export function LabeledField({ id, text, children, className = '' }: { id: string; text: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={label}>{text}</label>
      {children}
    </div>
  );
}
