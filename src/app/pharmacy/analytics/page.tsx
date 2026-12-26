'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { unwrapItem } from '@/lib/api';
import { abortable } from '@/lib/requestCache';
import { formatCurrency } from '@/lib/currency';
import { fetchPharmacyStats, fetchPharmacyAnalytics } from '@/services/pharmacyDashboard';
import type { PharmacyAnalytics, PharmacyStats } from '@/types';
import PageHeader from '@/components/shell/PageHeader';
import { EmptyState, Kpi, Panel, Skeleton } from '@/components/ui';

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

  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">{t('pOwn.loadingAnalytics', 'Loading analytics')}</span>
        <div className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-8 w-40" /></div>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[96px] rounded-tile" />)}
        </div>
        <Skeleton className="h-[200px] rounded-tile" />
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
      <PageHeader
        eyebrow={t('analytics.windowLabel', 'All time')}
        title={t('analytics.title', 'Analytics')}
        lede={t('analytics.windowHint', 'since your first completed order')}
        facts={
          monthHasSignal
            ? [
                { label: t('analytics.thisMonthLabel', 'This month'), value: formatCurrency(monthRevenue) },
                ...(monthOrders != null ? [{ label: t('analytics.ordersWord', 'orders'), value: String(monthOrders) }] : []),
              ]
            : undefined
        }
      />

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
            <Panel className="min-w-0 p-3.5">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('analytics.revenueByBranchBase', 'Revenue by branch')} ·{' '}
                {stats?.revenueScope?.total ?? t('analytics.allTime', 'all time')}
              </h2>

              {branches.length === 0 ? (
                <p className="mt-2 text-[14px] text-muted">
                  {t('analytics.noBranchRevenue', 'No branch has completed an order yet.')}
                </p>
              ) : (
                <ul className="mt-2.5 space-y-3">
                  {branches.map((b) => {
                    const share = totalBranchRevenue ? Math.round((b.revenue / totalBranchRevenue) * 100) : 0;
                    return (
                      <li key={b.name} className="min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate text-[14px] text-ink">{b.name}</span>
                          <span className="shrink-0 text-[14px] font-semibold tabular-nums text-ink">
                            {formatCurrency(b.revenue)}
                            <span className="ml-1.5 text-[12px] font-normal text-muted">{share}%</span>
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-canvas">
                          <div
                            className="h-full rounded-full transition-[width] duration-300"
                            style={{ width: `${Math.max(share, 2)}%`, background: b === branches[0] ? 'var(--color-action)' : '#7C9B8B' }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
