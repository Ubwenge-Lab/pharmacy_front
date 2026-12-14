// src/app/super-admin/dashboard/page.tsx

'use client';

import { useCallback, useMemo } from 'react';
import api, { unwrapData } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import {
  DashShell,
  DashHeader,
  DashGrid,
  Greeting,
  Hero,
  WorkList,
  DarkCard,
  RightColumn,
  SplitCard,
  CheckList,
  type WorkRow,
} from '@/components/dashboard/DashKit';

/**
 * The platform operator's home.
 *
 * /system-admin/stats gives uptime, active errors and today's audit volume;
 * /pharmacies gives the tenant list. The approval queue is the PENDING slice of
 * that list — there is no separate approvals endpoint, and this does not pretend
 * there is one.
 */

interface SystemStats {
  systemUptime?: number;
  activeErrors?: number;
  auditLogsToday?: number;
}

interface Pharmacy {
  id: string;
  name: string;
  status?: string;
  address?: string;
  createdAt?: string;
}

export default function SuperAdminDashboardPage() {
  const load = useCallback(async (signal: AbortSignal) => {
    // Two calls with different guards: SUPER_ADMIN can read the tenant list but
    // not necessarily the system counters. One failing must not blank the page.
    const [stats, pharmacies] = await Promise.all([
      api.get<SystemStats>('/system-admin/stats', { signal }).catch(() => ({ data: {} as SystemStats })),
      api.get('/pharmacies', { signal }).catch(() => ({ data: [] })),
    ]);
    return {
      stats: stats.data ?? {},
      pharmacies: unwrapData<Pharmacy>(pharmacies.data),
      statsUnavailable: !stats.data || Object.keys(stats.data ?? {}).length === 0,
    };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);

  const stats = data?.stats ?? {};
  const statsUnavailable = data?.statsUnavailable ?? false;
  const pharmacies = data?.pharmacies ?? [];

  const pending = useMemo(() => pharmacies.filter((p) => (p.status ?? '').toUpperCase() === 'PENDING'), [pharmacies]);
  const live = useMemo(() => pharmacies.filter((p) => (p.status ?? '').toUpperCase() === 'APPROVED'), [pharmacies]);

  const rows: WorkRow[] = useMemo(
    () =>
      pharmacies.slice(0, 8).map((pharmacy) => ({
        ref: `#${pharmacy.id.slice(-4).toUpperCase()}`,
        title: pharmacy.name,
        sub: pharmacy.address ?? 'No address recorded',
        meta: pharmacy.status ? pharmacy.status.toLowerCase() : 'unknown',
        state: {
          text: pharmacy.status ? pharmacy.status.toLowerCase() : 'unknown',
          tone: (pharmacy.status ?? '').toUpperCase() === 'APPROVED' ? 'ok' : (pharmacy.status ?? '').toUpperCase() === 'PENDING' ? 'al' : 'wt',
        },
      })),
    [pharmacies],
  );

  const uptimeMinutes = Math.round((stats.systemUptime ?? 0) / 60);

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">The platform view did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <DashShell>
        <DashGrid>
          <div className="col-span-12 h-[176px] animate-pulse rounded-tile bg-canvas lg:col-span-7" />
          <div className="col-span-12 h-[176px] animate-pulse rounded-tile bg-canvas lg:col-span-5" />
          <div className="col-span-12 h-[320px] animate-pulse rounded-tile bg-canvas lg:col-span-7" />
          <div className="col-span-12 h-[320px] animate-pulse rounded-tile bg-canvas lg:col-span-5" />
        </DashGrid>
      </DashShell>
    );
  }

  return (
    <DashShell>
      <DashHeader title="Platform" scope="All regions" action="Review queue" href="/super-admin/pharmacies" />

      <DashGrid>
        <Greeting
          eyebrow="Platform · Rwanda"
          title={
            <>
              {live.length} {live.length === 1 ? 'pharmacy is' : 'pharmacies are'} live.
            </>
          }
          sentence={
            pending.length > 0
              ? `${pending.length} ${pending.length === 1 ? 'account is' : 'accounts are'} waiting for approval.`
              : 'No account is waiting for approval.'
          }
          chips={[
            { text: `${live.length} live` },
            { text: `${pending.length} awaiting approval`, tone: pending.length > 0 ? 'al' : 'wt' },
            { text: `${stats.activeErrors ?? 0} active errors`, tone: (stats.activeErrors ?? 0) > 0 ? 'al' : 'wt' },
            { text: `${stats.auditLogsToday ?? 0} audit events`, tone: 'wt' },
          ]}
        />

        <Hero
          label="Tenants"
          badge={`${pharmacies.length} total`}
          value={String(live.length)}
          caption="pharmacies approved and live"
          metrics={[
            { label: 'Pending', value: String(pending.length) },
            { label: 'Errors', value: String(stats.activeErrors ?? 0) },
            { label: 'Uptime', value: `${uptimeMinutes}m` },
          ]}
        />

        <WorkList
          title="Accounts"
          meta={`${pharmacies.length} registered`}
          action="All accounts"
          href="/super-admin/pharmacies"
          columns={['Ref', 'Account', 'Region', 'State']}
          rows={rows}
          emptyTitle="No accounts registered."
          emptyBody="Pharmacies and hospitals appear here once they sign up."
          right
        />

        <RightColumn>
          <DarkCard
            label="Awaiting approval"
            right={`${pending.length} pending`}
            title={pending[0]?.name ?? ''}
            sub={pending[0]?.address ?? (pending[0] ? 'No address recorded' : '')}
            cells={[
              { label: 'Pending', value: String(pending.length) },
              { label: 'Live', value: String(live.length) },
              { label: 'Errors', value: String(stats.activeErrors ?? 0) },
            ]}
            cta="Open review"
            href="/super-admin/pharmacies"
            empty="Nothing is waiting for approval."
          />

          <SplitCard
            label="Tenant health"
            meta={`${pharmacies.length} tenants`}
            segments={[
              { width: pharmacies.length ? Math.round((live.length / pharmacies.length) * 100) : 0, color: 'var(--color-action)' },
              { width: pharmacies.length ? Math.round((pending.length / pharmacies.length) * 100) : 0, color: 'var(--color-amber)' },
            ]}
            legend={[
              { label: 'live', value: String(live.length) },
              { label: 'pending', value: String(pending.length) },
              { label: 'total', value: String(pharmacies.length) },
            ]}
            footnote="Only APPROVED accounts count as live; pending ones are excluded from the bar's first segment."
          />

          <CheckList
            label="Ops checks"
            badge={`${stats.activeErrors ?? 0} errors`}
            rows={[
              { label: 'Active errors', value: String(stats.activeErrors ?? 0), done: (stats.activeErrors ?? 0) === 0 },
              { label: 'Approval queue', value: String(pending.length), done: pending.length === 0 },
              { label: 'Audit events today', value: String(stats.auditLogsToday ?? 0), done: true },
            ]}
          />
        </RightColumn>
      </DashGrid>
    </DashShell>
  );
}
