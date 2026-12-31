'use client';

import DataTable from '@/components/table/DataTable';
import { useTranslation } from 'react-i18next';
import {
  type Health,
  type JobRow,
  type RedisState,
  durationMs,
  formatDateTime,
  formatDuration,
  formatUptime,
  jobState,
  truncate,
} from '@/lib/systemAdmin';
import { Card, SectionTitle, StatusChip, type Tone } from './kit';

export function redisTone(r: RedisState): Tone {
  return r === 'ok' ? 'ok' : r === 'unreachable' ? 'bad' : 'neutral';
}

export function useRedisLabel() {
  const { t } = useTranslation();
  return (r: RedisState) =>
    r === 'ok'
      ? t('sysAdmin.health.ok', 'OK')
      : r === 'unreachable'
        ? t('sysAdmin.health.unreachable', 'Unreachable')
        : r === 'not configured'
          ? t('sysAdmin.health.notConfigured', 'Not configured')
          : t('sysAdmin.health.unknown', 'Unknown');
}

/** The four status cards; also reused (compact) on the overview. */
export function HealthStatusCards({ health }: { health: Health }) {
  const { t } = useTranslation();
  const redisLabel = useRedisLabel();
  const db = health.database;
  const dbTone: Tone = db.ok === true ? 'ok' : db.ok === false ? 'bad' : 'neutral';
  const dbLabel = db.ok === true ? t('sysAdmin.health.ok', 'OK') : db.ok === false ? t('sysAdmin.health.unreachable', 'Unreachable') : t('sysAdmin.health.unknown', 'Unknown');
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card index={0}>
        <p className="text-sm font-medium text-muted">{t('sysAdmin.health.api', 'API')}</p>
        <div className="mt-2"><StatusChip tone="ok">{t('sysAdmin.health.running', 'Running')}</StatusChip></div>
        <p className="mt-3 text-sm text-muted">
          {t('sysAdmin.health.uptime', 'Uptime')}: <span className="font-semibold text-ink tabular-nums">{formatUptime(health.api.uptimeSeconds)}</span>
        </p>
      </Card>
      <Card index={1}>
        <p className="text-sm font-medium text-muted">{t('sysAdmin.health.database', 'Database')}</p>
        <div className="mt-2"><StatusChip tone={dbTone}>{dbLabel}</StatusChip></div>
        <p className="mt-3 text-sm text-muted">
          {t('sysAdmin.health.latency', 'Response time')}: <span className="font-semibold text-ink tabular-nums">{db.latencyMs === null ? '—' : `${db.latencyMs.toFixed(1)} ms`}</span>
        </p>
      </Card>
      <Card index={2}>
        <p className="text-sm font-medium text-muted">{t('sysAdmin.health.redis', 'Redis cache')}</p>
        <div className="mt-2"><StatusChip tone={redisTone(health.redis)}>{redisLabel(health.redis)}</StatusChip></div>
        <p className="mt-3 text-sm text-muted">
          {health.redis === 'not configured'
            ? t('sysAdmin.health.redisOptional', 'Optional: the platform runs without it.')
            : health.redis === 'unreachable'
              ? t('sysAdmin.health.redisDown', 'Configured but not answering.')
              : '\u00A0'}
        </p>
      </Card>
      <Card index={3}>
        <p className="text-sm font-medium text-muted">{t('sysAdmin.health.migrations', 'Database migrations')}</p>
        <p className="mt-2 font-display text-[28px] leading-none text-ink tabular-nums">{health.migrations.applied ?? '—'}</p>
        <p className="mt-3 break-all text-sm text-muted" title={health.migrations.latest ?? undefined}>
          {t('sysAdmin.health.latestMigration', 'Latest')}: <span className="text-ink">{health.migrations.latest ?? '—'}</span>
        </p>
      </Card>
    </div>
  );
}

export function ApiFacts({ health }: { health: Health }) {
  const { t } = useTranslation();
  const v = health.api.version;
  return (
    <Card index={4}>
      <SectionTitle>{t('sysAdmin.health.build', 'This server')}</SectionTitle>
      <dl className="grid gap-4 sm:grid-cols-3">
        <div>
          <dt className="text-sm text-muted">{t('sysAdmin.health.version', 'Version')}</dt>
          <dd className="mt-1 font-mono text-sm text-ink" title={v ?? undefined}>{v ? v.slice(0, 12) : t('sysAdmin.health.versionUnknown', 'Not reported')}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">{t('sysAdmin.health.environment', 'Environment')}</dt>
          <dd className="mt-1 text-sm font-semibold text-ink">{health.api.appEnv ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">{t('sysAdmin.health.uptime', 'Uptime')}</dt>
          <dd className="mt-1 text-sm font-semibold tabular-nums text-ink">{formatUptime(health.api.uptimeSeconds)}</dd>
        </div>
      </dl>
    </Card>
  );
}

function JobStatus({ job }: { job: JobRow }) {
  const { t } = useTranslation();
  const s = jobState(job);
  if (s === 'ok') return <StatusChip tone="ok">{t('sysAdmin.jobs.ok', 'OK')}</StatusChip>;
  if (s === 'failed') return <StatusChip tone="bad">{t('sysAdmin.jobs.failed', 'Failed')}</StatusChip>;
  if (s === 'running') return <StatusChip tone="neutral">{t('sysAdmin.jobs.running', 'Running or interrupted')}</StatusChip>;
  return <StatusChip tone="neutral">{t('sysAdmin.jobs.never', 'Not run yet')}</StatusChip>;
}

export function JobsTable({ jobs }: { jobs: JobRow[] }) {
  const { t, i18n } = useTranslation();
  return (
    <Card index={5}>
      <SectionTitle>{t('sysAdmin.jobs.title', 'Scheduled jobs')}</SectionTitle>
      {jobs.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{t('sysAdmin.jobs.empty', 'This server did not report any scheduled jobs.')}</p>
      ) : (
        <DataTable
          columns={[
            { key: 'job', header: t('sysAdmin.jobs.job', 'Job'), cell: (j: JobRow) => <span className="font-mono text-[14px] text-ink">{j.jobName}</span> },
            { key: 'last', header: t('sysAdmin.jobs.lastRun', 'Last run'), cell: (j) => <span className="text-ink">{formatDateTime(j.lastRun?.startedAt ?? null, i18n.language)}</span> },
            { key: 'dur', header: t('sysAdmin.jobs.duration', 'Duration'), cell: (j) => <span className="tabular-nums text-ink">{formatDuration(durationMs(j.lastRun))}</span> },
            {
              key: 'res',
              header: t('sysAdmin.jobs.result', 'Result'),
              cell: (j) => (
                <>
                  <JobStatus job={j} />
                  {j.lastRun?.ok === false && j.lastRun.errorMessage && (
                    <p className="mt-1 max-w-[34ch] break-words text-sm text-alert" title={j.lastRun.errorMessage}>
                      {truncate(j.lastRun.errorMessage)}
                    </p>
                  )}
                </>
              ),
            },
            { key: 'next', header: t('sysAdmin.jobs.nextRun', 'Next run'), cell: (j) => <span className="text-ink">{formatDateTime(j.nextRunAt, i18n.language)}</span> },
          ]}
          rows={jobs}
          rowKey={(j) => j.jobName}
        />
      )}
    </Card>
  );
}
