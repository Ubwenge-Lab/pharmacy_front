'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import {
  Button,
  Drawer,
  EmptyState,
  Panel,
  Table,
  Tag,
  Td,
  Th,
  Tr,
} from '@/components/ui';
import { ShieldCheckIcon } from '@heroicons/react/24/outline';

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

  return (
    <>
      <Panel className="overflow-hidden">
        {/* no title here: the page heading and the topbar already name this screen.
            This row is a toolbar, and the count is the useful thing in it. */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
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
                        ? 'rounded-[2px] bg-wash px-2 py-1 text-[10.5px] font-semibold text-action'
                        : 'rounded-[2px] px-2 py-1 text-[10.5px] text-muted transition-colors hover:text-ink'
                    }
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <Button size="sm" variant="secondary" onClick={fetchLogs}>
                Refresh
              </Button>
          </div>
        </div>

        {error && (
          <div className="border-b border-rule bg-accent-wash px-3 py-2">
            <p className="text-[11.5px] text-accent">{error}</p>
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-[11.5px] text-muted">
            {t('superAdmin.audit.table.loading') || 'Loading entries…'}
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={<ShieldCheckIcon className="h-7 w-7" aria-hidden />}
            title={t('superAdmin.audit.table.empty') || 'No entries'}
            description="Nothing has been recorded for this filter yet."
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>When</Th>
                  <Th>Actor</Th>
                  <Th>Action</Th>
                  <Th>Target</Th>
                  <Th>Outcome</Th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => {
                  const when = stamp(log.createdAt);
                  return (
                    <Tr key={log.id} onClick={() => setSelected(log)} className="cursor-pointer">
                      <Td className="whitespace-nowrap">
                        <p className="text-[12px] tabular-nums text-ink">{when.date}</p>
                        <p className="text-[10px] tabular-nums text-muted">{when.time}</p>
                      </Td>
                      <Td>
                        <p className="truncate text-[12px] text-ink">
                          {log.actorEmail || t('superAdmin.audit.system') || 'System'}
                        </p>
                        <p className="text-[10px] text-muted">{log.actorRole || '\u2014'}</p>
                      </Td>
                      <Td>
                        <span className="font-mono text-[10.5px] text-muted">{log.action}</span>
                      </Td>
                      <Td className="whitespace-nowrap text-[11.5px] text-muted">{log.targetType}</Td>
                      <Td>
                        <Tag tone={log.outcome === 'SUCCESS' ? 'positive' : 'alert'}>
                          {log.outcome === 'SUCCESS'
                            ? t('superAdmin.audit.outcome.success') || 'Success'
                            : t('superAdmin.audit.outcome.failure') || 'Failure'}
                        </Tag>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <p className="border-t border-rule px-3 py-2 text-[10.5px] text-muted">
              Latest {logs.length} entries. The endpoint caps this view at 50.
            </p>
          </>
        )}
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
              <h3 className="mb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Entry</h3>
              <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5">
                <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">Actor</span>
                <span className="text-right text-[12px] text-ink">{selected.actorEmail || 'System'}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5">
                <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">Role</span>
                <span className="text-right text-[12px] text-ink">{selected.actorRole || '\u2014'}</span>
              </div>
              <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5">
                <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">When</span>
                <span className="text-right text-[12px] tabular-nums text-ink">
                  {selected.createdAt ? new Date(selected.createdAt).toLocaleString() : '\u2014'}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-3 py-1.5">
                <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">IP</span>
                <span className="text-right font-mono text-[11.5px] text-ink">{selected.ip || '\u2014'}</span>
              </div>
            </section>

            <section>
              <h3 className="mb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Metadata</h3>
              {selected.metadata && Object.keys(selected.metadata as object).length > 0 ? (
                <pre className="overflow-x-auto rounded-control border border-rule bg-canvas p-2.5 font-mono text-[10.5px] leading-relaxed text-ink">
{JSON.stringify(selected.metadata, null, 2)}
                </pre>
              ) : (
                <p className="text-[11.5px] text-muted">Nothing recorded beyond the entry itself.</p>
              )}
            </section>
          </div>
        )}
      </Drawer>
    </>
  );
}
