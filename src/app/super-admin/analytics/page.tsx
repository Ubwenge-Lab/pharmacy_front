'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { formatCurrency } from '@/lib/currency';
import { Button, Panel, PanelBody, PanelHeader, Skeleton, SkeletonCards, Tag } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import RevenueTrend from '@/components/super-admin/RevenueTrend';

/**
 * Analytics used to draw four charts. Three of them were invented:
 *
 *   buildMonthlyRevenue(total)   turned one number into a six-month curve using the
 *                                weights 0.55, 0.68, 0.80, 0.95, 1.25, 1.55
 *   buildWeeklyAvg(...)          did the same for a week-over-week average
 *   donutData                    derived three percentages and fell back to
 *                                30 / 50 / 20 when the maths produced nothing
 *
 * None of that was labelled as illustrative on screen, so a reader had no way to know
 * the trend lines were decoration. They are gone.
 *
 * What the API actually returns is a set of aggregates (/super-admin/analytics) and a
 * per-day revenue map (/super-admin/revenue, drawn by RevenueTrend). Amounts the server
 * sends in an unreadable form are left out rather than guessed. Everything below is a real field.
 */

interface Analytics {
  totalPatients?: number;
  totalPharmacies?: number;
  approvedPharmacies?: number;
  pendingPharmacies?: number;
  pendingBranches?: number;
  totalOrders?: number;
  completedOrders?: number;
  totalRevenue?: number | string;
  platformRevenue?: number | string;
  platformFeePerPharmacy?: number | string;
}

const num = (value: number | string | undefined) => Number(value ?? 0) || 0;

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Panel>
      <PanelBody className="py-3">
        <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
        <p className="font-display mt-1 text-[24px] leading-none tracking-[-0.02em] tabular-nums text-ink">
          {value}
        </p>
        {hint && <p className="mt-1 text-[12px] text-muted">{hint}</p>}
      </PanelBody>
    </Panel>
  );
}

function Proportion({
  label,
  done,
  total,
  doneLabel,
  restLabel,
}: {
  label: string;
  done: number;
  total: number;
  doneLabel: string;
  restLabel: string;
}) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between">
        <span className="text-[12px] text-muted">{label}</span>
        <span className="text-[12px] tabular-nums text-ink">{pct}%</span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-rule"
        role="img"
        aria-label={`${label}: ${done} of ${total}, ${pct}%`}
      >
        <div className="h-full rounded-full bg-action" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-[12px] text-muted">
        {done} {doneLabel} · {total - done} {restLabel}
      </p>
    </div>
  );
}


/**
 * One stacked bar, two segments (green = completed, brass = still open), with the same
 * numbers in a small table beneath so the chart is never the only way to read them.
 */
function OrderSplit({ done, total }: { done: number; total: number }) {
  const { t } = useTranslation();
  const open = Math.max(0, total - done);
  const pct = total > 0 ? (done / total) * 100 : 0;
  return (
    <figure>
      <figcaption className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
        {t('saAnalytics.ordersByState', 'Orders by state')}
      </figcaption>
      <div
        role="img"
        aria-label={t('saAnalytics.ordersByStateLabel', 'Orders by state: {{done}} completed, {{open}} still open, of {{total}}', { done, open, total })}
        className="flex h-3 w-full overflow-hidden rounded-full bg-rule"
      >
        <div className="h-full bg-action transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
        <div className="h-full bg-brass transition-[width] duration-300 ease-out" style={{ width: `${total > 0 ? 100 - pct : 0}%` }} />
      </div>
      <table className="mt-2 w-full text-[14px]">
        <caption className="sr-only">{t('saAnalytics.ordersByState', 'Orders by state')}</caption>
        <thead className="sr-only">
          <tr><th scope="col">{t('saAnalytics.state', 'State')}</th><th scope="col">{t('saAnalytics.orders', 'Orders')}</th><th scope="col">{t('saAnalytics.share', 'Share')}</th></tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="py-0.5 text-left font-normal text-ink">
              <span aria-hidden className="mr-2 inline-block h-2 w-2 rounded-full bg-action" />{t('saAnalytics.completed', 'Completed')}
            </th>
            <td className="py-0.5 text-right tabular-nums text-ink">{done}</td>
            <td className="w-16 py-0.5 text-right tabular-nums text-muted">{total > 0 ? Math.round(pct) : 0}%</td>
          </tr>
          <tr>
            <th scope="row" className="py-0.5 text-left font-normal text-ink">
              <span aria-hidden className="mr-2 inline-block h-2 w-2 rounded-full bg-brass" />{t('saAnalytics.stillOpen', 'Still open')}
            </th>
            <td className="py-0.5 text-right tabular-nums text-ink">{open}</td>
            <td className="w-16 py-0.5 text-right tabular-nums text-muted">{total > 0 ? 100 - Math.round(pct) : 0}%</td>
          </tr>
        </tbody>
      </table>
    </figure>
  );
}

export default function SuperAdminAnalyticsPage() {
  const { t } = useTranslation();
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/super-admin/analytics');
      setAnalytics(res.data);
    } catch {
      setError(t('errors.failedToLoadAnalytics', 'Could not load analytics.'));
      toast.error(t('errors.failedToLoadAnalytics', 'Could not load analytics'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-4" role="status" aria-label={t('saAnalytics.loadingAnalytics', 'Loading analytics')}>
        <Skeleton className="h-16 w-1/2" />
        <SkeletonCards count={4} className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4" />
        <Skeleton className="h-56 w-full" />
      </div>
    );
  }

  if (error || !analytics) {
    return (
      <Panel>
        <PanelBody>
          <p className="text-[14px] text-alert">{error || 'No analytics available.'}</p>
          <div className="mt-2">
            <Button size="sm" variant="secondary" onClick={load}>
              {t('saAnalytics.tryAgain', 'Try again')}
            </Button>
          </div>
        </PanelBody>
      </Panel>
    );
  }

  const totalRevenue = num(analytics.totalRevenue);
  const platformRevenue = num(analytics.platformRevenue);
  const totalOrders = analytics.totalOrders ?? 0;
  const completedOrders = analytics.completedOrders ?? 0;
  const organisations = analytics.totalPharmacies ?? 0;
  const approved = analytics.approvedPharmacies ?? 0;
  const pending = (analytics.pendingPharmacies ?? 0) + (analytics.pendingBranches ?? 0);
  const completion =
    totalOrders > 0 ? ((completedOrders / totalOrders) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('saAnalytics.platform', 'Platform')}
        title={t('analytics.title', 'Analytics')}
        lede={t('saAnalytics.platformTotalsAcrossEveryOrganisation', 'Platform totals across every organisation. The cards are all-time; the trend chart follows the period you pick.')}
        actions={
          <Button size="sm" variant="secondary" onClick={load}>
            {t('saAnalytics.refresh', 'Refresh')}
          </Button>
        }
      />

      {/* Real aggregates only */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label={t('saAnalytics.valueProcessed', 'Value processed')}
          value={formatCurrency(totalRevenue)}
          hint={t('saAnalytics.ordersAllTime', '{{count}} orders all time', { count: totalOrders })}
        />
        <Stat
          label={t('saAnalytics.platformRevenue', 'Platform revenue')}
          value={formatCurrency(platformRevenue)}
          hint={t('saAnalytics.perPharmacy', '{{amount}} per pharmacy', { amount: formatCurrency(num(analytics.platformFeePerPharmacy)) })}
        />
        <Stat label={t('saAnalytics.orders', 'Orders')} value={String(totalOrders)} hint={t('saAnalytics.countCompleted', '{{count}} completed', { count: completedOrders })} />
        <Stat label={t('saAnalytics.completion', 'Completion')} value={`${completion}%`} hint={t('saAnalytics.completedTotalOrders', 'completed ÷ total orders')} />
        <Stat
          label={t('saAnalytics.organisations', 'Organisations')}
          value={String(organisations)}
          hint={t('saAnalytics.approvedAwaiting', '{{approved}} approved · {{pending}} awaiting', { approved, pending })}
        />
        <Stat label={t('saAnalytics.patients', 'Patients')} value={String(analytics.totalPatients ?? 0)} hint={t('saAnalytics.registeredIdentities', 'registered identities')} />
        <Stat
          label={t('saAnalytics.branchesAwaiting', 'Branches awaiting')}
          value={String(analytics.pendingBranches ?? 0)}
          hint={t('saAnalytics.pendingVerification', 'pending verification')}
        />
        <Stat
          label={t('saAnalytics.averageOrder', 'Average order')}
          value={formatCurrency(totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0)}
          hint={t('saAnalytics.valueOrders', 'value ÷ orders')}
        />
      </div>

      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title={t('saAnalytics.orders', 'Orders')} action={<Tag>{totalOrders}</Tag>} />
          <PanelBody className="space-y-4 pt-2">
            <OrderSplit done={completedOrders} total={totalOrders} />
            <Proportion
              label={t('saAnalytics.organisationsApproved', 'Organisations approved')}
              done={approved}
              total={organisations}
              doneLabel="approved"
              restLabel="awaiting approval"
            />
          </PanelBody>
        </Panel>

        <RevenueTrend />
      </div>
    </div>
  );
}
