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
 * This page carried MOCK_ANALYTICS and MOCK_STATS and merged them into the API
 * response with `{ ...MOCK, ...real }`. When an endpoint returned nothing the
 * screen showed 78,000 RWF of revenue, four orders, and a twelve-month trend
 * that had never happened - the most dangerous kind of wrong, because it is
 * plausible. There is no mock data here: every panel either has a figure the
 * server returned or says that there is none.
 *
 * The bar panel and the donut panel were also the same data (monthlyComparison
 * was assigned from revenueByBranch), so the page drew one dataset twice under
 * two different titles. One panel now, with the share and the amount together.
 */

type Range = '3M' | '6M' | '1Y';

const revenueOf = (b: { revenue?: number }) => Number(b.revenue ?? 0);

export default function PharmacyAnalyticsPage() {
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<PharmacyAnalytics | null>(null);
  const [stats, setStats] = useState<PharmacyStats | null>(null);
  const [range, setRange] = useState<Range>('6M');

  useEffect(() => {
    const ctrl = new AbortController();
    Promise.all([
      abortable(fetchPharmacyAnalytics(), ctrl.signal),
      abortable(fetchPharmacyStats(), ctrl.signal),
    ])
      .then(([aRes, sRes]) => {
        setAnalytics(unwrapItem<PharmacyAnalytics>(aRes));
        setStats(unwrapItem<PharmacyStats>(sRes));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, []);

  const branches = useMemo(() => {
    const list = (stats?.revenueByBranch ?? []) as { name?: string; revenue?: number }[];
    return list
      .map((b, i) => ({
        name: b.name || `Branch ${i + 1}`,
        revenue: revenueOf(b),
      }))
      .filter((b) => b.revenue > 0)
      .sort((x, y) => y.revenue - x.revenue);
  }, [stats]);

  const totalBranchRevenue = branches.reduce((sum, b) => sum + b.revenue, 0);

  // The API states the window on the response; do not invent one. These branch
  // totals are all-time, which is why they can sit beside a 0 RWF this-month card.
  const branchScope =
    (stats as PharmacyStats & { revenueScope?: { total?: string } } | null)?.revenueScope?.total ?? 'all time';

  const trend = useMemo(() => {
    const raw = stats?.revenueOverTime as unknown;
    if (!raw) return [] as { month?: string; label?: string; revenue?: number }[];
    if (Array.isArray(raw)) return raw as { month?: string; revenue?: number }[];
    const dict = raw as Record<string, { month?: string; revenue?: number }[]>;
    return dict[range] ?? [];
  }, [stats, range]);

  const trendPoints = trend.map((p) => {
    const point = p as { month?: string; label?: string; revenue?: number };
    return { label: point.month ?? point.label ?? '', value: Number(point.revenue ?? 0) };
  });

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <LoadingSpinner />
      </div>
    );
  }

  const a = analytics;
  const hasAnyFigure = Boolean(a && (a.totalRevenue != null || a.totalOrders != null));

  const change = (v?: number | null) =>
    v == null ? null : `${v > 0 ? '+' : ''}${v}% ${t('analytics.vsLastMonth', 'vs last month')}`;

  return (
    <div className="space-y-3">
      {!hasAnyFigure ? (
        <Panel>
          <EmptyState
            title={t('analytics.noDataYet', 'No figures for this period yet')}
            description={t(
              'analytics.noDataHint',
              'Revenue and order counts appear once your branches start recording orders.',
            )}
          />
        </Panel>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <Kpi
              label={t('analytics.totalRevenue', 'Revenue')}
              value={formatCurrency(Number(a?.totalRevenue ?? 0))}
              context={change(a?.revenueChange) ?? t('analytics.thisMonth', 'this month')}
            />
            <Kpi
              label={t('analytics.totalOrders', 'Orders')}
              value={String(a?.totalOrders ?? 0)}
              context={change(a?.ordersChange) ?? t('analytics.thisMonth', 'this month')}
            />
            <Kpi
              label={t('analytics.avgOrderValue2', 'Average order')}
              value={formatCurrency(Number(a?.avgOrderValue ?? 0))}
              context={change(a?.avgValueChange) ?? 'per order'}
            />
            <Kpi
              label={t('analytics.itemsSold', 'Items sold')}
              value={String(a?.itemsSold ?? 0)}
              context={t('analytics.units', 'units')}
            />
          </div>

          <div className="grid gap-2.5 lg:grid-cols-2">
            {/* Revenue by branch — one dataset, share and amount together */}
            <Panel className="p-3.5">
              <h2 className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('analytics.revenueByBranchBase', 'Revenue by branch')} · {branchScope}
              </h2>

              {branches.length === 0 ? (
                <p className="mt-2 text-[11.5px] text-muted">
                  {t('analytics.noBranchRevenue', 'No branch has recorded revenue yet.')}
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

            {/* Revenue over time */}
            <Panel className="p-3.5">
              <div className="flex items-center justify-between gap-2">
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

              {trendPoints.length === 0 || trendPoints.every((p) => p.value === 0) ? (
                <p className="mt-2 text-[11.5px] text-muted">
                  {t('analytics.noTrend', 'No revenue recorded in this window.')}
                </p>
              ) : (
                <div className="mt-3 flex items-end gap-1.5">
                  {trendPoints.map((p, i) => {
                    const peak = Math.max(...trendPoints.map((x) => x.value), 1);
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

          {/* Month summary — three rows of 0% is noise, so only show real movement */}
          {[a?.revenueChange, a?.ordersChange, a?.avgValueChange].some((v) => v != null && v !== 0) && (
            <Panel className="p-3.5">
              <h2 className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('analytics.monthlyPerformance', 'This month against last')}
              </h2>
              <div className="mt-2 space-y-2">
                {[
                  { label: t('analytics.revenueGrowth', 'Revenue'), v: a?.revenueChange },
                  { label: t('analytics.orderGrowth', 'Orders'), v: a?.ordersChange },
                  { label: t('analytics.avgOrderValue2', 'Average order'), v: a?.avgValueChange },
                ]
                  .filter((r) => r.v != null)
                  .map((r) => (
                    <div key={r.label} className="flex items-center justify-between gap-3 text-[12px]">
                      <span className="text-muted">{r.label}</span>
                      <span
                        className={
                          (r.v as number) > 0 ? 'text-action' : (r.v as number) < 0 ? 'text-accent' : 'text-muted'
                        }
                      >
                        {change(r.v)}
                      </span>
                    </div>
                  ))}
              </div>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
