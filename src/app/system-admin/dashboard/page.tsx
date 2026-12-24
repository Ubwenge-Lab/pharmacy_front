'use client';

import { useAuth } from '@/context/AuthContext';
import { ShieldCheckIcon, ServerStackIcon, CodeBracketSquareIcon } from '@heroicons/react/24/outline';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { normalizeHealth } from '@/lib/systemAdmin';
import PageHeader from '@/components/shell/PageHeader';
import { StatusChip } from '@/components/system-admin/kit';
import { redisTone, useRedisLabel } from '@/components/system-admin/HealthView';
import type { Health } from '@/lib/systemAdmin';

interface SystemStats {
  systemUptime: number;
  activeErrors: number;
  auditLogsToday: number;
}

function HealthSummaryCard() {
  const { t } = useTranslation();
  const redisLabel = useRedisLabel();
  const [health, setHealth] = useState<Health | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    api.get('/system-admin/health')
      .then((res) => live && setHealth(normalizeHealth(res.data)))
      .catch(() => live && setFailed(true));
    return () => { live = false; };
  }, []);
  const failedJobs = health ? health.jobs.filter((j) => j.lastRun?.ok === false).length : 0;
  const dbOk = health?.database.ok;
  return (
    <section aria-labelledby="health-summary" className="sa-rise bg-tile rounded-tile p-6 border border-rule shadow-sm">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-brass/35 pb-2">
        <h2 id="health-summary" className="font-display text-[18px] text-ink">{t('sysAdmin.overview.healthTitle', 'System health')}</h2>
        <Link href="/system-admin/health" className="inline-flex min-h-11 items-center text-sm font-semibold text-action hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
          {t('sysAdmin.overview.healthLink', 'Open full health view')} &rarr;
        </Link>
      </div>
      {failed ? (
        <p className="text-sm text-muted">{t('sysAdmin.overview.healthUnavailable', 'Health information is not available right now.')}</p>
      ) : !health ? (
        <div aria-hidden className="sa-skeleton h-8 w-2/3 rounded-control" />
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <StatusChip tone={dbOk === true ? 'ok' : dbOk === false ? 'bad' : 'neutral'}>{t('sysAdmin.health.database', 'Database')}: {dbOk === true ? t('sysAdmin.health.ok', 'OK') : dbOk === false ? t('sysAdmin.health.unreachable', 'Unreachable') : t('sysAdmin.health.unknown', 'Unknown')}</StatusChip>
          <StatusChip tone={redisTone(health.redis)}>{t('sysAdmin.health.redis', 'Redis cache')}: {redisLabel(health.redis)}</StatusChip>
          <StatusChip tone={failedJobs > 0 ? 'bad' : 'ok'}>
            {failedJobs > 0
              ? t('sysAdmin.overview.jobsFailed', '{{count}} job(s) failed last run', { count: failedJobs })
              : t('sysAdmin.overview.jobsOk', 'Scheduled jobs: no failures')}
          </StatusChip>
        </div>
      )}
    </section>
  );
}

export default function SystemAdminDashboard() {
  const { user } = useAuth();
  const [systemStats, setSystemStats] = useState<SystemStats | null>(null);

  useEffect(() => {
  const fetchStats = async () => {
  try {
  const { data } = await api.get('/system-admin/stats');
  setSystemStats(data);
  } catch (error) {
  toast.error('Failed to load system stats');
  }
  };
  fetchStats();
  }, []);

  const formatUptime = (seconds: number) => {
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
  };

  const stats = [
  { name: 'System Uptime', value: systemStats ? formatUptime(systemStats.systemUptime) : '...', icon: ServerStackIcon, color: 'text-action', bg: 'bg-wash' },
  { name: 'Active Errors (Sentry)', value: systemStats?.activeErrors ?? '...', icon: CodeBracketSquareIcon, color: 'text-alert', bg: 'bg-accent-wash' },
  { name: 'Audit Logs Today', value: systemStats?.auditLogsToday ?? '...', icon: ShieldCheckIcon, color: 'text-action', bg: 'bg-wash' },
  ];

  return (
  <div className="space-y-4">
  <PageHeader
    eyebrow="Platform"
    title="Engineer Dashboard"
    lede={`Welcome back, ${user?.profile?.firstName || 'Engineer'}.`}
  />

  <HealthSummaryCard />

  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
  {stats.map((stat) => {
  const Icon = stat.icon;
  return (
  <div key={stat.name} className="bg-tile rounded-tile p-6 border border-rule shadow-sm flex items-center gap-4">
  <div className={`p-4 rounded-control ${stat.bg} ${stat.color}`}>
  <Icon className="w-8 h-8" />
  </div>
  <div>
  <p className="text-sm font-medium text-muted">{stat.name}</p>
  <p className="font-display text-[19px] tracking-[-0.01em] text-ink mt-1">{stat.value}</p>
  </div>
  </div>
  );
  })}
  </div>

  <div className="bg-tile rounded-tile p-6 border border-rule shadow-sm">
  <h2 className="font-display text-[18px] text-ink mb-3">Quick Links</h2>
  <div className="flex flex-col gap-3">
  <Link href="/system-admin/audit-logs" className="min-h-11 p-4 rounded-control border border-rule hover:bg-canvas transition-colors flex justify-between items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
  <div>
  <h3 className="font-semibold text-ink">View Audit Logs</h3>
  <p className="text-sm text-muted">Monitor system access and critical changes</p>
  </div>
  <span className="text-action">&rarr;</span>
  </Link>
  </div>
  </div>
  </div>
  );
}
