'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { formatCurrency } from '@/lib/currency';
import { Button, Panel, PanelBody, PanelHeader, Tag } from '@/components/ui';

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
        <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
        <p className="font-display mt-1 text-[24px] leading-none tracking-[-0.02em] tabular-nums text-ink">
          {value}
        </p>
        {hint && <p className="mt-1 text-[10.5px] text-muted">{hint}</p>}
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
        <span className="text-[11px] text-muted">{label}</span>
        <span className="text-[11px] tabular-nums text-ink">{pct}%</span>
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-rule"
        role="img"
        aria-label={`${label}: ${done} of ${total}, ${pct}%`}
      >
        <div className="h-full rounded-full bg-action" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-[10px] text-muted">
        {done} {doneLabel} · {total - done} {restLabel}
      </p>
    </div>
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
    return <p className="py-16 text-center text-[11.5px] text-muted">Loading analytics…</p>;
  }

  if (error || !analytics) {
    return (
      <Panel>
        <PanelBody>
          <p className="text-[12px] text-alert">{error || 'No analytics available.'}</p>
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] leading-tight tracking-[-0.02em] text-ink">
            {t('analytics.title', 'Analytics')}
          </h1>
          <p className="mt-0.5 text-[11.5px] text-muted">
            Platform totals across every organisation. All-time, not a period.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={load}>
          Refresh
        </Button>
      </div>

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
          <PanelBody className="space-y-3 pt-2">
            <Proportion
              label="Completed"
              done={completedOrders}
              total={totalOrders}
              doneLabel="completed"
              restLabel="still open"
            />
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
          <PanelHeader title="What this page does not show" />
          <PanelBody className="pt-2">
            <p className="text-[11.5px] leading-relaxed text-muted">
              Growth over time. Every recorded payment currently falls on a single day, so a
              trend would be a chart of one point.
            </p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
              The series behind it is real now — <span className="font-mono text-[10.5px]">/super-admin/revenue</span>{' '}
              returns a date-to-amount map. It used to return one concatenated string, because
              a Decimal was being added onto an accumulator as text; the previous version of
              this page responded by generating a six-month curve from a single total using
              fixed weights. As soon as there is more than a day of data, the trend goes here,
              drawn from the series rather than invented around it.
            </p>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
