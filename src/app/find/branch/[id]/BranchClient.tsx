'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon, MapPinIcon, PhoneIcon } from '@heroicons/react/24/outline';
import GuestShell from '@/components/find/GuestShell';
import { Button, EmptyState, Panel, Skeleton, Tag } from '@/components/ui';
import { withNext } from '@/lib/safeNext';
import { FindError, fetchPublicBranches, isAbort, mapsLink, type PublicBranch } from '@/lib/publicFind';

/** Digits, spaces and a leading + only: never put arbitrary text in a tel: link. */
const telHref = (phone: string) => {
  const cleaned = phone.replace(/[^\d+]/g, '');
  return /^\+?\d{6,15}$/.test(cleaned) ? `tel:${cleaned}` : null;
};

export default function BranchClient({ id }: { id: string }) {
  const { t } = useTranslation();
  const [branch, setBranch] = useState<PublicBranch | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [err, setErr] = useState<FindError | null>(null);
  const here = `/find/branch/${encodeURIComponent(id)}`;

  const load = useCallback(
    (signal?: AbortSignal) => {
      setState('loading');
      setErr(null);
      fetchPublicBranches(signal)
        .then((list) => {
          const found = list.find((b) => b.id === id) ?? null;
          setBranch(found);
          setState(found ? 'ready' : 'missing');
        })
        .catch((e) => {
          if (isAbort(e)) return;
          setErr(e instanceof FindError ? e : new FindError('failed'));
          setState('error');
        });
    },
    [id],
  );

  useEffect(() => {
    const c = new AbortController();
    load(c.signal);
    return () => c.abort();
  }, [load]);

  const tel = branch?.phone ? telHref(branch.phone) : null;
  const errText =
    err?.kind === 'rate-limited' ? t('find.errRate') : err?.kind === 'offline' ? t('find.errOffline') : t('find.errFailed');

  return (
    <GuestShell next={here}>
      <Link
        href="/find"
        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-action underline-offset-2 hover:underline"
      >
        <ArrowLeftIcon className="h-4 w-4" aria-hidden />
        {t('find.back')}
      </Link>

      {state === 'loading' && (
        <div role="status" aria-label={t('find.branchLoading')} className="mt-4">
          <Skeleton className="h-9 w-2/3" />
          <div className="mt-3 flex gap-2"><Skeleton className="h-7 w-24 rounded-full" /><Skeleton className="h-7 w-40" /></div>
          <Panel className="mt-5 divide-y divide-rule">
            <div className="flex gap-3 p-4"><Skeleton className="h-5 w-5 shrink-0" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-5 w-3/4" /></div></div>
            <div className="flex gap-3 p-4"><Skeleton className="h-5 w-5 shrink-0" /><div className="flex-1 space-y-2"><Skeleton className="h-3 w-16" /><Skeleton className="h-5 w-1/2" /></div></div>
          </Panel>
          <Skeleton className="mt-4 h-11 w-44" />
        </div>
      )}

      {state === 'error' && (
        <div role="alert" className="mt-4 rounded-tile border border-rule bg-accent-wash p-3 text-sm text-ink">
          <p>{errText}</p>
          {err?.kind !== 'rate-limited' && (
            <Button variant="secondary" className="mt-2 min-h-11" onClick={() => load()}>
              {t('find.retry')}
            </Button>
          )}
        </div>
      )}

      {state === 'missing' && (
        <Panel className="mt-4">
          <EmptyState
            title={t('find.branchNotFound')}
            action={
              <Link href="/find" className="inline-flex min-h-11 items-center rounded-control border border-rule-strong bg-tile px-4 text-sm font-semibold text-action hover:border-action hover:bg-wash">
                {t('find.back')}
              </Link>
            }
          />
        </Panel>
      )}

      {state === 'ready' && branch && (
        <div className="ev-rise">
          <h1 className="mt-2 font-display text-3xl leading-tight tracking-tight text-ink">{branch.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Tag className="text-xs" tone={branch.status === 'OPEN' ? 'positive' : 'neutral'}>
              {branch.status === 'OPEN' ? t('find.openNow') : t('find.closedNow')}
            </Tag>
            <span className="text-sm text-muted">
              {t('find.opensToday')}: {branch.hours ?? t('find.hoursUnknown')}
            </span>
          </div>

          <Panel interactive className="mt-5 divide-y divide-rule">
            <div className="flex items-start gap-3 p-4">
              <MapPinIcon className="mt-0.5 h-5 w-5 shrink-0 text-action" aria-hidden />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('find.address')}</p>
                <p className="text-base text-ink">{branch.address}</p>
              </div>
            </div>
            {branch.phone && (
              <div className="flex items-start gap-3 p-4">
                <PhoneIcon className="mt-0.5 h-5 w-5 shrink-0 text-action" aria-hidden />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t('find.phone')}</p>
                  {tel ? (
                    <a href={tel} className="inline-flex min-h-11 items-center text-base text-action underline-offset-2 hover:underline">
                      {branch.phone}
                    </a>
                  ) : (
                    <p className="text-base text-ink">{branch.phone}</p>
                  )}
                </div>
              </div>
            )}
          </Panel>

          <a
            href={mapsLink(branch.latitude, branch.longitude)}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-control border border-rule-strong bg-tile px-4 text-sm font-semibold text-action hover:bg-canvas"
          >
            <MapPinIcon className="h-4 w-4" aria-hidden />
            {t('find.openInMaps')}
          </a>
        </div>
      )}

      <Panel className="mt-8 bg-wash p-4">
        <p className="text-sm text-ink">{t('find.needAccount')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={withNext('/login', here)}
            className="inline-flex min-h-11 items-center rounded-control bg-action px-5 text-base font-semibold text-white hover:bg-action-press"
          >
            {t('find.signInToOrder')}
          </Link>
          <Link
            href={withNext('/signup', here)}
            className="inline-flex min-h-11 items-center rounded-control border border-rule-strong bg-tile px-5 text-base font-semibold text-action hover:bg-canvas"
          >
            {t('find.createAccount')}
          </Link>
        </div>
      </Panel>
    </GuestShell>
  );
}
