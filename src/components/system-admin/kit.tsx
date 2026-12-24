'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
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

/* ───────────────────────── presentation ───────────────────────── */

export type Tone = 'ok' | 'bad' | 'neutral';
const CHIP: Record<Tone, string> = {
  ok: 'bg-wash text-action border-action/25',
  bad: 'bg-accent-wash text-alert border-accent/40',
  neutral: 'bg-canvas text-muted border-rule',
};
const DOT: Record<Tone, string> = { ok: 'bg-action', bad: 'bg-accent', neutral: 'bg-rule-strong' };

export function StatusChip({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={`sa-chip inline-flex min-h-7 items-center gap-1.5 rounded-full border px-2.5 text-sm font-semibold ${CHIP[tone]}`}>
      <span aria-hidden className={`h-2 w-2 rounded-full ${DOT[tone]}`} />
      {children}
    </span>
  );
}

export function Card({ children, index = 0, className = '' }: { children: ReactNode; index?: number; className?: string }) {
  return (
    <section
      className={`sa-rise rounded-tile border border-rule bg-tile p-5 shadow-sm ${className}`}
      style={{ ['--i' as string]: index }}
    >
      {children}
    </section>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#B08A3E]/35 pb-2">
      <h2 className="font-display text-lg tracking-[-0.01em] text-ink">{children}</h2>
      {aside}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden className={`sa-skeleton rounded-control ${className}`} />;
}

export function SkeletonCards({ count = 4 }: { count?: number }) {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={t('sysAdmin.common.loading', 'Loading…')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-tile border border-rule bg-tile p-5">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="mt-4 h-8 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export const btnBase =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-control border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-50';
export const btnPrimary = `${btnBase} border-transparent bg-action text-white hover:bg-action-press`;
export const btnSecondary = `${btnBase} border-rule-strong bg-tile text-action hover:bg-canvas`;

export function PageHead({ title, lede, actions }: { title: string; lede?: string; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] leading-tight tracking-[-0.02em] text-ink">{title}</h1>
        {lede && <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-muted">{lede}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function NotPermitted() {
  const { t } = useTranslation();
  return (
    <div role="alert" className="rounded-tile border border-accent/40 bg-accent-wash p-6">
      <h2 className="font-display text-lg text-alert">{t('sysAdmin.common.notPermittedTitle', 'Not permitted')}</h2>
      <p className="mt-1 text-sm text-ink">
        {t('sysAdmin.common.notPermittedBody', 'This view is only available to system administrators. Sign in with a system administrator account to see it.')}
      </p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string | null; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="alert" className="rounded-tile border border-accent/40 bg-accent-wash p-6">
      <h2 className="font-display text-lg text-alert">{t('sysAdmin.common.errorTitle', 'Could not load this view')}</h2>
      <p className="mt-1 text-sm text-ink">
        {t('sysAdmin.common.errorBody', 'The server did not answer as expected. Check your connection, then try again.')}
        {message ? <span className="ml-1 text-muted">({message})</span> : null}
      </p>
      <button type="button" onClick={onRetry} className={`${btnSecondary} mt-4`}>
        {t('sysAdmin.common.retry', 'Try again')}
      </button>
    </div>
  );
}

/** Small inline "refresh failed, showing last good data" banner. */
export function StaleNotice({ error }: { error: string | null }) {
  const { t } = useTranslation();
  if (!error) return null;
  return (
    <p role="status" className="rounded-control border border-accent/40 bg-accent-wash px-3 py-2 text-sm text-alert">
      {t('sysAdmin.common.staleNotice', 'The latest refresh failed; showing the last data received.')}
    </p>
  );
}

function reducedMotion(): boolean {
  return typeof window === 'undefined' || typeof window.matchMedia !== 'function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Number that counts in once; static when the user prefers reduced motion. */
export function CountUp({ value }: { value: number | null }) {
  const [shown, setShown] = useState<number | null>(() => (value === null || reducedMotion() ? value : 0));
  useEffect(() => {
    if (value === null || reducedMotion()) {
      setShown(value);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / 600);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown === null ? '—' : shown.toLocaleString()}</>;
}

export function Tile({ label, value, hint, index = 0 }: { label: string; value: number | null; hint?: string; index?: number }) {
  return (
    <div className="sa-rise rounded-tile border border-rule bg-tile p-5 shadow-sm" style={{ ['--i' as string]: index }}>
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-2 font-display text-[32px] leading-none tracking-[-0.02em] text-ink tabular-nums">
        <CountUp value={value} />
      </p>
      {hint && <p className="mt-2 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** Live-refresh controls: last-updated, pause toggle, manual refresh. */
export function RefreshControls({
  refreshing,
  updatedAt,
  tick,
  paused,
  setPaused,
  onRefresh,
  auto = true,
}: {
  refreshing: boolean;
  updatedAt: number | null;
  tick: number;
  paused: boolean;
  setPaused: (p: boolean) => void;
  onRefresh: () => void;
  auto?: boolean;
}) {
  const { t, i18n } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-2 text-sm text-muted" aria-live="polite">
        <span
          key={tick}
          aria-hidden
          className={`sa-pulse h-2.5 w-2.5 rounded-full ${paused || !auto ? 'bg-rule-strong' : 'bg-[#B08A3E]'}`}
        />
        {updatedAt
          ? t('sysAdmin.common.updatedAt', 'Updated {{time}}', { time: new Date(updatedAt).toLocaleTimeString(i18n.language) })
          : t('sysAdmin.common.notYetUpdated', 'Not updated yet')}
        {auto && !paused ? <span>· {t('sysAdmin.common.autoEvery', 'auto-refresh every 30 s')}</span> : null}
        {auto && paused ? <span>· {t('sysAdmin.common.autoPaused', 'auto-refresh paused')}</span> : null}
      </span>
      {auto && (
        <button type="button" className={btnSecondary} aria-pressed={paused} onClick={() => setPaused(!paused)}>
          {paused ? t('sysAdmin.common.resume', 'Resume auto-refresh') : t('sysAdmin.common.pause', 'Pause auto-refresh')}
        </button>
      )}
      <button type="button" className={btnPrimary} onClick={onRefresh} disabled={refreshing}>
        {refreshing ? t('sysAdmin.common.refreshing', 'Refreshing…') : t('sysAdmin.common.refresh', 'Refresh now')}
      </button>
    </div>
  );
}
