'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { unwrapItem } from '@/lib/api';
import { abortable } from '@/lib/requestCache';
import { formatCurrency } from '@/lib/currency';
import { fetchPharmacyStats, fetchPharmacyAnalytics } from '@/services/pharmacyDashboard';
import type { PharmacyAnalytics, PharmacyStats } from '@/types';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { EmptyState, Kpi, Panel, Tabs } from '@/components/ui';

/**
 * Analytics.
 *
 * The page used to mix two windows without saying so: the headline cards were
 * "this month" (from the analytics endpoint) while the charts were all-time
 * (from stats). A pharmacy with 3,500 RWF lifetime read "0 RWF" at the top and
 * "3,500 RWF" in the branch panel below, and both were labelled revenue.
 *
 * It also merged MOCK_ANALYTICS and MOCK_STATS into the API response, so an
 * empty endpoint rendered 78,000 RWF of revenue, four orders and a twelve-month
 * trend that had never happened. Those constants are gone.
 *
 * One window now: everything on this page is ALL TIME - cards, branch shares and
 * trend. This month appears once, as a subordinate line, and only when it has
 * something to say.
 */

type Range = '3M' | '6M' | '1Y';

type StatsWithScope = PharmacyStats & {
  totalBranches?: number;
  totalEmployees?: number;
  monthlyRevenue?: number;
  revenueScope?: { total?: string };
};

export default function PharmacyAnalyticsPage() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<PharmacyAnalytics | null>(null);
  const [stats, setStats] = useState<StatsWithScope | null>(null);
  const [range, setRange] = useState<Range>('6M');

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([
      abortable(fetchPharmacyAnalytics(), ctrl.signal),
      abortable(fetchPharmacyStats(), ctrl.signal),
    ])
      .then(([aRes, sRes]) => {
        setAnalytics(unwrapItem<PharmacyAnalytics>(aRes));
        setStats(unwrapItem<StatsWithScope>(sRes));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  const branches = useMemo(() => {
    const list = (stats?.revenueByBranch ?? []) as { name?: string; revenue?: number }[];
    return list
      .map((b, i) => ({ name: b.name || `Branch ${i + 1}`, revenue: Number(b.revenue ?? 0) }))
      .filter((b) => b.revenue > 0)
      .sort((x, y) => y.revenue - x.revenue);
  }, [stats]);

  const totalBranchRevenue = branches.reduce((sum, b) => sum + b.revenue, 0);

  const trend = useMemo(() => {
    const raw = stats?.revenueOverTime as unknown;
    if (!raw) return [] as { label: string; value: number }[];
    const rows = Array.isArray(raw)
      ? (raw as { month?: string; label?: string; revenue?: number }[])
      : ((raw as Record<string, { month?: string; label?: string; revenue?: number }[]>)[range] ?? []);
    return rows.map((p) => ({ label: p.month ?? p.label ?? '', value: Number(p.revenue ?? 0) }));
  }, [stats, range]);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <LoadingSpinner />
      </div>
    );
  }

  const totalRevenue = Number(stats?.totalRevenue ?? 0);
  const branchCount = stats?.totalBranches ?? branches.length;
  const employeeCount = stats?.totalEmployees ?? 0;
  const perBranch = branchCount > 0 ? totalRevenue / branchCount : 0;

  // The only month-scoped figure the API gives us for orders
  const monthRevenue = Number(stats?.monthlyRevenue ?? 0);
  const monthOrders = analytics?.totalOrders ?? null;
  const monthHasSignal = monthRevenue > 0 || (monthOrders ?? 0) > 0;

  const hasAnyFigure = totalRevenue > 0 || branches.length > 0 || employeeCount > 0;

  return (
    <div className="space-y-3">
      {/* The window is stated once, at the top, and everything below obeys it. */}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[11.5px] text-muted">
          {t('analytics.windowLabel', 'All time')}
          <span className="text-muted/70"> · {t('analytics.windowHint', 'since your first completed order')}</span>
        </p>
        {monthHasSignal && (
          <p className="text-[11.5px] text-muted">
            {t('analytics.thisMonthLabel', 'This month')}:{' '}
            <span className="font-semibold text-ink">{formatCurrency(monthRevenue)}</span>
            {monthOrders != null && (
              <>
                {' · '}
                <span className="font-semibold text-ink">{monthOrders}</span>{' '}
                {t('analytics.ordersWord', 'orders')}
              </>
            )}
          </p>
        )}
      </div>

      {!hasAnyFigure ? (
        <Panel>
          <EmptyState
            title={t('analytics.noDataYet', 'No figures yet')}
            description={t(
              'analytics.noDataHint',
              'Revenue appears once a branch completes its first order.',
            )}
          />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <Kpi
              label={t('analytics.totalRevenue', 'Revenue')}
              value={formatCurrency(totalRevenue)}
              context={t('analytics.allTime', 'all time')}
            />
            <Kpi
              label={t('analytics.branches', 'Branches')}
              value={String(branchCount)}
              context={`${branches.length} ${t('analytics.withRevenue', 'with completed orders')}`}
            />
            <Kpi
              label={t('analytics.staff', 'Staff')}
              value={String(employeeCount)}
              context={t('analytics.acrossBranches', 'across all branches')}
            />
            <Kpi
              label={t('analytics.perBranch', 'Revenue per branch')}
              value={formatCurrency(perBranch)}
              context={t('analytics.allTimeAverage', 'all-time average')}
            />
          </div>

          <div className="grid gap-2.5 lg:grid-cols-2">
            <Panel className="p-3.5">
              <h2 className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('analytics.revenueByBranchBase', 'Revenue by branch')} ·{' '}
                {stats?.revenueScope?.total ?? t('analytics.allTime', 'all time')}
              </h2>

              {branches.length === 0 ? (
                <p className="mt-2 text-[11.5px] text-muted">
                  {t('analytics.noBranchRevenue', 'No branch has completed an order yet.')}
                </p>
              ) : (
                <ul className="mt-2.5 space-y-2">
                  {branches.map((b) => {
                    const share = totalBranchRevenue ? Math.round((b.revenue / totalBranchRevenue) * 100) : 0;
                    return (
                      <li key={b.name}>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="truncate text-[12px] text-ink">{b.name}</span>
                          <span className="shrink-0 text-[12px] font-semibold tabular-nums text-ink">
                            {formatCurrency(b.revenue)}
                            <span className="ml-1.5 text-[10.5px] font-normal text-muted">{share}%</span>
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-canvas">
                          <div className="h-full rounded-full bg-action" style={{ width: `${Math.max(share, 2)}%` }} />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>

            <Panel className="p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                  {t('analytics.revenueTrend', 'Revenue over time')}
                </h2>
                <Tabs
                  items={[
                    { id: '3M', label: '3M' },
                    { id: '6M', label: '6M' },
                    { id: '1Y', label: '1Y' },
                  ]}
                  value={range}
                  onChange={(id) => setRange(id as Range)}
                />
              </div>

              {trend.length === 0 || trend.every((p) => p.value === 0) ? (
                <p className="mt-2 text-[11.5px] text-muted">
                  {totalRevenue > 0
                    ? `${t('analytics.noTrendInRange', 'No completed revenue in the last')} ${
                        range === '1Y' ? 12 : range.replace('M', '')
                      } ${t('analytics.months', 'months')} · ${formatCurrency(totalRevenue)} ${t('analytics.allTimeLower', 'all time')}`
                    : t('analytics.noTrend', 'No completed revenue in this window.')}
                </p>
              ) : (
                <div className="mt-3 flex items-end gap-1.5">
                  {trend.map((p, i) => {
                    const peak = Math.max(...trend.map((x) => x.value), 1);
                    return (
                      <div key={`${p.label}-${i}`} className="flex min-w-0 flex-1 flex-col items-stretch gap-1">
                        <div className="flex h-[74px] items-end">
                          <div
                            className="w-full rounded-t-[3px] bg-action/85"
                            style={{ height: `${Math.max((p.value / peak) * 100, 2)}%` }}
                            title={`${p.label}: ${formatCurrency(p.value)}`}
                          />
                        </div>
                        <span className="truncate text-center text-[8.5px] uppercase tracking-[0.04em] text-muted">
                          {p.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
