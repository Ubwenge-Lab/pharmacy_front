'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import {
  Button,
  Drawer,
  Panel,
  Tag,
} from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';

interface AuditLog {
  id: string;
  actorEmail: string | null;
  actorRole: string | null;
  action: string;
  targetType: string;
  outcome: 'SUCCESS' | 'FAILURE';
  ip: string | null;
  createdAt: string | null;
  metadata?: unknown;
}

interface AuditTableProps {
  category: 'ALL' | 'AUTH' | 'SYSTEM' | 'PHARMACY';
}

function stamp(value: string | null) {
  if (!value) return { date: '\u2014', time: '' };
  const d = new Date(value);
  return {
    date: d.toLocaleDateString(),
    time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
  };
}

export default function AuditTable({ category }: AuditTableProps) {
  const { t } = useTranslation();
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState('');
  const [selected, setSelected] = useState<AuditLog | null>(null);

  const fetchLogs = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      let url = '/audit/logs?limit=50';
      if (outcome) url += `&outcome=${outcome}`;
      if (category === 'AUTH') url += '&targetType=User';
      if (category === 'SYSTEM') url += '&targetType=System';
      if (category === 'PHARMACY') url += '&targetType=Pharmacy';

      const response = await api.get(url);
      setLogs(response.data.items || []);
    } catch {
      setError(t('superAdmin.audit.table.errorBanner'));
    } finally {
      setLoading(false);
    }
  }, [category, outcome, t]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const outcomes = [
    { id: '', label: 'All outcomes' },
    { id: 'SUCCESS', label: 'Successes' },
    { id: 'FAILURE', label: 'Failures' },
  ];

  const columns: Column<AuditLog>[] = [
    {
      key: 'when',
      header: 'When',
      cell: (log) => {
        const when = stamp(log.createdAt);
        return (
          <div className="whitespace-nowrap">
            <p className="text-[14px] tabular-nums text-ink">{when.date}</p>
            <p className="text-[12px] tabular-nums text-muted">{when.time}</p>
          </div>
        );
      },
    },
    {
      key: 'actor',
      header: 'Actor',
      cell: (log) => (
        <div className="min-w-0">
          <p className="truncate text-[14px] text-ink">{log.actorEmail || t('superAdmin.audit.system', 'System')}</p>
          <p className="text-[12px] text-muted">{log.actorRole || '\u2014'}</p>
        </div>
      ),
    },
    { key: 'action', header: 'Action', cell: (log) => <span className="font-mono text-[12px] text-muted">{log.action}</span> },
    { key: 'target', header: 'Target', hideMdToXl: true, cell: (log) => <span className="whitespace-nowrap text-muted">{log.targetType}</span> },
    {
      key: 'outcome',
      header: 'Outcome',
      cell: (log) => (
        <Tag tone={log.outcome === 'SUCCESS' ? 'positive' : 'alert'}>
          {log.outcome === 'SUCCESS' ? t('superAdmin.audit.outcome.success', 'Success') : t('superAdmin.audit.outcome.failure', 'Failure')}
        </Tag>
      ),
    },
  ];

  return (
    <>
      <Panel className="overflow-hidden">
        {/* no title here: the page heading and the topbar already name this screen.
            This row is a toolbar, and the count is the useful thing in it. */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-3 py-2">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
            {loading ? '—' : `${logs.length} ${logs.length === 1 ? 'entry' : 'entries'}`}
          </p>
          <div className="flex items-center gap-2">
              <div className="flex rounded-control border border-rule p-0.5" role="group" aria-label="Filter by outcome">
                {outcomes.map((o) => (
                  <button
                    key={o.id || 'all'}
                    onClick={() => setOutcome(o.id)}
                    aria-pressed={outcome === o.id}
                    className={
                      outcome === o.id
                        ? 'min-h-11 rounded-[2px] bg-wash px-3 text-[14px] font-semibold text-action'
                        : 'min-h-11 rounded-[2px] px-3 text-[14px] text-muted transition-colors hover:text-ink'
                    }
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <Button variant="secondary" onClick={fetchLogs}>
                Refresh
              </Button>
          </div>
        </div>

        {error && (
          <div className="border-b border-rule bg-accent-wash px-3 py-2">
            <p className="text-[14px] text-alert">{error}</p>
          </div>
        )}

        <DataTable
          columns={columns}
          rows={logs}
          rowKey={(l) => l.id}
          loading={loading}
          onRowClick={setSelected}
          emptyTitle={t('superAdmin.audit.table.empty', 'No entries')}
          emptyBody="Nothing has been recorded for this filter yet."
          footer={
            logs.length > 0 ? (
              <p className="text-[12px] text-muted">Latest {logs.length} entries. The endpoint caps this view at 50.</p>
            ) : undefined
          }
        />
      </Panel>

      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected?.action || 'Entry'}
        subtitle={selected ? `${selected.targetType} · ${selected.outcome}` : undefined}
      >
        {selected && (
          <div className="space-y-4">
            <section>
              <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">Entry</h3>
              <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">Actor</span>
                <span className="text-right text-[14px] text-ink">{selected.actorEmail || 'System'}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">Role</span>
                <span className="text-right text-[14px] text-ink">{selected.actorRole || '\u2014'}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">When</span>
                <span className="text-right text-[14px] tabular-nums text-ink">
                  {selected.createdAt ? new Date(selected.createdAt).toLocaleString() : '\u2014'}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-1.5">
                <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">IP</span>
                <span className="text-right font-mono text-[14px] text-ink">{selected.ip || '\u2014'}</span>
              </div>
            </section>

            <section>
              <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">Metadata</h3>
              {selected.metadata && Object.keys(selected.metadata as object).length > 0 ? (
                <pre className="overflow-x-auto rounded-control border border-rule bg-canvas p-2.5 font-mono text-[12px] leading-relaxed text-ink">
{JSON.stringify(selected.metadata, null, 2)}
                </pre>
              ) : (
                <p className="text-[14px] text-muted">Nothing recorded beyond the entry itself.</p>
              )}
            </section>
          </div>
        )}
      </Drawer>
    </>
  );
}
