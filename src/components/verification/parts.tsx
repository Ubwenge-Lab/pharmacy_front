'use client';

import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { CheckIcon } from '@heroicons/react/16/solid';
import { cn } from '@/components/ui';
import type { DocStatus, DocType, VerificationStatus } from '@/lib/verification';

/** 44 px minimum touch targets, visible focus ring, 14 px text. */
export const BTN =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-control border px-4 text-sm font-semibold ' +
  'transition-[background-color,color,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 ' +
  'focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-50 enabled:active:scale-[0.98] motion-reduce:enabled:active:scale-100';
export const BTN_PRIMARY = `${BTN} border-transparent bg-action text-white enabled:hover:bg-action-press`;
export const BTN_SECONDARY = `${BTN} border-rule-strong bg-tile text-action enabled:hover:bg-wash`;
export const BTN_DANGER = `${BTN} border-accent/60 bg-tile text-alert enabled:hover:bg-accent-wash`;
export const INPUT =
  'w-full min-h-11 rounded-control border border-rule-strong bg-tile px-3 py-2 text-sm text-ink placeholder:text-muted/70 ' +
  'focus-visible:border-action focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-action/40';

type Tone = 'neutral' | 'pending' | 'good' | 'bad';
const TONE: Record<Tone, { chip: string; dot: string }> = {
  neutral: { chip: 'border-rule bg-canvas text-muted', dot: 'bg-rule-strong' },
  pending: { chip: 'border-brass/50 bg-tile text-ink', dot: 'bg-brass vf-pending-dot' },
  good: { chip: 'border-transparent bg-wash text-action-press', dot: 'bg-action' },
  bad: { chip: 'border-accent/40 bg-accent-wash text-alert', dot: 'bg-accent' },
};
const TONE_OF: Record<VerificationStatus | DocStatus, Tone> = {
  UNVERIFIED: 'neutral',
  PENDING_REVIEW: 'pending',
  VERIFIED: 'good',
  ACCEPTED: 'good',
  REJECTED: 'bad',
  EXPIRED: 'bad',
};

export function StatusChip({ status, className }: { status: VerificationStatus | DocStatus; className?: string }) {
  const { t } = useTranslation();
  const tone = TONE[TONE_OF[status] ?? 'neutral'];
  const good = TONE_OF[status] === 'good';
  return (
    <span
      data-status={status}
      className={cn('vf-chip inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-[13px] font-semibold', tone.chip, className)}
    >
      {good ? (
        <CheckIcon className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <span aria-hidden className={cn('h-1.5 w-1.5 rounded-full', tone.dot)} />
      )}
      {t(`verification.status.${status}`, status)}
    </span>
  );
}

export function RequiredBadge({ required }: { required: boolean }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        'inline-flex min-h-6 items-center rounded-full border px-2 text-[12px] font-semibold',
        required ? 'border-action/30 text-action' : 'border-rule text-muted',
      )}
    >
      {required ? t('verification.required', 'Required') : t('verification.optional', 'Optional')}
    </span>
  );
}

export const docLabel = (t: TFunction, type: DocType, fallback?: string): string =>
  t(`verification.docs.${type}.label`, fallback ?? type);

export function formatDate(value: string | null | undefined, locale?: string): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale || undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

/** ISO date from <input type="date">, end of day UTC so "today" is not already in the past. */
export const toIsoDate = (yyyyMmDd: string): string | undefined => (yyyyMmDd ? `${yyyyMmDd}T23:59:59.000Z` : undefined);
export const tomorrowInput = (): string => {
  const d = new Date(Date.now() + 86400000);
  return d.toISOString().slice(0, 10);
};
