'use client';

import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/api';
import { useTranslation } from 'react-i18next';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { ArrowPathIcon } from '@heroicons/react/24/outline';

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

  return (
  <div className="space-y-6">
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
  <div>
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-ink">System Audit Logs</h1>
  <p className="text-sm text-muted mt-1">
  Monitor all critical actions across the platform ({total} records).
  </p>
  </div>
  <div className="flex items-center gap-2">
  <span className="hidden sm:flex items-center gap-1.5 text-xs text-muted mr-1">
  <span className="w-2 h-2 rounded-full bg-wash animate-pulse" />
  Live
  </span>
  <select
  aria-label="Filter by outcome"
  value={outcomeFilter}
  onChange={(e) => setOutcomeFilter(e.target.value)}
  className="px-3 py-2 rounded-control border border-rule bg-tile text-sm text-ink focus:outline-none focus:ring-2 focus:ring-action"
  >
  <option value="">All outcomes</option>
  <option value="SUCCESS">Success</option>
  <option value="FAILURE">Failure</option>
  </select>
  <select
  aria-label="Rows per page"
  value={limit}
  onChange={(e) => setLimit(parseInt(e.target.value))}
  className="px-3 py-2 rounded-control border border-rule bg-tile text-sm text-ink focus:outline-none focus:ring-2 focus:ring-action"
  >
  <option value={50}>50 rows</option>
  <option value={100}>100 rows</option>
  <option value={200}>200 rows</option>
  </select>
  <button
  onClick={fetchLogs}
  disabled={loading}
  className="px-3 py-2 rounded-control bg-action hover:bg-action/90 text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
  >
  <ArrowPathIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
  </button>
  </div>
  </div>

  {error && (
  <div className="bg-accent-wash border border-accent/30 rounded-control px-4 py-3 text-sm text-alert">
  {error}
  </div>
  )}

  <div className="bg-tile rounded-tile shadow-sm border border-rule overflow-hidden">
  <div className="overflow-x-auto">
  <table className="ev-table w-full text-left border-collapse">
  <thead>
  <tr className="bg-canvas border-b border-rule">
  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Timestamp</th>
  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Action</th>
  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Entity</th>
  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Actor</th>
  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider">Details</th>
  </tr>
  </thead>
  <tbody className="divide-y divide-rule">
  {loading ? (
  <tr>
  <td colSpan={5} className="px-6 py-10">
  <LoadingSpinner />
  </td>
  </tr>
  ) : logs.length === 0 ? (
  <tr>
  <td colSpan={5} className="px-6 py-8 text-center text-muted">
  No audit logs found{outcomeFilter ? ` for outcome "${outcomeFilter}"` : ''}. Logins, POS sales and 500 errors are recorded here.
  </td>
  </tr>
  ) : (
  logs.map((log) => (
  <tr key={log.id} className="hover:bg-canvas transition-colors">
  <td data-label="Timestamp" className="px-6 py-4 text-sm text-muted whitespace-nowrap">
  {new Date(log.createdAt).toLocaleString()}
  </td>
  <td data-label="Action" className="px-6 py-4 text-sm">
  <div className="flex flex-col gap-1">
  <span className={`px-2.5 py-1 rounded-md text-xs font-medium w-fit ${actionColor(log.action)}`}>
  {log.action}
  </span>
  {log.outcome && (
  <span className={`text-[12px] font-semibold ${log.outcome === 'SUCCESS' ? 'text-action' : 'text-alert'}`}>
  {log.outcome}
  </span>
  )}
  </div>
  </td>
  <td data-label="Entity" className="px-6 py-4 text-sm text-ink font-medium">
  {log.targetType} <span className="text-muted text-xs">({(log.targetId ?? '-').slice(0, 12)})</span>
  </td>
  <td data-label="Actor" className="px-6 py-4 text-sm text-muted">
  <div className="flex flex-col">
  <span>{log.actorEmail ?? log.actorId ?? '-'}</span>
  {log.actorRole && <span className="text-xs text-muted">{log.actorRole}</span>}
  </div>
  </td>
  <td data-label="Details" className="px-6 py-4 text-sm text-muted max-w-xs">
  <p className="truncate font-mono text-xs" title={prettyMetadata(log.metadata)}>
  {prettyMetadata(log.metadata)}
  </p>
  {log.correlationId && (
  <p className="text-[12px] text-muted mt-0.5">corr: {log.correlationId.slice(0, 12)}</p>
  )}
  </td>
  </tr>
  ))
  )}
  </tbody>
  </table>
  </div>
  </div>
  </div>
  );
}
