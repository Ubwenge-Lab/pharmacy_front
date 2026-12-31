'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { AUDIT_PAGE_SIZE, EMPTY_FILTERS, fetchAuditPage } from '@/lib/auditLogs';
import { buildSetupItems, type SetupItem } from '@/lib/setupItems';
import { externalLink, phoneLevel, recentFailures, reminderJob, type FailureCount, type PhoneLevel } from '@/lib/platformHealth';
import {
  REQUEST_ID_RE,
  formatDateTime,
  httpStatusOf,
  jobState,
  normalizeHealth,
  normalizeLookup,
  normalizeSetup,
  type Health,
  type Lookup,
  type SetupCheck,
} from '@/lib/systemAdmin';
import { Button } from '@/components/ui';
import { Card, NotPermitted, SectionTitle, Skeleton, StatusChip, btnPrimary, btnSecondary, type Tone } from './kit';
import { redisTone, useRedisLabel } from './HealthView';
import { setupRowStatus, useSetupText } from './SetupRows';

const REFRESH_MS = 60_000;
const SLOW_MS = 3000;

interface Snapshot {
  health: Health | null;
  setup: SetupCheck | null;
  failures: FailureCount | null;
  latencyMs: number | null;
  healthFailed: boolean;
  updatedAt: number;
}

/**
 * One load = three existing read-only calls (health, setup check, audit page). Auto-refresh runs once a minute,
 * only while the tab is visible: the timer is stopped when the tab is hidden, and a refresh happens when it comes back
 * if the data is older than a minute. This keeps the free hosting hours safe.
 */
function usePlatformSnapshot() {
  const router = useRouter();
  const routerRef = useRef(router);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'forbidden'>('loading');
  const [refreshing, setRefreshing] = useState(false);
  const [offline, setOffline] = useState(false);
  const busy = useRef(false);
  const updatedRef = useRef(0);
  useEffect(() => { routerRef.current = router; });

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setRefreshing(true);
    const started = performance.now();
    const timed = async <T,>(p: Promise<T>) => ({ value: await p, ms: performance.now() - started });
    const [h, s, a] = await Promise.allSettled([timed(api.get('/system-admin/health')), api.get('/system-admin/setup-check'), fetchAuditPage(EMPTY_FILTERS, null)]);
    busy.current = false;
    setRefreshing(false);

    const codes = [h, s, a].map((r) => (r.status === 'rejected' ? httpStatusOf(r.reason) : null));
    if (codes.includes(401)) { routerRef.current.replace('/login'); return; }
    if (codes[0] === 403) { setStatus('forbidden'); return; }
    const gone = typeof navigator !== 'undefined' && navigator.onLine === false;
    setOffline(gone);

    const healthFailed = h.status === 'rejected' && !gone;
    setSnap((prev) => ({
      health: h.status === 'fulfilled' ? normalizeHealth(h.value.value.data) : prev?.health ?? null,
      setup: s.status === 'fulfilled' ? normalizeSetup(s.value.data) : prev?.setup ?? null,
      failures: a.status === 'fulfilled' ? recentFailures(a.value.rows, Date.now(), AUDIT_PAGE_SIZE) : prev?.failures ?? null,
      latencyMs: h.status === 'fulfilled' ? Math.round(h.value.ms) : null,
      healthFailed,
      updatedAt: Date.now(),
    }));
    updatedRef.current = Date.now();
    setStatus('ready');
  }, []);

  useEffect(() => {
    void load();
    let timer: ReturnType<typeof setInterval> | null = null;
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } };
    const start = () => { stop(); timer = setInterval(() => void load(), REFRESH_MS); };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - updatedRef.current >= REFRESH_MS) void load();
        start();
      } else {
        stop();
      }
    };
    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => { stop(); document.removeEventListener('visibilitychange', onVisibility); };
  }, [load]);

  return { snap, status, refreshing, offline, refresh: load };
}

const LEVEL: Record<PhoneLevel, { tone: Tone; key: string; fallback: string; whyKey: string; why: string }> = {
  good: { tone: 'ok', key: 'sysAdmin.platform.good', fallback: 'All good', whyKey: 'sysAdmin.platform.whyGood', why: 'The server, the database and the required setup are fine.' },
  attention: { tone: 'warn', key: 'sysAdmin.platform.attention', fallback: 'Needs attention', whyKey: 'sysAdmin.platform.whyAttention', why: 'The server answers, but a setup step is open or a job failed. See the cards below.' },
  down: { tone: 'bad', key: 'sysAdmin.platform.down', fallback: 'Down', whyKey: 'sysAdmin.platform.whyDown', why: 'The server or its database is not answering.' },
  offline: { tone: 'neutral', key: 'sysAdmin.platform.offline', fallback: 'No connection from this phone', whyKey: 'sysAdmin.platform.whyOffline', why: 'Check your mobile data or Wi-Fi. The platform itself may be fine.' },
  unknown: { tone: 'neutral', key: 'sysAdmin.platform.checking', fallback: 'Checking…', whyKey: 'sysAdmin.platform.whyChecking', why: 'Asking the server.' },
};
const DOT: Record<Tone, string> = { ok: 'bg-action', bad: 'bg-alert', neutral: 'bg-rule-strong', warn: 'bg-amber' };

function StatusLine({ level }: { level: PhoneLevel }) {
  const { t } = useTranslation();
  const l = LEVEL[level];
  return (
    <section
      aria-labelledby="platform-status" aria-live="polite"
      data-testid="platform-status"
      data-level={level}
      className="rounded-tile border border-rule bg-tile p-4 sm:p-5"
    >
      <div className="flex items-center gap-3">
        <span aria-hidden className={`h-4 w-4 shrink-0 rounded-full ${DOT[l.tone]}`} />
        <h2 id="platform-status" className="font-display text-[24px] leading-tight tracking-[-0.01em] text-ink">
          {t(l.key, l.fallback)}
        </h2>
      </div>
      <p className="mt-2 text-[14px] text-muted">{t(l.whyKey, l.why)}</p>
    </section>
  );
}

function InfoCard({ name, tone, label, detail, testId }: { name: string; tone: Tone; label: string; detail?: string; testId?: string }) {
  return (
    <li data-testid={testId} className="flex min-h-12 flex-col justify-between gap-2 rounded-tile border border-rule bg-tile p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[14px] font-semibold text-ink">{name}</span>
        <StatusChip tone={tone}>{label}</StatusChip>
      </div>
      {detail ? <p className="text-[14px] text-muted">{detail}</p> : null}
    </li>
  );
}

function Cards({ snap }: { snap: Snapshot }) {
  const { t, i18n } = useTranslation();
  const redisLabel = useRedisLabel();
  const text = useSetupText();
  const items = snap.setup ? buildSetupItems(snap.setup) : [];
  const fromSetup = (id: string, detail?: string) => {
    const it: SetupItem | undefined = items.find((i) => i.id === id);
    const name = text(id).name;
    if (!it) return { name, tone: 'neutral' as Tone, label: t('sysAdmin.setup.notReported', 'Not reported'), detail };
    const s = setupRowStatus(it);
    return { name, tone: s.tone, label: t(s.key, s.fallback), detail };
  };
  const h = snap.health;

  const apiCard = !snap.healthFailed && snap.latencyMs !== null
    ? {
        name: t('sysAdmin.platform.api', 'API'),
        tone: (snap.latencyMs >= SLOW_MS ? 'warn' : 'ok') as Tone,
        label: t('sysAdmin.setup.ready', 'Ready'),
        detail: snap.latencyMs >= SLOW_MS
          ? t('sysAdmin.platform.apiSlow', '{{ms}} ms. Slow: the server may have been asleep.', { ms: snap.latencyMs })
          : t('sysAdmin.platform.apiMs', 'Answered in {{ms}} ms', { ms: snap.latencyMs }),
      }
    : { name: t('sysAdmin.platform.api', 'API'), tone: (snap.healthFailed ? 'bad' : 'neutral') as Tone, label: snap.healthFailed ? t('sysAdmin.health.unreachable', 'Unreachable') : t('sysAdmin.setup.notReported', 'Not reported') };

  const db = h?.database;
  const database = {
    name: text('database').name,
    tone: (db?.ok === true ? 'ok' : db?.ok === false ? 'bad' : 'neutral') as Tone,
    label: db?.ok === true ? t('sysAdmin.setup.ready', 'Ready') : db?.ok === false ? t('sysAdmin.health.unreachable', 'Unreachable') : t('sysAdmin.setup.notReported', 'Not reported'),
    detail: db?.latencyMs != null ? t('sysAdmin.platform.apiMs', 'Answered in {{ms}} ms', { ms: Math.round(db.latencyMs) }) : undefined,
  };
  const redis = h
    ? { name: text('redis').name, tone: redisTone(h.redis), label: h.redis === 'ok' ? t('sysAdmin.setup.ready', 'Ready') : h.redis === 'not configured' ? t('sysAdmin.setup.notSet', 'Not set up') : redisLabel(h.redis) }
    : { name: text('redis').name, tone: 'neutral' as Tone, label: t('sysAdmin.setup.notReported', 'Not reported') };
  const push = { name: t('sysAdmin.platform.push', 'Push notifications'), tone: 'neutral' as Tone, label: t('sysAdmin.setup.notReported', 'Not reported'), detail: t('sysAdmin.platform.pushNote', 'The server does not report this yet.') };

  const job = h ? reminderJob(h.jobs) : null;
  const jState = job ? jobState(job) : null;
  const when = job?.lastRun?.finishedAt ?? job?.lastRun?.startedAt ?? null;
  const reminder = {
    name: t('sysAdmin.platform.reminder', 'Last reminder job'),
    tone: (jState === 'ok' ? 'ok' : jState === 'failed' ? 'bad' : 'neutral') as Tone,
    label: !job ? t('sysAdmin.setup.notReported', 'Not reported') : jState === 'ok' ? t('sysAdmin.jobs.ok', 'OK') : jState === 'failed' ? t('sysAdmin.jobs.failed', 'Failed') : jState === 'never' ? t('sysAdmin.jobs.never', 'Not run yet') : t('sysAdmin.jobs.running', 'Running or interrupted'),
    detail: when ? formatDateTime(when, i18n.language) : undefined,
  };

  const f = snap.failures;
  const failures = {
    name: t('sysAdmin.platform.failures', 'Failed actions, last 24 hours'),
    tone: (f === null ? 'neutral' : f.count > 0 ? 'warn' : 'ok') as Tone,
    label: f === null ? t('sysAdmin.setup.notReported', 'Not reported') : f.count === 0 ? t('sysAdmin.platform.none', 'None') : f.atLeast ? t('sysAdmin.platform.atLeast', '{{count}} or more', { count: f.count }) : String(f.count),
    detail: t('sysAdmin.platform.failuresNote', 'Counted from the latest {{n}} audit records. No names or details are shown.', { n: AUDIT_PAGE_SIZE }),
  };

  const cards: { id: string; c: { name: string; tone: Tone; label: string; detail?: string } }[] = [
    { id: 'api', c: apiCard },
    { id: 'database', c: database },
    { id: 'redis', c: redis },
    { id: 'storage', c: fromSetup('documentStorage') },
    { id: 'email', c: fromSetup('emailProvider') },
    { id: 'push', c: push },
    { id: 'errors', c: fromSetup('sentry') },
    { id: 'logs', c: fromSetup('otlp') },
    { id: 'reminder', c: reminder },
    { id: 'failures', c: failures },
  ];
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label={t('sysAdmin.platform.cards', 'Platform checks')}>
      {cards.map(({ id, c }) => (
        <InfoCard key={id} testId={`card-${id}`} {...c} />
      ))}
    </ul>
  );
}

/** Looks one request id up and shows only external links and a count: the recorded actions themselves stay on the full lookup page. */
function RequestLookup() {
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Lookup | null>(null);
  const [failed, setFailed] = useState(false);
  const id = input.trim();
  const valid = REQUEST_ID_RE.test(id);
  const showInvalid = touched && !valid;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setFailed(false);
    try {
      const res = await api.get('/system-admin/errors/lookup', { params: { requestId: id } });
      setResult(normalizeLookup(res.data, id));
    } catch {
      setResult(null);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const links = result
    ? [
        { href: result.sentryUrl, label: t('sysAdmin.platform.linkSentry', 'Open in error tracker') },
        { href: result.grafanaLogsUrl, label: t('sysAdmin.platform.linkLogs', 'Open the logs') },
        { href: result.grafanaTraceUrl, label: t('sysAdmin.platform.linkTrace', 'Open the trace') },
      ].filter((l): l is { href: string; label: string } => Boolean(l.href))
    : [];

  return (
    <Card>
      <SectionTitle>{t('sysAdmin.platform.lookupTitle', 'Look up a request id')}</SectionTitle>
      <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-3">
        <div>
          <label htmlFor="platform-request-id" className="text-sm font-semibold text-ink">{t('sysAdmin.errors.label', 'Request id')}</label>
          <input
            id="platform-request-id"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onBlur={() => input !== '' && setTouched(true)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={showInvalid || undefined}
            aria-describedby="platform-request-id-help"
            className={`mt-1 min-h-12 w-full rounded-control border bg-tile px-3 font-mono text-[14px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action ${showInvalid ? 'border-alert' : 'border-rule-strong'}`}
          />
          <p id="platform-request-id-help" role={showInvalid ? 'alert' : undefined} className={`mt-1 text-[14px] ${showInvalid ? 'text-alert' : 'text-muted'}`}>
            {showInvalid
              ? (id === '' ? t('sysAdmin.errors.required', 'Enter the request id from the error message.') : t('sysAdmin.errors.invalid', 'A request id is 8 to 128 characters: letters, numbers, dot, dash or underscore. No spaces.'))
              : t('sysAdmin.platform.lookupHint', 'Paste the id shown with an error.')}
          </p>
        </div>
        <Button type="submit" loading={busy} disabled={busy} className="min-h-12 w-full sm:w-auto sm:self-start">
          {t('sysAdmin.errors.search', 'Look up')}
        </Button>
      </form>
      <div aria-live="polite" className="mt-3 space-y-3">
        {failed && <p role="alert" className="text-[14px] text-alert">{t('sysAdmin.platform.lookupFailed', 'The lookup did not work. Check the id and try again.')}</p>}
        {result && (
          <div data-testid="lookup-result" className="space-y-3">
            <p className="text-[14px] text-ink">
              {result.auditLogs.length > 0
                ? t('sysAdmin.platform.lookupCount', '{{count}} recorded action(s) carry this id.', { count: result.auditLogs.length })
                : t('sysAdmin.platform.lookupNone', 'No recorded actions carry this id.')}
            </p>
            {links.length > 0 ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {links.map((l) => (
                  <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className={`${btnPrimary} min-h-12`}>
                    {l.label}
                    <span className="sr-only"> {t('sysAdmin.errors.newTab', '(opens in a new tab)')}</span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="text-[14px] text-muted">{t('sysAdmin.platform.lookupNoLinks', 'No error-tracker or log links came back for this id.')}</p>
            )}
            <Link href={`/system-admin/errors?requestId=${encodeURIComponent(result.requestId)}`} className={`${btnSecondary} min-h-12`}>
              {t('sysAdmin.platform.openFull', 'Open the full lookup')}
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}

function QuickLinks() {
  const { t } = useTranslation();
  const links = [
    { href: externalLink(process.env.NEXT_PUBLIC_SENTRY_URL), label: t('sysAdmin.platform.quickSentry', 'Error tracker (Sentry)') },
    { href: externalLink(process.env.NEXT_PUBLIC_GRAFANA_URL), label: t('sysAdmin.platform.quickGrafana', 'Logs and metrics (Grafana)') },
  ].filter((l): l is { href: string; label: string } => Boolean(l.href));
  if (links.length === 0) return null;
  return (
    <Card>
      <SectionTitle>{t('sysAdmin.platform.quickTitle', 'Quick links')}</SectionTitle>
      <ul className="flex flex-col gap-2 sm:flex-row">
        {links.map((l) => (
          <li key={l.label} className="sm:flex-1">
            <a href={l.href} target="_blank" rel="noopener noreferrer" className={`${btnSecondary} min-h-12 w-full`}>
              {l.label}
              <span className="sr-only"> {t('sysAdmin.errors.newTab', '(opens in a new tab)')}</span>
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function PlatformHealth() {
  const { t, i18n } = useTranslation();
  const r = usePlatformSnapshot();
  const time = r.snap
    ? `${new Date(r.snap.updatedAt).toLocaleTimeString(i18n.language, { timeZone: 'Africa/Kigali', hour: '2-digit', minute: '2-digit' })} ${t('adminSetup.kigaliTime', 'Kigali time')}`
    : '';
  const level: PhoneLevel = r.snap
    ? phoneLevel({ health: r.snap.health, setup: r.snap.setup, healthFailed: r.snap.healthFailed, offline: r.offline && r.snap.health === null })
    : 'unknown';

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('adminShell.platform', 'Platform')}</p>
          <h1 className="font-display text-[28px] leading-tight tracking-[-0.01em] text-ink">{t('sysAdmin.platform.title', 'Platform health')}</h1>
        </div>
        <Button onClick={() => void r.refresh()} loading={r.refreshing} disabled={r.refreshing} className="min-h-12 w-full sm:w-auto">
          {r.refreshing ? t('sysAdmin.common.refreshing', 'Refreshing…') : t('sysAdmin.platform.refresh', 'Refresh')}
        </Button>
      </header>

      {r.status === 'forbidden' && <NotPermitted />}
      {r.status === 'loading' && (
        <div role="status" aria-label={t('sysAdmin.common.loading', 'Loading…')} className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}
      {r.status === 'ready' && r.snap && (
        <>
          <StatusLine level={level} />
          <p className="text-[14px] text-muted" aria-live="polite">
            {t('sysAdmin.common.updatedAt', 'Updated {{time}}', { time })} · {t('sysAdmin.platform.autoNote', 'refreshes every 60 s while this page is open')}
          </p>
          <Cards snap={r.snap} />
          <RequestLookup />
          <QuickLinks />
        </>
      )}
    </div>
  );
}
