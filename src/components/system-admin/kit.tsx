'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { Button, Panel, Skeleton as BaseSkeleton, Tag, Kpi, cn } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import { httpStatusOf } from '@/lib/systemAdmin';

/* ───────────────────────── data hook ───────────────────────── */

export type ResourceStatus = 'loading' | 'ready' | 'error' | 'forbidden';

interface Options<T> {
  path: string;
  normalize: (raw: unknown) => T;
  params?: Record<string, string>;
  /** auto-refresh period; omit for a one-shot load */
  intervalMs?: number;
  enabled?: boolean;
}

/**
 * Loads a read-only system-admin resource. 401 → login, 403 → "not permitted".
 * A failed refresh keeps the last good data and reports `error` alongside it.
 */
export function useSysAdminResource<T>({ path, normalize, params, intervalMs, enabled = true }: Options<T>) {
  const router = useRouter();
  const routerRef = useRef(router);
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<ResourceStatus>('loading');
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const normRef = useRef(normalize);
  useEffect(() => {
    routerRef.current = router;
    normRef.current = normalize;
  });
  const paramKey = JSON.stringify(params ?? {});
  const dataRef = useRef<T | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await api.get(path, { params: JSON.parse(paramKey) });
      const next = normRef.current(res.data);
      dataRef.current = next;
      setData(next);
      setError(null);
      setStatus('ready');
      setUpdatedAt(Date.now());
      setTick((n) => n + 1);
    } catch (e) {
      const code = httpStatusOf(e);
      if (code === 401) {
        routerRef.current.replace('/login');
        return;
      }
      if (code === 403) {
        setStatus('forbidden');
        return;
      }
      const msg = (e as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
      setError(typeof msg === 'string' ? msg : code ? `HTTP ${code}` : 'network');
      setStatus(dataRef.current ? 'ready' : 'error');
    } finally {
      setRefreshing(false);
    }
  }, [path, paramKey]);

  useEffect(() => {
    if (!enabled) return;
    dataRef.current = null;
    setData(null);
    setStatus('loading');
    void load();
  }, [load, enabled]);

  useEffect(() => {
    if (!enabled || !intervalMs || paused) return;
    const id = setInterval(() => void load(), intervalMs);
    return () => clearInterval(id);
  }, [enabled, intervalMs, paused, load]);

  return { data, status, error, refreshing, updatedAt, tick, refresh: load, paused, setPaused };
}

/* ───────────────────────── presentation ─────────────────────────
 * Thin layer over the shared components (PageHeader, Panel, Tag, Kpi, Button, Skeleton) so the system admin
 * pages look and behave like every other portal. Nothing here draws its own card, pill or button.
 */

export type Tone = 'ok' | 'bad' | 'neutral' | 'warn';
const TAG_TONE = { ok: 'positive', bad: 'alert', neutral: 'neutral', warn: 'caution' } as const;
const DOT: Record<Tone, string> = { ok: 'bg-action', bad: 'bg-alert', neutral: 'bg-rule-strong', warn: 'bg-amber' };

/** Status pill: the shared Tag with a leading dot so the state is never colour alone. */
export function StatusChip({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <Tag tone={TAG_TONE[tone]} className={className}>
      <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${DOT[tone]}`} />
      {children}
    </Tag>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; index?: number; className?: string }) {
  return <Panel className={cn('p-4 sm:p-5', className)}>{children}</Panel>;
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-brass/35 pb-2">
      <h2 className="font-display text-[17px] leading-tight tracking-[-0.01em] text-ink">{children}</h2>
      {aside}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <BaseSkeleton className={className} />;
}

export function SkeletonCards({ count = 4 }: { count?: number }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={t('sysAdmin.common.loading', 'Loading…')} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-tile border border-rule bg-tile p-4">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="mt-4 h-8 w-2/3" />
        </div>
      ))}
    </div>
  );
}

/** Class strings for links that must look like the shared Button (a link cannot be a <button>). */
export const btnBase =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-control border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-50';
export const btnPrimary = `${btnBase} border-transparent bg-action text-white hover:bg-action-press`;
export const btnSecondary = `${btnBase} border-rule-strong bg-tile text-action hover:border-action hover:bg-wash`;

/** Page title, one line of purpose and the page actions: the shared PageHeader with the platform eyebrow. */
export function PageHead({ title, lede, actions }: { title: string; lede?: string; actions?: ReactNode }) {
  const { t } = useTranslation();
  return <PageHeader eyebrow={t('adminShell.platform', 'Platform')} title={title} lede={lede} actions={actions} />;
}

export function NotPermitted() {
  const { t } = useTranslation();
  return (
    <div role="alert" className="rounded-tile border border-alert/40 bg-accent-wash p-5">
      <h2 className="font-display text-[17px] text-alert">{t('sysAdmin.common.notPermittedTitle', 'Not permitted')}</h2>
      <p className="mt-1 text-sm text-ink">
        {t('sysAdmin.common.notPermittedBody', 'This view is only available to system administrators. Sign in with a system administrator account to see it.')}
      </p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string | null; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="rounded-tile border border-alert/40 bg-accent-wash p-5">
      <h2 className="font-display text-[17px] text-alert">{t('sysAdmin.common.errorTitle', 'Could not load this view')}</h2>
      <p className="mt-1 text-sm text-ink">
        {t('sysAdmin.common.errorBody', 'The server did not answer as expected. Check your connection, then try again.')}
        {message ? <span className="ml-1 text-muted">({message})</span> : null}
      </p>
      <Button variant="secondary" onClick={onRetry} className="mt-4">
        {t('sysAdmin.common.retry', 'Try again')}
      </Button>
    </div>
  );
}

/** Small inline "refresh failed, showing last good data" banner. */
export function StaleNotice({ error }: { error: string | null }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <p role="status" className="rounded-control border border-alert/40 bg-accent-wash px-3 py-2 text-sm text-alert">
      {t('sysAdmin.common.staleNotice', 'The latest refresh failed; showing the last data received.')}
    </p>
  );
}

/** A counted figure on the shared Kpi block. */
export function Tile({ label, value, hint }: { label: string; value: number | null; hint?: string; index?: number }) {
  return <Kpi label={label} value={value === null ? '—' : value.toLocaleString()} context={hint} />;
}

/** Last-updated time, optional pause toggle and the refresh button. `refreshLabel` names the button ("Re-check", "Refresh now"). */
export function RefreshControls({
  refreshing,
  updatedAt,
  paused,
  setPaused,
  onRefresh,
  auto = true,
  refreshLabel,
  lastLabel,
}: {
  refreshing: boolean;
  updatedAt: number | null;
  tick?: number;
  paused: boolean;
  setPaused: (p: boolean) => void;
  onRefresh: () => void;
  auto?: boolean;
  refreshLabel?: string;
  /** Builds the "Last checked 09:00" text from the formatted time. */
  lastLabel?: (time: string) => string;
}) {
  const { t, i18n } = useTranslation();
  const time = updatedAt
    ? `${new Date(updatedAt).toLocaleTimeString(i18n.language, { timeZone: 'Africa/Kigali', hour: '2-digit', minute: '2-digit' })} ${t('adminSetup.kigaliTime', 'Kigali time')}`
    : '';
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-2 text-[14px] text-muted" aria-live="polite">
        <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${paused || !auto ? 'bg-rule-strong' : 'bg-brass'}`} />
        {updatedAt
          ? (lastLabel ? lastLabel(time) : t('sysAdmin.common.updatedAt', 'Updated {{time}}', { time }))
          : t('sysAdmin.common.notYetUpdated', 'Not updated yet')}
        {auto && !paused ? <span>· {t('sysAdmin.common.autoEvery', 'auto-refresh every 30 s')}</span> : null}
        {auto && paused ? <span>· {t('sysAdmin.common.autoPaused', 'auto-refresh paused')}</span> : null}
      </span>
      {auto && (
        <Button variant="secondary" aria-pressed={paused} onClick={() => setPaused(!paused)}>
          {paused ? t('sysAdmin.common.resume', 'Resume auto-refresh') : t('sysAdmin.common.pause', 'Pause auto-refresh')}
        </Button>
      )}
      <Button onClick={onRefresh} loading={refreshing} disabled={refreshing}>
        {refreshing ? t('sysAdmin.common.refreshing', 'Refreshing…') : (refreshLabel ?? t('sysAdmin.common.refresh', 'Refresh now'))}
      </Button>
    </div>
  );
}
