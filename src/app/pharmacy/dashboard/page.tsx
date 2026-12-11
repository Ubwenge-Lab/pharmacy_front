'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { formatCurrency } from '@/lib/currency';
import { Button, Kpi, Panel, PanelBody, PanelHeader, Tag, type SeriesPoint } from '@/components/ui';

/**
 * The pharmacy owner's first screen.
 *
 * Three corrections to how this dashboard used to behave:
 *
 *  1. It told the owner "your pharmacy is performing well" from a hardcoded string,
 *     above cards reading RWF 0. The banner is gone; the greeting states the period
 *     and, when something needs doing, says that instead of praise.
 *  2. Figures were abbreviated to "RWF 4K", which hides whether the number is four
 *     thousand or four million. Every amount is written out.
 *  3. Revenue was drawn as charts from a series that was empty. A flat line above
 *     "RWF 0" reads as a rendering fault; these now say what is actually true.
 *
 * Everything below is a field from /pharmacies/dashboard/stats or /daily-revenue.
 * Nothing is estimated, extrapolated or filled in.
 */

interface BranchRevenue {
  name?: string;
  branchName?: string;
  revenue?: number;
}

interface DashboardStats {
  totalBranches?: number;
  totalEmployees?: number;
  monthlyRevenue?: number | string;
  totalRevenue?: number | string;
  revenueOverTime?: SeriesPoint[];
  revenueByBranch?: BranchRevenue[];
  inventoryDistribution?: Array<{ name?: string; value?: number; totalUnits?: number }>;
  alerts?: Array<{ message?: string; type?: string; severity?: string }>;
}

interface DailyRevenue {
  days?: string[];
  dailyTotal?: Array<{ date?: string; label?: string; revenue?: number }>;
}

interface PharmacyProfile {
  name?: string;
  status?: string;
  address?: string;
}

const num = (v: number | string | undefined) => {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
};

export default function PharmacyDashboardPage() {
  const router = useRouter();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [daily, setDaily] = useState<DailyRevenue | null>(null);
  const [profile, setProfile] = useState<PharmacyProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, d, p] = await Promise.allSettled([
      api.get('/pharmacies/dashboard/stats'),
      api.get('/pharmacies/dashboard/daily-revenue'),
      api.get('/pharmacies/profile/me'),
    ]);
    if (s.status === 'fulfilled') setStats(s.value.data);
    if (d.status === 'fulfilled') setDaily(d.value.data);
    if (p.status === 'fulfilled') setProfile(p.value.data);
    if (s.status === 'rejected') toast.error('Could not load the dashboard');
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="space-y-2.5">
        <div className="h-[86px] animate-pulse rounded-tile bg-canvas" />
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[104px] animate-pulse rounded-tile bg-canvas" />
          ))}
        </div>
        <div className="h-[214px] animate-pulse rounded-tile bg-canvas" />
      </div>
    );
  }

  const monthlyRevenue = num(stats?.monthlyRevenue);
  const totalRevenue = num(stats?.totalRevenue);
  const branches = stats?.totalBranches ?? 0;
  const employees = stats?.totalEmployees ?? 0;
  const alerts = stats?.alerts ?? [];

  const branchRows = (stats?.revenueByBranch ?? []).map((b) => ({
    name: b.name ?? b.branchName ?? 'Branch',
    revenue: num(b.revenue),
  }));
  const branchTotal = branchRows.reduce((sum, b) => sum + b.revenue, 0);

  const inventoryRows = (stats?.inventoryDistribution ?? []).map((i) => ({
    name: i.name ?? 'Branch',
    units: num(i.totalUnits ?? i.value),
  }));
  const inventoryTotal = inventoryRows.reduce((sum, i) => sum + i.units, 0);

  const series: SeriesPoint[] = (daily?.dailyTotal ?? []).map((d) => ({
    label: d.label ?? d.date ?? '',
    value: num(d.revenue),
  }));
  const monthVolume = series.reduce((sum, p) => sum + p.value, 0);
  const busiest = series.reduce<SeriesPoint | null>((best, p) => (!best || p.value > best.value ? p : best), null);

  const outstanding = alerts.length;
  const headline =
    outstanding > 0
      ? `${outstanding} thing${outstanding === 1 ? '' : 's'} need${outstanding === 1 ? 's' : ''} your attention.`
      : monthlyRevenue > 0
        ? `${formatCurrency(monthlyRevenue)} taken this month.`
        : 'No revenue recorded this month.';

  return (
    <div className="space-y-2.5">
      <Panel>
        <PanelBody className="flex flex-wrap items-start justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="text-[9px] font-semibold uppercase tracking-[0.15em] text-muted">
              {profile?.name ?? 'Your pharmacy'}
              {profile?.status ? ` · ${profile.status.toLowerCase()}` : ''}
            </p>
            <h1 className="font-display mt-1 text-[24px] leading-tight tracking-[-0.02em] text-ink">{headline}</h1>
            <p className="mt-1 text-[11.5px] text-muted">
              {branches} branch{branches === 1 ? '' : 'es'} · {employees} employee{employees === 1 ? '' : 's'} · last
              30 days {formatCurrency(monthVolume)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="secondary" onClick={() => router.push('/pharmacy/orders')}>
              View orders
            </Button>
            <Button size="sm" variant="secondary" onClick={() => router.push('/pharmacy/inventory')}>
              Manage stock
            </Button>
          </div>
        </PanelBody>
      </Panel>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Kpi
          label="This month"
          value={formatCurrency(monthlyRevenue)}
          context={monthlyRevenue > 0 ? 'recorded so far' : 'nothing recorded yet'}
          tone={monthlyRevenue > 0 ? 'lead' : 'default'}
        />
        <Kpi
          label="All time"
          value={formatCurrency(totalRevenue)}
          context={totalRevenue > 0 ? 'since opening' : 'no sales on record'}
        />
        <Kpi
          label="Branches"
          value={String(branches)}
          context={`${employees} employee${employees === 1 ? '' : 's'}`}
        />
        <Kpi
          label="Needs attention"
          value={String(outstanding)}
          context={outstanding > 0 ? 'see the list below' : 'nothing flagged'}
          tone={outstanding > 0 ? 'alert' : 'default'}
        />
      </div>

      <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12">
        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Revenue, last 30 days"
            action={
              <span className="text-[10px] tabular-nums text-muted">
                {busiest && busiest.value > 0
                  ? `best ${busiest.label} · ${formatCurrency(busiest.value)}`
                  : 'no sales in this window'}
              </span>
            }
          />
          <PanelBody className="pt-2">
            <SeriesChart data={series} totalRevenue={totalRevenue} />
          </PanelBody>
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Revenue by branch"
            action={
              <span className="text-[10px] tabular-nums text-muted">
                {branchTotal > 0 ? `${formatCurrency(branchTotal)} all time` : 'nothing on record'}
              </span>
            }
          />
          <PanelBody className="pt-1">
            {branchRows.length === 0 ? (
              <p className="py-3 text-[11px] text-muted">No branches to report on yet.</p>
            ) : (
              branchRows.map((b) => {
                const share = branchTotal > 0 ? Math.round((b.revenue / branchTotal) * 100) : 0;
                return (
                  <div key={b.name} className="border-b border-rule py-2 last:border-0">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-[12px] text-ink">{b.name}</span>
                      <span className="shrink-0 text-[11.5px] tabular-nums text-ink">{formatCurrency(b.revenue)}</span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-rule">
                      <div className="h-full rounded-full bg-action" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </PanelBody>
        </Panel>

        <Panel className="lg:col-span-7">
          <PanelHeader
            title="Needs attention"
            action={<Tag tone={outstanding > 0 ? 'alert' : 'positive'}>{outstanding > 0 ? 'action required' : 'clear'}</Tag>}
          />
          <PanelBody className="pt-1">
            {outstanding === 0 ? (
              <p className="py-3 text-[11.5px] leading-relaxed text-muted">
                Nothing is flagged right now. Low stock, expiring medicine and rejected orders appear here.
              </p>
            ) : (
              alerts.slice(0, 6).map((a, i) => (
                <div key={i} className="flex items-start gap-2 border-b border-rule py-2 last:border-0">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-alert" aria-hidden />
                  <p className="text-[12px] leading-snug text-ink">{a.message ?? 'Item needs review'}</p>
                </div>
              ))
            )}
          </PanelBody>
        </Panel>

        <Panel className="lg:col-span-5">
          <PanelHeader
            title="Stock by branch"
            action={
              <span className="text-[10px] tabular-nums text-muted">
                {inventoryTotal > 0 ? `${inventoryTotal} units` : 'none recorded'}
              </span>
            }
          />
          <PanelBody className="pt-1">
            {inventoryRows.length === 0 ? (
              <p className="py-3 text-[11px] text-muted">No stock recorded yet.</p>
            ) : (
              inventoryRows.map((row) => {
                const share = inventoryTotal > 0 ? Math.round((row.units / inventoryTotal) * 100) : 0;
                return (
                  <div key={row.name} className="flex items-center justify-between gap-3 border-b border-rule py-1.5 last:border-0">
                    <span className="truncate text-[12px] text-muted">{row.name}</span>
                    <span className="shrink-0 text-[11.5px] tabular-nums text-ink">
                      {row.units}
                      <span className="ml-1.5 text-[10px] text-muted">{share}%</span>
                    </span>
                  </div>
                );
              })
            )}
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}

/**
 * Draws the series when it has signal, states the fact when it does not.
 * Kept local until a second screen needs the same shape.
 */
function SeriesChart({ data, totalRevenue }: { data: SeriesPoint[]; totalRevenue: number }) {
  const peak = Math.max(...data.map((d) => d.value), 0);

  if (data.length === 0) {
    return (
      <div className="flex h-[140px] items-center rounded-control bg-canvas px-3">
        <p className="text-[11.5px] text-muted">No daily revenue returned for this period.</p>
      </div>
    );
  }

  if (peak <= 0) {
    return (
      <div className="flex h-[140px] flex-col justify-center rounded-control bg-canvas px-3">
        <p className="text-[11.5px] font-medium text-ink">No revenue in the last 30 days.</p>
        <p className="mt-1 text-[11px] leading-snug text-muted">
          {data.length} days checked, every one at zero. The chart appears as soon as a day has sales.
        </p>
        {totalRevenue > 0 && (
          <p className="mt-1.5 text-[11px] leading-snug text-muted">
            Lifetime total is {formatCurrency(totalRevenue)} — the most recent sale predates this window.
          </p>
        )}
      </div>
    );
  }

  const w = 600;
  const h = 140;
  const pad = 6;
  const stepX = (w - pad * 2) / Math.max(data.length - 1, 1);
  const y = (v: number) => h - pad - (v / peak) * (h - pad * 2);
  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${(pad + i * stepX).toFixed(2)},${y(d.value).toFixed(2)}`).join(' ');
  const area = `${line} L${w - pad},${h - pad} L${pad},${h - pad} Z`;

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="none"
      className="w-full"
      style={{ height: 140 }}
      role="img"
      aria-label={`Daily revenue across ${data.length} days, peak ${peak.toLocaleString()} RWF`}
    >
      <path d={area} fill="var(--color-wash)" />
      <path d={line} fill="none" stroke="var(--color-action)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
