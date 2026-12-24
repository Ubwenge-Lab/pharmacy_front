'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ChevronRightIcon, ShieldCheckIcon } from '@heroicons/react/24/outline';
import { EmptyState, cn } from '@/components/ui';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import {
  fetchQueue,
  formatBytes,
  type QueueStatus,
  type ReviewDocument,
  type SubjectType,
} from '@/lib/verification';
import { BTN_SECONDARY, INPUT, StatusChip, docLabel, formatDate } from './parts';

const STATUSES: QueueStatus[] = ['PENDING_REVIEW', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'ALL'];
const TYPES: Array<SubjectType | ''> = ['', 'PHARMACY', 'HOSPITAL', 'BRANCH'];

export default function VerificationQueue() {
  const { t, i18n } = useTranslation();
  const [status, setStatus] = useState<QueueStatus>('PENDING_REVIEW');
  const [subjectType, setSubjectType] = useState<SubjectType | ''>('');
  const [items, setItems] = useState<ReviewDocument[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [moreBusy, setMoreBusy] = useState(false);
  const [error, setError] = useState<'load' | 'more' | null>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const page = await fetchQueue({ status, subjectType });
      if (mine !== seq.current) return;
      setItems(page.items);
      setTotal(page.total);
      setCursor(page.nextCursor);
    } catch {
      if (mine !== seq.current) return;
      setItems([]);
      setTotal(null);
      setCursor(null);
      setError('load');
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [status, subjectType]);

  useEffect(() => {
    void load();
  }, [load]);

  const more = async () => {
    if (!cursor || moreBusy) return;
    const mine = seq.current;
    setMoreBusy(true);
    setError(null);
    try {
      const page = await fetchQueue({ status, subjectType, cursor });
      if (mine !== seq.current) return;
      setItems((prev) => [...prev, ...page.items]);
      if (page.total !== null) setTotal(page.total);
      setCursor(page.items.length === 0 || page.nextCursor === cursor ? null : page.nextCursor);
    } catch {
      if (mine === seq.current) setError('more');
    } finally {
      setMoreBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <p className="text-[14px] font-semibold uppercase tracking-[0.14em] text-muted">
          <span aria-hidden className="mr-2 inline-block h-px w-6 translate-y-[-3px] bg-brass align-middle" />
          {t('verification.eyebrow', 'Account')}
        </p>
        <h1 className="mt-1 font-display text-[28px] leading-[1.15] tracking-[-0.022em] text-ink">
          {t('verification.queueTitle', 'Verification queue')}
        </h1>
        <p className="mt-2 max-w-[62ch] text-sm leading-relaxed text-muted">
          {t('verification.queueLede', 'Documents sent by pharmacies, hospitals and branches, oldest first. Open one to read it and decide.')}
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-3">
        <label className="flex min-w-[11rem] flex-col gap-1 text-sm font-semibold text-ink">
          {t('verification.filterStatus', 'Status')}
          <select className={INPUT} value={status} onChange={(e) => setStatus(e.target.value as QueueStatus)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === 'ALL' ? t('verification.all', 'All') : t(`verification.status.${s}`, s)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-[11rem] flex-col gap-1 text-sm font-semibold text-ink">
          {t('verification.filterType', 'Applies to')}
          <select className={INPUT} value={subjectType} onChange={(e) => setSubjectType(e.target.value as SubjectType | '')}>
            {TYPES.map((s) => (
              <option key={s || 'all'} value={s}>
                {s ? t(`verification.subject.${s}`, s) : t('verification.all', 'All')}
              </option>
            ))}
          </select>
        </label>
        <p className="ml-auto pb-3 text-sm text-muted tabular-nums" aria-live="polite" data-testid="queue-count">
          {!loading && !error && total !== null
            ? t('verification.showing', 'Showing {{loaded}} of {{total}}', { loaded: items.length, total: Math.max(total, items.length) })
            : ''}
        </p>
      </div>

      {loading && (
        <div className="flex justify-center py-16" role="status" aria-label={t('verification.loading', 'Loading…')}>
          <LoadingSpinner />
        </div>
      )}

      {!loading && error === 'load' && (
        <div role="alert" className="rounded-tile border border-rule bg-tile p-6 text-center">
          <p className="text-sm text-ink">{t('verification.queueFailed', 'We could not load the queue.')}</p>
          <button type="button" className={`${BTN_SECONDARY} mt-3`} onClick={() => void load()}>
            {t('verification.retry', 'Try again')}
          </button>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-tile border border-rule bg-tile">
          <EmptyState
            icon={<ShieldCheckIcon className="h-10 w-10" />}
            title={t('verification.queueEmpty', 'Nothing here')}
            description={t('verification.queueEmptyBody', 'No documents match these filters.')}
          />
        </div>
      )}

      {!loading && items.length > 0 && (
        <ul className="divide-y divide-rule overflow-hidden rounded-tile border border-rule bg-tile" aria-label={t('verification.queueTitle', 'Verification queue')}>
          {items.map((d, i) => (
            <li key={d.id} className="vf-rise" style={{ ['--vf-i' as string]: Math.min(i, 8) }}>
              <Link
                href={`/super-admin/verification/${d.subjectType}/${d.subjectId}`}
                className={cn(
                  'group flex min-h-16 items-center gap-3 px-4 py-3 transition-colors duration-150 hover:bg-canvas',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-action',
                )}
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{d.subjectName ?? d.subjectId}</p>
                  <p className="mt-0.5 text-[14px] text-muted">
                    {t(`verification.subject.${d.subjectType}`, d.subjectType)} · {docLabel(t, d.docType)} ·{' '}
                    <span className="tabular-nums">
                      {formatBytes(d.sizeBytes)} · {formatDate(d.createdAt, i18n?.language)}
                    </span>
                  </p>
                </div>
                <StatusChip status={d.status} />
                <ChevronRightIcon className="h-5 w-5 shrink-0 text-muted transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!loading && cursor && (
        <div className="flex flex-col items-center gap-2">
          <button type="button" className={BTN_SECONDARY} onClick={() => void more()} disabled={moreBusy}>
            {moreBusy ? t('paging.loading', 'Loading…') : t('paging.loadMore', 'Load more')}
          </button>
          {error === 'more' && (
            <p role="alert" className="text-sm text-alert">
              {t('paging.loadMoreFailed', 'Could not load more. Try again.')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
