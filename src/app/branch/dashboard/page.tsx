// src/app/branch/dashboard/page.tsx

'use client';

import { useCallback, useMemo } from 'react';
import api from '@/lib/api';
import { fetchAllPages, countLabel, AGGREGATE_MAX_PAGES } from '@/lib/paging';
import PagingNote from '@/components/shared/PagingNote';
import { formatCurrency } from '@/lib/currency';
import { useFetch } from '@/hooks/useFetch';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import { Button, Skeleton } from '@/components/ui';
import { paymentMethodLabel } from '@/lib/paymentLabel';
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
import HelpTourCard from '@/components/help/HelpTourCard';
import { statusLabel } from '@/lib/statusLabels';
import { tr } from '@/lib/tr';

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
const ref = (o: OrderRow) => `#${(o.orderNumber ?? o.id).replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase()}`;

const ageLabel = (mins: number) =>
  mins < 60 ? tr('brC.ageM', '{{n}} min', { n: mins }) : mins < 2880 ? tr('brC.ageH', '{{n}} h', { n: Math.round(mins / 60) }) : tr('brC.ageD', '{{count}} days', { count: Math.round(mins / 1440) });

// branch-stats counts COMPLETED as settled; today must use the same definition
// or the two figures contradict each other on the same screen.
const SETTLED = ['COMPLETED'];

export default function BranchDashboardPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const human = (value?: string | null) => statusLabel(t, value);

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
    title: [order.patient?.firstName, order.patient?.lastName].filter(Boolean).join(' ') || t('bPg.patientNotAttached', 'Patient not attached'),
    sub: `${human(order.status)} · ${order.paymentMethod ? paymentMethodLabel(order.paymentMethod, t) : t('brC.noMethod', 'no method')}`,
    meta: formatCurrency(Number(order.total ?? 0)),
    state: { text: human(order.status), tone: 'ok' as const },
    highlight: queue[0]?.id === order.id,
  }));

  const queueN = countLabel(queue.length, more);
  const oldest = queue[0];
  const oldestMinutes = oldest ? Math.max(0, Math.round((Date.now() - new Date(oldest.createdAt ?? Date.now()).getTime()) / 60000)) : 0;

  const shift = new Date().getHours() < 17 ? t('bPg.dayShift', 'Day shift') : t('bPg.eveningShift', 'Evening shift');
  const branchName = (user as { branchName?: string } | null)?.branchName ?? t('bPg.yourBranch', 'Your branch');

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('bPg.theBranchViewDidNot', 'The branch view did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <Button variant="secondary" className="mt-3" onClick={refetch}>{t('bPg.tryAgain', 'Try again')}</Button>
      </div>
    );
  }

  if (loading) {
    return (
      <DashShell>
        <div role="status" aria-busy="true" aria-live="polite" className="flex flex-col gap-3">
          <span className="sr-only">{t('bPg.loadingTheBranchView', 'Loading the branch view')}</span>
          <div className="space-y-2 pb-1"><Skeleton className="h-3 w-28 animate-pulse" /><Skeleton className="h-8 w-56" /></div>
          <DashGrid>
            <div className="col-span-12 flex h-[196px] flex-col gap-3 rounded-tile border border-rule bg-tile p-5 lg:col-span-7">
              <Skeleton className="h-3 w-40" /><Skeleton className="h-8 w-60" /><Skeleton className="h-4 w-3/4" /><Skeleton className="mt-auto h-7 w-2/3" />
            </div>
            <div className="col-span-12 flex h-[196px] flex-col gap-3 rounded-tile border border-rule bg-tile p-5 lg:col-span-5">
              <Skeleton className="h-3 w-32" /><Skeleton className="h-10 w-28" /><Skeleton className="mt-auto h-8 w-full" />
            </div>
            <div className="col-span-12 rounded-tile border border-rule bg-tile p-4 lg:col-span-7">
              <Skeleton className="h-3 w-24" />
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="mt-4 flex items-center justify-between gap-3"><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-1/3" /></div><Skeleton className="h-4 w-16" /></div>
              ))}
            </div>
            <div className="col-span-12 flex flex-col gap-3 lg:col-span-5"><Skeleton className="h-[210px] rounded-tile" /><Skeleton className="h-[130px] rounded-tile" /></div>
          </DashGrid>
        </div>
      </DashShell>
    );
  }

  return (
    <DashShell>
      <DashHeader title={t('bPg.branchDashboard', 'Branch dashboard')} scope={branchName} action={t('dashboard.newSale', 'New sale')} href="/branch/pos" />
      <HelpTourCard role="branch" />

      <PagingNote kind="orders" loaded={orders.length} total={data?.total ?? orders.length} hasMore={more} className="mb-2 text-[12px] text-muted" />

      <DashGrid>
        <Greeting
          eyebrow={`${shift} · ${branchName}`}
          title={
            <>
              {new Date().getHours() < 12 ? t('brC.greet_morning', 'Good morning') : new Date().getHours() < 17 ? t('brC.greet_afternoon', 'Good afternoon') : t('brC.greet_evening', 'Good evening')},{' '}
              <span className="italic">{(user as { firstName?: string } | null)?.firstName ?? t('brC.manager', 'manager')}.</span>
            </>
          }
          sentence={
            queue.length > 0
              ? oldest
              ? t('brC.openAtCounterOldest', { n: queueN, age: ageLabel(oldestMinutes), count: queue.length === 1 && !more ? 1 : 2, defaultValue_one: '{{n}} order is open at the counter, the oldest for {{age}}.', defaultValue_other: '{{n}} orders are open at the counter, the oldest for {{age}}.' })
              : t('brC.openAtCounter', { n: queueN, count: queue.length === 1 && !more ? 1 : 2, defaultValue_one: '{{n}} order is open at the counter.', defaultValue_other: '{{n}} orders are open at the counter.' })
              : t('bPg.nothingIsWaitingTheCounter', 'Nothing is waiting. The counter is clear.')
          }
          chips={[
            { text: t('brC.chipOnShift', { defaultValue: '{{n}} on shift', n: stats.attendanceCount ?? 0 }) },
            { text: t('brC.chipOpen', { defaultValue: '{{n}} open', n: queueN }) },
            { text: t('brC.chipLowStock', { defaultValue: '{{n}} low stock', n: stats.lowStockCount ?? 0 }), tone: (stats.lowStockCount ?? 0) > 0 ? 'al' : 'wt' },
            { text: t('brC.chipStaff', { defaultValue: '{{n}} staff', n: stats.staffCount ?? 0 }), tone: 'wt' },
          ]}
        />

        <Hero
          label={t('bPg.thisMonth', 'This month')}
          badge={t('brC.nOrders', { count: stats.orderCount ?? 0, defaultValue_one: '{{count}} order', defaultValue_other: '{{count}} orders' })}
          value={formatCurrency(Number(stats.revenue ?? 0)).replace(' RWF', '')}
          caption={t('bPg.rwfSettledThisMonth', 'RWF settled this month')}
          metrics={[
            { label: t('bPg.today', 'Today'), value: formatCurrency(todayRevenue).replace(' RWF', '') },
            { label: t('bPg.open', 'Open'), value: queueN },
            { label: t('bPg.lowStock', 'Low stock'), value: String(stats.lowStockCount ?? 0) },
          ]}
        />

        <WorkList
          title={t('bPg.openOrders', 'Open orders')}
          meta={t('brC.waitingMeta', { defaultValue: '{{n}} waiting · {{amount}}', n: queueN, amount: `${formatCurrency(queue.reduce((s, o) => s + Number(o.total ?? 0), 0))}${more ? '+' : ''}` })}
          action={t('common.viewAll', 'View all')}
          href="/branch/orders"
          columns={[t('hospital.ref', 'Ref'), t('pharmacyOwner.customer', 'Customer'), t('bPg.amount', 'Amount'), t('hosA.state', 'State')]}
          rows={rows}
          emptyTitle={t('bPg.nothingOpenAtThisBranch', 'Nothing open at this branch.')}
          emptyBody={t('bPg.ordersAppearHereAsSoon', 'Orders appear here as soon as a patient checks out and stay until they are dispensed.')}
          right
        />

        <RightColumn>
          <DarkCard
            label={t('bPg.oldestWaiting', 'Oldest waiting')}
            right={t('brC.chipOpen', { defaultValue: '{{n}} open', n: queueN })}
            title={oldest ? [oldest.patient?.firstName, oldest.patient?.lastName].filter(Boolean).join(' ') || t('bPg.patientNotAttached', 'Patient not attached') : ''}
            sub={oldest ? t('brC.waitingSub', { defaultValue: '{{ref}} · {{status}} · waiting {{age}}', ref: ref(oldest), status: human(oldest.status), age: ageLabel(oldestMinutes) }) : ''}
            cells={[
              { label: t('bPg.amount', 'Amount'), value: oldest ? formatCurrency(Number(oldest.total ?? 0)).replace(' RWF', '') : '—' },
              { label: t('bPg.waiting', 'Waiting'), value: oldest ? ageLabel(oldestMinutes) : '—' },
              { label: t('bPg.staffOn', 'Staff on'), value: String(stats.attendanceCount ?? 0) },
            ]}
            cta={t('sPos.openOrder', 'Open order')}
            href="/branch/orders"
            empty={t('brC.nothingWaiting', 'Nothing waiting. The next order will appear here.')}
          />

          <SplitCard
            label={t('bPg.thisMonth', 'This month')}
            meta={t('brC.nOrders', { count: stats.orderCount ?? 0, defaultValue_one: '{{count}} order', defaultValue_other: '{{count}} orders' })}
            segments={[
              { width: 100, color: 'var(--color-action)' },
            ]}
            legend={[
              { label: t('brC.legendSettled', 'settled'), value: formatCurrency(Number(stats.revenue ?? 0)) },
              { label: t('brC.legendToday', 'today'), value: formatCurrency(todayRevenue) },
            ]}
            footnote={t('brC.monthFootnote', "The month figure is the branch's whole month; today is only what has settled since midnight.")}
          />

          <CheckList
            label={t('bPg.beforeYouClose', 'Before you close')}
            badge={t('brC.nLow', { defaultValue: '{{n}} low', n: stats.lowStockCount ?? 0 })}
            rows={[
              { label: t('bPg.staffClockedIn', 'Staff clocked in'), value: `${stats.attendanceCount ?? 0}`, done: (stats.attendanceCount ?? 0) > 0 },
              { label: t('bPg.lowStockLines', 'Low stock lines'), value: String(stats.lowStockCount ?? 0), done: (stats.lowStockCount ?? 0) === 0 },
              { label: t('bPg.openOrders', 'Open orders'), value: queueN, done: queue.length === 0 && !more },
            ]}
          />
        </RightColumn>
      </DashGrid>
    </DashShell>
  );
}
