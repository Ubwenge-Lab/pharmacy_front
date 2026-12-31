'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import type { CountMap } from '@/lib/systemAdmin';
import { Card, SectionTitle } from './kit';

const BAD = /REJECT|SUSPEND|INACTIVE|BLOCK|DISABLED|EXPIRED|BANNED|CLOSED/i;
const GREENS = ['#1F5D4C', '#17463A', '#0F2A22', '#4F8372', '#7FA797'];

export const pretty = (key: string) => key.charAt(0) + key.slice(1).toLowerCase().replace(/_/g, ' ');

/** Single stacked bar + legend rows, all values printed so colour is never the only signal. */
export function StackedGroup({ title, data, index }: { title: string; data: CountMap; index: number }) {
  const { t } = useTranslation();
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, n]) => s + n, 0);
  return (
    <Card index={index}>
      <SectionTitle aside={<span className="text-sm tabular-nums text-muted">{t('sysAdmin.usage.total', 'Total')}: <b className="text-ink">{total.toLocaleString()}</b></span>}>{title}</SectionTitle>
      {entries.length === 0 ? (
        <p className="py-4 text-sm text-muted">{t('sysAdmin.usage.noneYet', 'Nothing recorded yet.')}</p>
      ) : (
        <>
          <div role="img" aria-label={title} className="flex h-3 overflow-hidden rounded-full bg-rule">
            {entries.map(([k, n], i) => (
              <span
                key={k}
                title={`${pretty(k)}: ${n}`}
                style={{ width: `${(n / total) * 100}%`, background: BAD.test(k) ? '#B4552D' : GREENS[i % GREENS.length], borderRight: i < entries.length - 1 ? '1px solid #FFFDF9' : undefined }}
              />
            ))}
          </div>
          <ul className="mt-3 space-y-1.5">
            {entries.map(([k, n], i) => (
              <li key={k} className="flex min-h-7 items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-2 text-ink">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: BAD.test(k) ? '#B4552D' : GREENS[i % GREENS.length] }} />
                  {pretty(k)}
                </span>
                <span className="tabular-nums text-muted"><b className="text-ink">{n.toLocaleString()}</b> · {Math.round((n / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

/** 7-day vs 30-day pair as two proportional bars. */
export function WindowBars({ title, w, index }: { title: string; w: { last7Days: number | null; last30Days: number | null }; index: number }) {
  const { t } = useTranslation();
  const max = Math.max(w.last7Days ?? 0, w.last30Days ?? 0, 1);
  const rows: Array<[string, number | null]> = [
    [t('sysAdmin.usage.last7', 'Last 7 days'), w.last7Days],
    [t('sysAdmin.usage.last30', 'Last 30 days'), w.last30Days],
  ];
  return (
    <Card index={index}>
      <SectionTitle>{title}</SectionTitle>
      <ul className="space-y-3">
        {rows.map(([label, n]) => (
          <li key={label}>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-muted">{label}</span>
              <b className="font-display text-xl tabular-nums text-ink">{n === null ? '—' : n.toLocaleString()}</b>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-rule" aria-hidden>
              <div className="h-full rounded-full bg-action transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${((n ?? 0) / max) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function PendingDocs({ count, canOpenQueue, index }: { count: number | null; canOpenQueue: boolean; index: number }) {
  const { t } = useTranslation();
  return (
    <Card index={index}>
      <SectionTitle>{t('sysAdmin.usage.pendingDocs', 'Verification documents waiting for review')}</SectionTitle>
      <div className="flex flex-wrap items-center gap-4">
        <p className="font-display text-[32px] leading-none tabular-nums text-ink">{count === null ? '—' : count.toLocaleString()}</p>
        {canOpenQueue ? (
          <Link href="/super-admin/verification" className="inline-flex min-h-11 items-center rounded-control border border-rule-strong px-4 text-sm font-semibold text-action hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
            {t('sysAdmin.usage.openQueue', 'Open the review queue')}
          </Link>
        ) : (
          <p className="max-w-[48ch] text-sm text-muted">
            {t('sysAdmin.usage.reviewBySuper', 'Reviewing documents is done by a super administrator. This number is shown for information only.')}
          </p>
        )}
      </div>
    </Card>
  );
}
