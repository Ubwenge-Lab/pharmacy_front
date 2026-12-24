// src/app/branch/dashboard/page.tsx

'use client';

import { useCallback, useMemo } from 'react';
import api from '@/lib/api';
import { fetchAllPages, countLabel, AGGREGATE_MAX_PAGES } from '@/lib/paging';
import PagingNote from '@/components/shared/PagingNote';
import { formatCurrency } from '@/lib/currency';
import { useFetch } from '@/hooks/useFetch';
import { useAuth } from '@/context/AuthContext';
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
 * The branch manager's home.
 *
 * Every number here is one the API already returns:
 *   - /pharmacies/dashboard/branch-stats gives this month's orders and revenue,
 *     staff count, today's attendance and the low-stock count;
 *   - /orders/pharmacy-orders gives the queue, which is what a manager acts on.
 *
 * The month figures are labelled as such — they are not "today", and the branch
 * manager should not have to guess which window a number belongs to.
 */

interface BranchStats {
  orderCount?: number;
  revenue?: number;
  lowStockCount?: number;
  staffCount?: number;
  attendanceCount?: number;
}

interface OrderRow {
  id: string;
  orderNumber?: string | null;
  status: string;
  total?: number;
  paymentMethod?: string | null;
  createdAt?: string;
  patient?: { firstName?: string; lastName?: string } | null;
}

const OPEN = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'READY_FOR_CHECKOUT', 'OUT_FOR_DELIVERY'];
const human = (s: string) => s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const ref = (o: OrderRow) => `#${(o.orderNumber ?? o.id).replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase()}`;

const ageLabel = (mins: number) =>
  mins < 60 ? `${mins}m` : mins < 2880 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;

// branch-stats counts COMPLETED as settled; today must use the same definition
// or the two figures contradict each other on the same screen.
const SETTLED = ['COMPLETED'];

export default function BranchDashboardPage() {
  const { user } = useAuth();

  const load = useCallback(async (signal: AbortSignal) => {
    const [stats, orders] = await Promise.all([
      api.get<BranchStats>('/pharmacies/dashboard/branch-stats', { signal }),
      // newest first, 200 per page; follow X-Next-Cursor (up to 2000 orders) so the queue is not cut at the first page
      fetchAllPages<OrderRow>(api, '/orders/pharmacy-orders', { maxPages: AGGREGATE_MAX_PAGES, signal }),
    ]);
    return { stats: stats.data, orders: orders.items, more: orders.hasMore, total: orders.total };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);

  const orders = data?.orders ?? [];
  const more = data?.more ?? false;
  const stats = data?.stats ?? {};

  const queue = useMemo(
    () =>
      orders
        .filter((o) => OPEN.includes(o.status))
        .sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime()),
    [orders],
  );

  const today = new Date().toISOString().slice(0, 10);
  const todayOrders = orders.filter((o) => (o.createdAt ?? '').slice(0, 10) === today);
  const todayRevenue = todayOrders
    .filter((o) => SETTLED.includes(o.status))
    .reduce((sum, o) => sum + Number(o.total ?? 0), 0);

  const rows: WorkRow[] = queue.slice(0, 8).map((order) => ({
    ref: ref(order),
    title: [order.patient?.firstName, order.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached',
    sub: `${human(order.status)} · ${order.paymentMethod ? human(order.paymentMethod) : 'no method'}`,
    meta: formatCurrency(Number(order.total ?? 0)),
    state: { text: human(order.status), tone: 'ok' as const },
    highlight: queue[0]?.id === order.id,
  }));

  const queueN = countLabel(queue.length, more);
  const oldest = queue[0];
  const oldestMinutes = oldest ? Math.max(0, Math.round((Date.now() - new Date(oldest.createdAt ?? Date.now()).getTime()) / 60000)) : 0;

  const shift = new Date().getHours() < 17 ? 'Day shift' : 'Evening shift';
  const branchName = (user as { branchName?: string } | null)?.branchName ?? 'Your branch';

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">The branch view did not load.</p>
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
      <DashHeader title="Branch dashboard" scope={branchName} action="New sale" href="/branch/pos" />

      <PagingNote kind="orders" loaded={orders.length} total={data?.total ?? orders.length} hasMore={more} className="mb-2 text-[11px] text-muted" />

      <DashGrid>
        <Greeting
          eyebrow={`${shift} · ${branchName}`}
          title={
            <>
              Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
              <span className="italic">{(user as { firstName?: string } | null)?.firstName ?? 'manager'}.</span>
            </>
          }
          sentence={
            queue.length > 0
              ? `${queueN} ${queue.length === 1 && !more ? 'order is' : 'orders are'} open at the counter${oldest ? `, the oldest for ${ageLabel(oldestMinutes)}` : ''}.`
              : 'Nothing is waiting. The counter is clear.'
          }
          chips={[
            { text: `${stats.attendanceCount ?? 0} on shift` },
            { text: `${queueN} open` },
            { text: `${stats.lowStockCount ?? 0} low stock`, tone: (stats.lowStockCount ?? 0) > 0 ? 'al' : 'wt' },
            { text: `${stats.staffCount ?? 0} staff`, tone: 'wt' },
          ]}
        />

        <Hero
          label="This month"
          badge={`${stats.orderCount ?? 0} orders`}
          value={formatCurrency(Number(stats.revenue ?? 0)).replace(' RWF', '')}
          caption="RWF settled this month"
          metrics={[
            { label: 'Today', value: formatCurrency(todayRevenue).replace(' RWF', '') },
            { label: 'Open', value: queueN },
            { label: 'Low stock', value: String(stats.lowStockCount ?? 0) },
          ]}
        />

        <WorkList
          title="Open orders"
          meta={`${queueN} waiting · ${formatCurrency(queue.reduce((s, o) => s + Number(o.total ?? 0), 0))}${more ? '+' : ''}`}
          action="View all"
          href="/branch/orders"
          columns={['Ref', 'Customer', 'Amount', 'State']}
          rows={rows}
          emptyTitle="Nothing open at this branch."
          emptyBody="Orders appear here as soon as a patient checks out and stay until they are dispensed."
          right
        />

        <RightColumn>
          <DarkCard
            label="Oldest waiting"
            right={`${queueN} open`}
            title={oldest ? [oldest.patient?.firstName, oldest.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached' : ''}
            sub={oldest ? `${ref(oldest)} · ${human(oldest.status)} · waiting ${ageLabel(oldestMinutes)}` : ''}
            cells={[
              { label: 'Amount', value: oldest ? formatCurrency(Number(oldest.total ?? 0)).replace(' RWF', '') : '—' },
              { label: 'Waiting', value: oldest ? ageLabel(oldestMinutes) : '—' },
              { label: 'Staff on', value: String(stats.attendanceCount ?? 0) },
            ]}
            cta="Open order"
            href="/branch/orders"
            empty="Nothing waiting. The next order will appear here."
          />

          <SplitCard
            label="This month"
            meta={`${stats.orderCount ?? 0} orders`}
            segments={[
              { width: 100, color: 'var(--color-action)' },
            ]}
            legend={[
              { label: 'settled', value: formatCurrency(Number(stats.revenue ?? 0)) },
              { label: 'today', value: formatCurrency(todayRevenue) },
            ]}
            footnote="The month figure is the branch's whole month; today is only what has settled since midnight."
          />

          <CheckList
            label="Before you close"
            badge={`${stats.lowStockCount ?? 0} low`}
            rows={[
              { label: 'Staff clocked in', value: `${stats.attendanceCount ?? 0}`, done: (stats.attendanceCount ?? 0) > 0 },
              { label: 'Low stock lines', value: String(stats.lowStockCount ?? 0), done: (stats.lowStockCount ?? 0) === 0 },
              { label: 'Open orders', value: queueN, done: queue.length === 0 && !more },
            ]}
          />
        </RightColumn>
      </DashGrid>
    </DashShell>
  );
}
