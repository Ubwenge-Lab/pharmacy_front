'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { formatCurrency } from '@/lib/currency';
import { Button, Panel, PanelBody, PanelHeader, Skeleton, SkeletonCards, Tag } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';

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
 * revenue summary whose per-date series is currently malformed - it comes back as one
 * concatenated string of numbers rather than a date -> amount map - so there is no
 * honest time series to draw yet. Everything below is a real field.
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
  const open = Math.max(0, total - done);
  const pct = total > 0 ? (done / total) * 100 : 0;
  return (
    <figure>
      <figcaption className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
        Orders by state
      </figcaption>
      <div
        role="img"
        aria-label={`Orders by state: ${done} completed, ${open} still open, of ${total}`}
        className="flex h-3 w-full overflow-hidden rounded-full bg-rule"
      >
        <div className="h-full bg-action transition-[width] duration-300 ease-out" style={{ width: `${pct}%` }} />
        <div className="h-full bg-brass transition-[width] duration-300 ease-out" style={{ width: `${total > 0 ? 100 - pct : 0}%` }} />
      </div>
      <table className="mt-2 w-full text-[14px]">
        <caption className="sr-only">Orders by state</caption>
        <thead className="sr-only">
          <tr><th scope="col">State</th><th scope="col">Orders</th><th scope="col">Share</th></tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row" className="py-0.5 text-left font-normal text-ink">
              <span aria-hidden className="mr-2 inline-block h-2 w-2 rounded-full bg-action" />Completed
            </th>
            <td className="py-0.5 text-right tabular-nums text-ink">{done}</td>
            <td className="w-16 py-0.5 text-right tabular-nums text-muted">{total > 0 ? Math.round(pct) : 0}%</td>
          </tr>
          <tr>
            <th scope="row" className="py-0.5 text-left font-normal text-ink">
              <span aria-hidden className="mr-2 inline-block h-2 w-2 rounded-full bg-brass" />Still open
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
      <div className="space-y-4" role="status" aria-label="Loading analytics">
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
              Try again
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
        eyebrow="Platform"
        title={t('analytics.title', 'Analytics')}
        lede="Platform totals across every organisation. All-time, not a period."
        actions={
          <Button size="sm" variant="secondary" onClick={load}>
            Refresh
          </Button>
        }
      />

      {/* Real aggregates only */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          label="Value processed"
          value={formatCurrency(totalRevenue)}
          hint={`${totalOrders} orders all time`}
        />
        <Stat
          label="Platform revenue"
          value={formatCurrency(platformRevenue)}
          hint={`${formatCurrency(num(analytics.platformFeePerPharmacy))} per pharmacy`}
        />
        <Stat label="Orders" value={String(totalOrders)} hint={`${completedOrders} completed`} />
        <Stat label="Completion" value={`${completion}%`} hint="completed ÷ total orders" />
        <Stat
          label="Organisations"
          value={String(organisations)}
          hint={`${approved} approved · ${pending} awaiting`}
        />
        <Stat label="Patients" value={String(analytics.totalPatients ?? 0)} hint="registered identities" />
        <Stat
          label="Branches awaiting"
          value={String(analytics.pendingBranches ?? 0)}
          hint="pending verification"
        />
        <Stat
          label="Average order"
          value={formatCurrency(totalOrders > 0 ? Math.round(totalRevenue / totalOrders) : 0)}
          hint="value ÷ orders"
        />
      </div>

      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Orders" action={<Tag>{totalOrders}</Tag>} />
          <PanelBody className="space-y-4 pt-2">
            <OrderSplit done={completedOrders} total={totalOrders} />
            <Proportion
              label="Organisations approved"
              done={approved}
              total={organisations}
              doneLabel="approved"
              restLabel="awaiting approval"
            />
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Over time" />
          <PanelBody className="pt-2">
            <p className="text-[14px] leading-relaxed text-muted">
              A trend line needs more than one day of recorded activity. Until then this page shows
              all-time totals only, so nothing here is estimated or drawn from a guess.
            </p>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">
              When enough days exist, the growth chart will appear in this panel.
            </p>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
