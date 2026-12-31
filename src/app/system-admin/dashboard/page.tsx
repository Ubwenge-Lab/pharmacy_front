'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ClipboardDocumentCheckIcon, MagnifyingGlassIcon, ShieldCheckIcon } from '@heroicons/react/24/outline';
import { Button, Input, Kpi } from '@/components/ui';
import {
  REQUEST_ID_RE,
  durationMs,
  formatDateTime,
  formatDuration,
  formatUptime,
  jobState,
  normalizeHealth,
  normalizeSetup,
  normalizeUsage,
  type Health,
  type JobRow,
  type SetupCheck,
} from '@/lib/systemAdmin';
import { buildSetupItems, type SetupItem } from '@/lib/setupItems';
import { platformStatus, type PlatformLevel } from '@/lib/platformStatus';
import {
  Card,
  PageHead,
  SectionTitle,
  Skeleton,
  StatusChip,
  btnSecondary,
  useSysAdminResource,
  type Tone,
} from '@/components/system-admin/kit';
import HelpTourCard from '@/components/help/HelpTourCard';
import { redisTone, useRedisLabel } from '@/components/system-admin/HealthView';
import { setupRowStatus, useSetupText } from '@/components/system-admin/SetupRows';

interface Stats {
  systemUptime: number | null;
  activeErrors: number | null;
  auditLogsToday: number | null;
}
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const normalizeStats = (raw: unknown): Stats => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { systemUptime: num(r.systemUptime), activeErrors: num(r.activeErrors), auditLogsToday: num(r.auditLogsToday) };
};

const LEVEL: Record<PlatformLevel, { tone: Tone; key: string; fallback: string }> = {
  ok: { tone: 'ok', key: 'adminHome.levelOk', fallback: 'The platform looks healthy' },
  watch: { tone: 'warn', key: 'adminHome.levelWatch', fallback: 'Working, with things to look at' },
  attention: { tone: 'bad', key: 'adminHome.levelAttention', fallback: 'Needs attention' },
  unknown: { tone: 'neutral', key: 'adminHome.levelUnknown', fallback: 'Checking the platform' },
};

const ISSUE: Record<string, [string, string]> = {
  database: ['adminHome.issueDatabase', 'The database is not reachable'],
  requiredSetup: ['adminHome.issueRequiredSetup', 'Required setup items not ready: {{count}}'],
  failedJobs: ['adminHome.issueFailedJobs', 'Scheduled jobs that failed their last run: {{count}}'],
  redis: ['adminHome.issueRedis', 'The cache is configured but not answering'],
  activeErrors: ['adminHome.issueActiveErrors', 'Active errors: {{count}}'],
  recommendedSetup: ['adminHome.issueRecommendedSetup', 'Recommended setup steps left: {{count}}'],
};

function ServiceTile({ name, tone, label, href }: { name: string; tone: Tone; label: string; href?: string }) {
  const body = (
    <>
      <span className="text-[14px] font-semibold text-ink">{name}</span>
      <StatusChip tone={tone}>{label}</StatusChip>
    </>
  );
  const cls = 'flex min-h-11 flex-wrap items-center justify-between gap-2 rounded-control border border-rule bg-canvas px-3 py-2';
  return href ? (
    <Link href={href} className={`${cls} hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Services({ health, setup, healthState, setupState }: { health: Health | null; setup: SetupCheck | null; healthState: string; setupState: string }) {
  const { t } = useTranslation();
  const redisLabel = useRedisLabel();
  const text = useSetupText();
  const items = setup ? buildSetupItems(setup) : [];
  const byId = (id: string): SetupItem | undefined => items.find((i) => i.id === id);
  const fromSetup = (id: string) => {
    const it = byId(id);
    if (!it) return null;
    const s = setupRowStatus(it);
    return { name: text(id).name, tone: s.tone, label: t(s.key, s.fallback), href: it.state === 'ready' ? undefined : '/system-admin/setup-check' };
  };
  const db = health?.database.ok;
  const tiles = [
    {
      name: text('database').name,
      tone: (db === true ? 'ok' : db === false ? 'bad' : 'neutral') as Tone,
      label: db === true ? t('sysAdmin.health.ok', 'OK') : db === false ? t('sysAdmin.health.unreachable', 'Unreachable') : t('sysAdmin.setup.notReported', 'Not reported'),
      href: db === false ? '/system-admin/health' : undefined,
    },
    health
      ? { name: text('redis').name, tone: redisTone(health.redis), label: health.redis === 'not configured' ? t('sysAdmin.setup.notSet', 'Not set up') : redisLabel(health.redis), href: health.redis === 'unreachable' ? '/system-admin/health' : undefined }
      : { name: text('redis').name, tone: 'neutral' as Tone, label: t('sysAdmin.setup.notReported', 'Not reported'), href: undefined },
    fromSetup('documentStorage') ?? { name: text('documentStorage').name, tone: 'neutral' as Tone, label: t('sysAdmin.setup.notReported', 'Not reported'), href: undefined },
    fromSetup('emailProvider') ?? { name: text('emailProvider').name, tone: 'neutral' as Tone, label: t('sysAdmin.setup.notReported', 'Not reported'), href: undefined },
    fromSetup('sentry') ?? { name: text('sentry').name, tone: 'neutral' as Tone, label: t('sysAdmin.setup.notReported', 'Not reported'), href: undefined },
    fromSetup('otlp') ?? { name: text('otlp').name, tone: 'neutral' as Tone, label: t('sysAdmin.setup.notReported', 'Not reported'), href: undefined },
    fromSetup('video') ?? { name: text('video').name, tone: 'neutral' as Tone, label: t('sysAdmin.setup.notReported', 'Not reported'), href: undefined },
  ];
  const loading = healthState === 'loading' && setupState === 'loading';
  return (
    <Card>
      <SectionTitle
        aside={
          <Link href="/system-admin/setup-check" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
            {t('adminHome.openSetup', 'Open setup check')} &rarr;
          </Link>
        }
      >
        {t('adminHome.servicesTitle', 'Services')}
      </SectionTitle>
      {loading ? (
        <div role="status" aria-label={t('sysAdmin.common.loading', 'Loading…')} className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11" />)}
        </div>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {tiles.map((tile) => (
            <li key={tile.name}><ServiceTile {...tile} /></li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Jobs({ health, state }: { health: Health | null; state: string }) {
  const { t, i18n } = useTranslation();
  const order = { failed: 0, running: 1, never: 2, ok: 3 } as const;
  const jobs: JobRow[] = health ? [...health.jobs].sort((a, b) => order[jobState(a)] - order[jobState(b)]) : [];
  return (
    <Card>
      <SectionTitle
        aside={
          <Link href="/system-admin/health" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
            {t('adminHome.openHealth', 'Open health view')} &rarr;
          </Link>
        }
      >
        {t('sysAdmin.jobs.title', 'Scheduled jobs')}
      </SectionTitle>
      {state === 'loading' ? (
        <Skeleton className="h-24 w-full" />
      ) : jobs.length === 0 ? (
        <p className="py-2 text-[14px] text-muted">{t('sysAdmin.jobs.empty', 'This server did not report any scheduled jobs.')}</p>
      ) : (
        <ul className="divide-y divide-rule">
          {jobs.map((j) => {
            const s = jobState(j);
            const tone: Tone = s === 'ok' ? 'ok' : s === 'failed' ? 'bad' : 'neutral';
            const label = s === 'ok' ? t('sysAdmin.jobs.ok', 'OK') : s === 'failed' ? t('sysAdmin.jobs.failed', 'Failed') : s === 'running' ? t('sysAdmin.jobs.running', 'Running or interrupted') : t('sysAdmin.jobs.never', 'Not run yet');
            return (
              <li key={j.jobName} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
                <div className="min-w-0">
                  <p className="break-all font-mono text-[14px] text-ink">{j.jobName}</p>
                  <p className="text-[14px] text-muted">
                    {t('sysAdmin.jobs.lastRun', 'Last run')}: {formatDateTime(j.lastRun?.startedAt ?? null, i18n.language)} · {formatDuration(durationMs(j.lastRun))}
                  </p>
                </div>
                <StatusChip tone={tone}>{label}</StatusChip>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function ErrorLookup() {
  const { t } = useTranslation();
  const router = useRouter();
  const [value, setValue] = useState('');
  const [touched, setTouched] = useState(false);
  const trimmed = value.trim();
  const valid = REQUEST_ID_RE.test(trimmed);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (valid) router.push(`/system-admin/errors?requestId=${encodeURIComponent(trimmed)}`);
  };
  return (
    <Card>
      <SectionTitle>{t('adminHome.lookupTitle', 'Look up an error')}</SectionTitle>
      <p className="mb-3 text-[14px] text-muted">{t('adminHome.lookupBody', 'Paste the request id from an error message to find its logs and error report.')}</p>
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-start" noValidate>
        <div className="min-w-0 flex-1">
          <Input
            aria-label={t('adminHome.lookupLabel', 'Request id')}
            placeholder={t('adminHome.lookupLabel', 'Request id')}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={touched && !valid ? true : undefined}
            aria-describedby={touched && !valid ? 'lookup-err' : undefined}
            autoComplete="off"
            spellCheck={false}
            className="font-mono"
          />
          {touched && !valid && (
            <p id="lookup-err" role="alert" className="mt-1 text-[14px] text-alert">
              {trimmed === '' ? t('sysAdmin.errors.required', 'Enter the request id from the error message.') : t('sysAdmin.errors.invalid', 'A request id is 8 to 128 characters: letters, numbers, dot, dash or underscore. No spaces.')}
            </p>
          )}
        </div>
        <Button type="submit">{t('adminHome.lookupGo', 'Look up')}</Button>
      </form>
    </Card>
  );
}

export default function SystemAdminDashboard() {
  const { t } = useTranslation();
  const health = useSysAdminResource({ path: '/system-admin/health', normalize: normalizeHealth, intervalMs: 30_000 });
  const setup = useSysAdminResource({ path: '/system-admin/setup-check', normalize: normalizeSetup });
  const usage = useSysAdminResource({ path: '/system-admin/usage', normalize: normalizeUsage });
  const stats = useSysAdminResource({ path: '/system-admin/stats', normalize: normalizeStats });

  const refreshAll = () => {
    void health.refresh();
    void setup.refresh();
    void usage.refresh();
    void stats.refresh();
  };
  const busy = health.refreshing || setup.refreshing || usage.refreshing || stats.refreshing;
  const status = platformStatus({ health: health.data, setup: setup.data, activeErrors: stats.data?.activeErrors ?? null });
  const lvl = LEVEL[status.level];
  const sum = (m: Record<string, number>) => Object.values(m).reduce((s, n) => s + n, 0);
  const u = usage.data;
  const s = stats.data;
  const dash = '—';
  const fmt = (n: number | null | undefined) => (n === null || n === undefined ? dash : n.toLocaleString());
  const allLoading = health.status === 'loading' && setup.status === 'loading' && stats.status === 'loading';

  return (
    <div className="space-y-4">
      <PageHead
        title={t('adminShell.dashboard', 'Dashboard')}
        lede={t('adminHome.lede', 'Is the platform healthy? Services, scheduled jobs and usage at a glance.')}
        actions={
          <>
            <Link href="/system-admin/audit-logs" className={btnSecondary}>{t('sysAdmin.nav.audit', 'Audit logs')}</Link>
            <Button onClick={refreshAll} loading={busy} disabled={busy}>{t('adminSetup.recheck', 'Re-check')}</Button>
          </>
        }
      />

      <HelpTourCard role="systemAdmin" />

      <Card>
        {allLoading ? (
          <Skeleton className="h-12 w-2/3" />
        ) : (
          <div className="flex flex-wrap items-start justify-between gap-3" aria-live="polite">
            <div className="min-w-0">
              <StatusChip tone={lvl.tone}>{t(lvl.key, lvl.fallback)}</StatusChip>
              {status.issues.length > 0 ? (
                <ul className="mt-2 space-y-0.5 text-[14px] text-ink" data-testid="platform-issues">
                  {status.issues.map((i) => (
                    <li key={i.id}>{t(ISSUE[i.id][0], ISSUE[i.id][1], { count: i.count })}</li>
                  ))}
                </ul>
              ) : status.level === 'ok' ? (
                <p className="mt-2 text-[14px] text-muted">{t('adminHome.allGood', 'Database, services and scheduled jobs report no problems.')}</p>
              ) : (
                <p className="mt-2 text-[14px] text-muted">{t('adminHome.noStatus', 'Status is not available right now.')}</p>
              )}
            </div>
            {health.updatedAt && (
              <p className="text-[14px] text-muted">
                {t('adminSetup.lastChecked', 'Last checked {{time}}', {
                  time: new Date(health.updatedAt).toLocaleTimeString(undefined, { timeZone: 'Africa/Kigali', hour: '2-digit', minute: '2-digit' }),
                })}
              </p>
            )}
          </div>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6" data-testid="dash-tiles">
        {health.status === 'loading' && stats.status === 'loading' && usage.status === 'loading' ? (
          Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[88px]" />)
        ) : (
          <>
            <Kpi label={t('adminHome.uptime', 'Uptime')} value={formatUptime(s?.systemUptime ?? health.data?.api.uptimeSeconds ?? null)} />
            <Kpi label={t('adminHome.activeErrors', 'Active errors')} value={fmt(s?.activeErrors)} tone={(s?.activeErrors ?? 0) > 0 ? 'alert' : 'default'} />
            <Kpi label={t('adminHome.auditToday', 'Audit events today')} value={fmt(s?.auditLogsToday)} />
            <Kpi label={t('adminHome.users', 'Users')} value={u ? fmt(sum(u.usersByRole)) : dash} />
            <Kpi label={t('adminHome.orders7', 'Orders, last 7 days')} value={fmt(u?.orders.last7Days)} />
            <Kpi label={t('adminHome.appts7', 'Appointments, last 7 days')} value={fmt(u?.appointments.last7Days)} />
          </>
        )}
      </div>

      <Services health={health.data} setup={setup.data} healthState={health.status} setupState={setup.status} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Jobs health={health.data} state={health.status} />
        <div className="space-y-4">
          <ErrorLookup />
          <Card>
            <SectionTitle>{t('sysAdmin.nav.audit', 'Audit logs')}</SectionTitle>
            <p className="mb-3 text-[14px] text-muted">{t('adminHome.auditBody', 'See who did what across the platform, newest first.')}</p>
            <div className="flex flex-wrap gap-2">
              <Link href="/system-admin/audit-logs" className={btnSecondary}>
                <ShieldCheckIcon className="h-4 w-4" aria-hidden />
                {t('adminHome.auditOpen', 'Open audit logs')}
              </Link>
              <Link href="/system-admin/errors" className={btnSecondary}>
                <MagnifyingGlassIcon className="h-4 w-4" aria-hidden />
                {t('sysAdmin.nav.errors', 'Error lookup')}
              </Link>
              <Link href="/system-admin/setup-check" className={btnSecondary}>
                <ClipboardDocumentCheckIcon className="h-4 w-4" aria-hidden />
                {t('sysAdmin.nav.setup', 'Setup check')}
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
