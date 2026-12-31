'use client';

import { useCallback, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { fetchAllPages, countLabel, AGGREGATE_MAX_PAGES } from '@/lib/paging';
import PagingNote from '@/components/shared/PagingNote';
import { useFetch } from '@/hooks/useFetch';
import PageHeader from '@/components/shell/PageHeader';
import { EmptyState, Panel, PanelHeader, Skeleton } from '@/components/ui';
import { formatCurrency } from '@/lib/currency';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface BranchOrder {
  status: string;
  total?: number;
}

// i18n-fallback: English defaults, translated through t() where rendered.
const STATUS_ROWS: Array<{ key: string; label: string; match: string[] }> = [
  { key: 'pending', label: 'Pending', match: ['PENDING', 'ACCEPTED'] },
  { key: 'progress', label: 'In progress', match: ['PREPARING', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY'] },
  { key: 'completed', label: 'Completed', match: ['COMPLETED', 'DELIVERED'] },
  { key: 'cancelled', label: 'Cancelled', match: ['CANCELLED', 'REJECTED'] },
];

// Chart series use the locked palette only: action, amber, accent, rule-strong.
const BAR_COLORS: Record<string, string> = {
  pending: '#8A6A1F',
  progress: '#1F5D4C',
  completed: '#17463A',
  cancelled: '#B4552D',
};

export default function BranchAnalyticsPage() {
  const { t } = useTranslation();

  const fetchOrders = useCallback(async (signal: AbortSignal) => {
    // newest first, 200 per page; follow X-Next-Cursor (up to 2000 orders) so the figures do not stop at the first page
    return fetchAllPages<BranchOrder>(api, '/orders/pharmacy-orders', { maxPages: AGGREGATE_MAX_PAGES, signal });
  }, []);

  const { data: all, loading, error } = useFetch(fetchOrders, []);
  const data = all?.items ?? null;
  const more = all?.hasMore ?? false;
  useEffect(() => {
    if (error) toast.error(t('errors.failedToLoadAnalytics'));
  }, [error, t]);

  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">{t('bPg.loadingAnalytics', 'Loading analytics')}</span>
        <div className="space-y-2"><Skeleton className="h-3 w-28" /><Skeleton className="h-8 w-56" /></div>
        <Skeleton className="h-[330px] rounded-tile" />
      </div>
    );
  }

  const orders = data ?? [];
  const completed = orders.filter((o) => o.status === 'COMPLETED' || o.status === 'DELIVERED');
  const revenue = completed.reduce((sum, o) => sum + (o.total ?? 0), 0);
  const average = completed.length > 0 ? revenue / completed.length : 0;
  const completionRate = orders.length > 0 ? Math.round((completed.length / orders.length) * 100) : null;

  const rows = STATUS_ROWS.map((row) => ({
    key: row.key,
    name: t(({ pending: 'status.pending', progress: 'status.inProgress', completed: 'status.completed', cancelled: 'status.cancelled' } as Record<string, string>)[row.key], row.label),
    count: orders.filter((o) => row.match.includes(o.status)).length,
  }));

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={t('bPg.branchAnalytics', 'Branch - analytics')}
        title={t('analytics.branchAnalytics', 'Branch analytics')}
        lede={t('bPg.countedFromThisBranchS', 'Counted from this branch\'s orders. Revenue includes completed orders only.')}
        facts={[
          { label: t('analytics.totalOrders', 'Orders'), value: String(all?.total ?? orders.length) },
          { label: t('analytics.completedOrders', 'Completed'), value: completionRate === null ? t('bPg.noneYet', 'None yet') : `${countLabel(completed.length, more)} (${completionRate}%)` },
          { label: t('analytics.totalRevenue', 'Revenue'), value: more ? `${formatCurrency(revenue)}+` : formatCurrency(revenue) },
          { label: t('analytics.avgOrderValue2', 'Average order'), value: completed.length > 0 ? formatCurrency(Math.round(average)) : t('bPg.notRecorded', 'Not recorded') },
        ]}
      />
      <PagingNote kind="orders" loaded={orders.length} total={all?.total ?? orders.length} hasMore={more} />

      <Panel>
        <PanelHeader title={t('bPg.ordersByStatus', 'Orders by status')} />
        {orders.length === 0 ? (
          <EmptyState title={t('bPg.noOrdersYet', 'No orders yet')} description={t('bPg.theChartFillsInAfter', 'The chart fills in after this branch receives its first order.')} />
        ) : (
          <div className="p-4">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={rows} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6E1D6" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#5B6670' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#5B6670' }} axisLine={false} tickLine={false} allowDecimals={false} width={28} />
                <Tooltip cursor={{ fill: '#EAF2EE' }} contentStyle={{ borderRadius: 8, border: '1px solid #E6E1D6', boxShadow: 'none', fontSize: 12 }} />
                <Bar dataKey="count" name="Orders" radius={[4, 4, 0, 0]}>
                  {rows.map((row) => (
                    <Cell key={row.key} fill={BAR_COLORS[row.key]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-rule pt-3 text-[14px] sm:grid-cols-4" aria-label={t('bPg.ordersByStatusAsText', 'Orders by status, as text')}>
              {rows.map((row) => (
                <li key={row.key} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-muted">
                    <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: BAR_COLORS[row.key] }} />
                    {row.name}
                  </span>
                  <span className="font-semibold tabular-nums text-ink">{row.count}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[12px] tabular-nums text-muted">{t('bPg.endOfStatusesCountlabelOrders', { defaultValue: 'End of statuses - {{countLabel}} orders counted', countLabel: countLabel(orders.length, more) })}</p>
          </div>
        )}
      </Panel>
    </div>
  );
}
