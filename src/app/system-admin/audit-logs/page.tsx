'use client';

import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/api';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';

interface AuditEntry {
  id: string;
  actorId?: string | null;
  actorRole?: string | null;
  actorEmail?: string | null;
  targetId?: string | null;
  targetType?: string | null;
  action?: string | null;
  outcome?: string | null;
  ip?: string | null;
  correlationId?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export default function AuditLogsPage() {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [outcomeFilter, setOutcomeFilter] = useState('');
  const [limit, setLimit] = useState(50);

  const fetchLogs = useCallback(async () => {
  setLoading(true);
  setError(null);
  try {
  const res = await api.get('/audit/logs', {
  params: { limit, offset: 0, ...(outcomeFilter ? { outcome: outcomeFilter } : {}) },
  });
  setLogs(res.data.items || []);
  setTotal(res.data.total || 0);
  } catch (e: any) {
  setError(e?.response?.data?.message || 'Failed to load audit logs. Check that you are SYSTEM_ADMIN.');
  console.error('Failed to fetch audit logs', e);
  } finally {
  setLoading(false);
  }
  }, [outcomeFilter, limit]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  // Active/live mode: re-poll every 15s while the tab is visible, so new
  // errors (500s, failed logins) surface without a manual refresh.
  useEffect(() => {
  const id = setInterval(() => {
  if (document.visibilityState === 'visible') fetchLogs();
  }, 15000);
  return () => clearInterval(id);
  }, [fetchLogs]);

  const actionColor = (action?: string | null) => {
  if (!action) return 'bg-canvas text-muted';
  if (action.includes('FAILURE') || action === 'HTTP_500') return 'bg-accent-wash text-alert';
  if (action.includes('SUCCESS') || action === 'POS_SALE') return 'bg-wash text-action';
  if (action.includes('LOGIN')) return 'bg-wash text-action';
  return 'bg-wash text-action';
  };

  const prettyMetadata = (m?: Record<string, unknown> | null) => {
  if (!m) return '-';
  try {
  return JSON.stringify(m);
  } catch {
  return String(m);
  }
  };

  const SELECT =
    'min-h-11 rounded-control border border-rule-strong bg-tile px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action';

  const columns: Column<AuditEntry>[] = [
    {
      key: 'ts',
      header: 'Timestamp',
      cell: (log) => <span className="whitespace-nowrap tabular-nums text-muted">{new Date(log.createdAt).toLocaleString()}</span>,
    },
    {
      key: 'action',
      header: 'Action',
      cell: (log) => (
        <div className="flex flex-col gap-1">
          <span className={`w-fit rounded-md px-2.5 py-1 text-[12px] font-medium ${actionColor(log.action)}`}>{log.action}</span>
          {log.outcome && (
            <span className={`text-[12px] font-semibold ${log.outcome === 'SUCCESS' ? 'text-action' : 'text-alert'}`}>{log.outcome}</span>
          )}
        </div>
      ),
    },
    {
      key: 'entity',
      header: 'Entity',
      cell: (log) => (
        <span className="font-medium text-ink">
          {log.targetType} <span className="text-[12px] font-normal text-muted">({(log.targetId ?? '-').slice(0, 12)})</span>
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      cell: (log) => (
        <div className="flex flex-col">
          <span className="break-all text-muted">{log.actorEmail ?? log.actorId ?? '-'}</span>
          {log.actorRole && <span className="text-[12px] text-muted">{log.actorRole}</span>}
        </div>
      ),
    },
    {
      key: 'details',
      header: 'Details',
      hideMdToXl: true,
      cell: (log) => (
        <div className="max-w-xs">
          <p className="truncate font-mono text-[12px] text-muted" title={prettyMetadata(log.metadata)}>
            {prettyMetadata(log.metadata)}
          </p>
          {log.correlationId && <p className="mt-0.5 text-[12px] text-muted">corr: {log.correlationId.slice(0, 12)}</p>}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Platform"
        title="System audit logs"
        lede={`Monitor all critical actions across the platform (${total} records).`}
        actions={
          <>
            <span className="flex items-center gap-1.5 text-[12px] text-muted" title="Refreshes every 15 seconds while this tab is visible">
              <span aria-hidden className="h-2 w-2 animate-pulse rounded-full bg-action" />
              Live
            </span>
            <select aria-label="Filter by outcome" value={outcomeFilter} onChange={(e) => setOutcomeFilter(e.target.value)} className={SELECT}>
              <option value="">All outcomes</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILURE">Failure</option>
            </select>
            <select aria-label="Rows per page" value={limit} onChange={(e) => setLimit(parseInt(e.target.value))} className={SELECT}>
              <option value={50}>50 rows</option>
              <option value={100}>100 rows</option>
              <option value={200}>200 rows</option>
            </select>
            <Button onClick={fetchLogs} loading={loading && logs.length > 0}>
              Refresh
            </Button>
          </>
        }
      />

      {error && (
        <div role="alert" className="rounded-control border border-accent/30 bg-accent-wash px-4 py-3 text-sm text-alert">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <DataTable
          columns={columns}
          rows={logs}
          rowKey={(l) => l.id}
          loading={loading && logs.length === 0}
          emptyTitle="No audit logs found"
          emptyBody={`${outcomeFilter ? `Nothing with outcome "${outcomeFilter}". ` : ''}Logins, POS sales and 500 errors are recorded here.`}
        />
      </div>
    </div>
  );
}
