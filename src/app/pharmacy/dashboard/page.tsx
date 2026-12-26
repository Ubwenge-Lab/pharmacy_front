// src/app/pharmacy/dashboard/page.tsx

'use client';

import { uiLang } from '@/lib/tr';
import { formatKigaliPart } from '@/lib/time';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRightIcon, ClipboardDocumentListIcon } from '@heroicons/react/24/outline';
import api from '@/lib/api';
import { fetchAllPages, countLabel, AGGREGATE_MAX_PAGES } from '@/lib/paging';
import PagingNote from '@/components/shared/PagingNote';
import { formatCurrency } from '@/lib/currency';
import { useFetch } from '@/hooks/useFetch';
import { useTranslation } from 'react-i18next';
import PageHeader from '@/components/shell/PageHeader';
import { Button, Skeleton, Tabs, EmptyState } from '@/components/ui';
import { paymentMethodLabel } from '@/lib/paymentLabel';
import HelpTourCard from '@/components/help/HelpTourCard';
import { cleanOrders, humanize, normalizeDaily, normalizeToday } from '@/lib/dashboardSafe';
import { statusLabel } from '@/lib/statusLabels';

/**
 * The pharmacy owner's home.
 *
 * Five slots, one skeleton (the same one the doctor's home uses):
 *   greeting · hero figure · the queue · the order you are about to touch · the split.
 *
 * What is shown, and why:
 *  - Today's takings come from /pharmacies/dashboard/today, which aggregates the
 *    day server-side. A mix computed from one page of a list is wrong as soon as
 *    there are more than 20 orders, so payment mix is aggregated in the API.
 *  - The queue is every open order, not just today's: an order placed at 23:50
 *    still has to be dispensed in the morning.
 *  - The seven-day strip is revenue per day, and says so. It is not a booking
 *    count dressed up as one.
 *  - A section that has no data says so instead of drawing a zero.
 */

interface QueueOrder {
  id: string;
  orderNumber?: string | null;
  status: string;
  total?: number;
  paymentMethod?: string | null;
  createdAt?: string;
  branchId?: string | null;
  patient?: { firstName?: string; lastName?: string } | null;
  patientId?: string;
}

interface DailyRevenue {
  dailyTotal?: Array<{ date?: string; label?: string; revenue?: number }>;
}

const OPEN = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'READY_FOR_CHECKOUT', 'OUT_FOR_DELIVERY'];

const age = (iso?: string) => {
  if (!iso) return '—';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m`;
  if (mins < 60 * 48) return `${Math.round(mins / 60)}h`;
  return `${Math.round(mins / (60 * 24))}d`;
};

const shortRef = (o: { orderNumber?: string | null; id: string }) => {
  const fromNumber = (o.orderNumber ?? '').replace(/[^A-Za-z0-9]/g, '');
  return fromNumber ? fromNumber.slice(-4).toUpperCase() : o.id.slice(-4).toUpperCase();
};


// Chart colours stay in the palette: greens, brass, neutrals (terracotta is for warnings only).
const METHOD_TONE: Record<string, string> = {
  MTN_MOMO: 'var(--color-action)',
  AIRTEL_MONEY: '#7C9B8B',
  CARD: '#B9B0A0',
  CASH: 'var(--color-forest)',
  INSURANCE: 'var(--color-brass)',
  UNRECORDED: '#D8D2C6',
};

export default function PharmacyDashboardPage() {
  const [period, setPeriod] = useState<'today' | '7d' | '30d'>('today');
  const [branchId, setBranchId] = useState('');
  const { t } = useTranslation();
  const human = (value?: string | null) => statusLabel(t, value);
  const method = (m?: string | null) => (paymentMethodLabel(m, t) || t('pOwn.noMethodRecorded', 'No method recorded'));

  const fetchAll = useCallback(async (signal: AbortSignal) => {
    const [todayRes, queueRes, dailyRes] = await Promise.all([
      api.get('/pharmacies/dashboard/today', { signal }),
      // newest first, 200 per page; follow X-Next-Cursor (up to 2000 orders) so the queue is not cut at the first page
      fetchAllPages<QueueOrder>(api, '/orders/pharmacy-orders', { maxPages: AGGREGATE_MAX_PAGES, signal }),
      api.get('/pharmacies/dashboard/daily-revenue', { signal }),
    ]);
    return {
      today: normalizeToday(todayRes.data),
      queue: cleanOrders<QueueOrder>(queueRes.items),
      queueMore: queueRes.hasMore,
      queueTotal: queueRes.total,
      daily: normalizeDaily(dailyRes.data) as DailyRevenue,
    };
  }, []);

  const { data, loading, error, refetch } = useFetch(fetchAll, []);

  useEffect(() => {
    // keep the tab title honest about the window
    document.title = `Dashboard · ${data?.today.pharmacy.name || t('pOwn.pharmacy', 'Pharmacy')}`;
  }, [data?.today.pharmacy.name]);

  const today = data?.today;
  const branches = today?.branches ?? [];

  const queue = useMemo(() => {
    const rows = (data?.queue ?? []).filter((o) => OPEN.includes(o.status));
    const scoped = branchId ? rows.filter((o) => o.branchId === branchId) : rows;
    return [...scoped].sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime());
  }, [data?.queue, branchId]);

  const series = useMemo(
    () =>
      (data?.daily?.dailyTotal ?? []).slice(-30).map((d) => ({
        date: d.date ?? '',
        label: d.label ?? (d.date ? formatKigaliPart(d.date, uiLang(), 'weekday-short') : ''),
        value: Number(d.revenue ?? 0),
      })),
    [data?.daily],
  );

  const windowSeries = useMemo(() => {
    if (period === 'today') return series.slice(-1);
    return series.slice(period === '7d' ? -7 : -30);
  }, [series, period]);

  const windowRevenue = windowSeries.reduce((sum, p) => sum + p.value, 0);
  const branchToday = branchId ? branches.find((b) => b.id === branchId) : null;

  const heroValue = period === 'today' ? (branchToday ? branchToday.revenue : (today?.orders.revenue ?? 0)) : windowRevenue;
  const heroCaption =
    period === 'today' ? t('pOwn.rwfSettledToday', 'RWF · settled today') : period === '7d' ? 'RWF · last 7 days' : 'RWF · last 30 days';

  const week = useMemo(() => {
    const slice = series.slice(-7);
    const max = Math.max(...slice.map((p) => p.value), 1);
    return slice.map((p) => ({ ...p, height: Math.max(6, Math.round((p.value / max) * 100)) }));
  }, [series]);

  const more = data?.queueMore ?? false;
  const queueN = countLabel(queue.length, more);
  const nextUp = queue[0];
  const mix = today?.paymentMix ?? [];
  const mixTotal = mix.reduce((sum, m) => sum + m.amount, 0) || 1;

  const stock = today?.stock;
  const stockTotal = stock ? Math.max(stock.lines, 1) : 1;

  const waitingCount = branchId ? queueN : String(today?.orders.waiting ?? queueN);
  const settledCount = today?.orders.settled ?? 0;
  const cancelledCount = today?.orders.cancelled ?? 0;

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('pOwn.theDashboardDidNotLoad', 'The dashboard did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <Button variant="secondary" className="mt-3" onClick={refetch}>{t('pOwn.tryAgain', 'Try again')}</Button>
      </div>
    );
  }

  if (loading || !today) {
    // same grid, same heights as the loaded page, so nothing moves when the data arrives
    return (
      <div className="flex flex-col gap-3" role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">{t('pOwn.loadingTheDashboard', 'Loading the dashboard')}</span>
        <div className="flex flex-col gap-2 pb-1">
          <Skeleton className="h-3 w-28 animate-pulse" />
          <Skeleton className="h-8 w-48" />
        </div>
        <Skeleton className="h-11 w-full max-w-[320px]" />
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 flex h-[196px] flex-col gap-3 rounded-tile border border-rule bg-tile p-5 lg:col-span-7">
            <Skeleton className="h-3 w-40" /><Skeleton className="h-8 w-52" /><Skeleton className="h-4 w-3/4" /><Skeleton className="mt-auto h-7 w-2/3" />
          </div>
          <div className="col-span-12 flex h-[196px] flex-col gap-3 rounded-tile border border-rule bg-tile p-5 lg:col-span-5">
            <Skeleton className="h-3 w-32" /><Skeleton className="h-10 w-40" /><Skeleton className="mt-auto h-8 w-full" />
          </div>
        </div>
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 rounded-tile border border-rule bg-tile p-4 lg:col-span-7">
            <Skeleton className="h-3 w-24" />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="mt-4 flex items-center justify-between gap-3"><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-1/3" /></div><Skeleton className="h-4 w-16" /></div>
            ))}
          </div>
          <div className="col-span-12 flex flex-col gap-3 lg:col-span-5">
            <Skeleton className="h-[210px] rounded-tile" /><Skeleton className="h-[110px] rounded-tile" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">

      <HelpTourCard role="pharmacy" />
      {/* ── header ──────────────────────────────────────────────────────────── */}
      <PageHeader
        eyebrow={t('pOwn.pharmacyOverview', 'Pharmacy overview')}
        title={t('pOwn.dashboard', 'Dashboard')}
        actions={
          <>
            {branches.length > 1 && (
              <label className="relative">
                <span className="sr-only">{t('pOwn.branch', 'Branch')}</span>
                <select
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  className="min-h-11 rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]"
                >
                  <option value="">{t('pOwn.allBranches', 'All branches')}</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </label>
            )}
            <Link
              href="/pharmacy/orders"
              className="ev-fill inline-flex min-h-11 items-center gap-1.5 rounded-control border border-transparent bg-action px-4 text-[14px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              {t('pOwn.openQueue', 'Open queue')} <ArrowRightIcon className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </>
        }
      />

      <Tabs
        items={[
          { id: 'today', label: t('pOwn.today', 'Today') },
          { id: '7d', label: t('pOwn.n7Days', '7 days') },
          { id: '30d', label: t('pOwn.n30Days', '30 days') },
        ]}
        value={period}
        onChange={(id) => setPeriod(id as 'today' | '7d' | '30d')}
      />

      {/* ── row 1: greeting + hero ──────────────────────────────────────────── */}
      <div className="grid grid-cols-12 gap-3">
        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-7">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
            {new Date().getHours() < 17 ? t('pOwn.dayShift', 'Day shift') : t('pOwn.eveningShift', 'Evening shift')} · {today.pharmacy.name || t('pOwn.yourPharmacy', 'Your pharmacy')}
          </p>
          <h2 className="mt-2 font-display text-[30px] leading-[1.15] tracking-[-0.02em] text-ink">
            {new Date().getHours() < 12 ? t('pOwn.greetMorning', 'Good morning.') : new Date().getHours() < 17 ? t('pOwn.greetAfternoon', 'Good afternoon.') : t('pOwn.greetEvening', 'Good evening.')}
          </h2>
          <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-muted">
            {queue.length > 0
              ? t(queue.length === 1 && !more ? 'pOwn.dispenseOne' : 'pOwn.dispenseMany', { count: queueN })
              : t('pOwn.nothingIsWaitingToBe', 'Nothing is waiting to be dispensed')}
            {stock && stock.zero > 0 ? t(stock.zero === 1 ? 'pOwn.zeroOne' : 'pOwn.zeroMany', { count: stock.zero }) : '.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-rule pt-3">
            <Chip tone="ok">{t('pOwn.queuenToDispense', { defaultValue: '{{queueN}} to dispense', queueN })}</Chip>
            {stock && stock.zero > 0 && <Chip tone="al">{t('pOwn.zeroAtZero', { defaultValue: '{{zero}} at zero', zero: stock.zero })}</Chip>}
            {stock && stock.low > 0 && <Chip tone="wt">{t('pOwn.lowLow', { defaultValue: '{{low}} low', low: stock.low })}</Chip>}
            <Chip tone="wt">{t('pOwn.settledcountSettledToday', { defaultValue: '{{settledCount}} settled today', settledCount })}</Chip>
            {cancelledCount > 0 && <Chip tone="wt">{t('pOwn.cancelledcountCancelled', { defaultValue: '{{cancelledCount}} cancelled', cancelledCount })}</Chip>}
          </div>
        </section>

        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
              {period === 'today' ? t('pOwn.todaySTakings', 'Today\'s takings') : period === '7d' ? t('lfDashboard.last7Days', 'Last 7 days') : t('lfDashboard.last30Days', 'Last 30 days')}
            </p>
            <span className="rounded-full bg-wash px-2 py-0.5 text-[12px] font-semibold text-action">
              {t(period === 'today' ? 'pOwn.waitingToday' : 'pOwn.waitingOpen', { count: waitingCount })}
            </span>
          </div>

          <div className="mt-2 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-display text-[36px] leading-none tracking-[-0.02em] tabular-nums text-ink">
                {formatCurrency(heroValue).replace(' RWF', '')}
              </p>
              <p className="mt-1 text-[12px] text-muted">{heroCaption}</p>
            </div>
            <div className="flex h-14 flex-1 items-end justify-end gap-1">
              {week.every((d) => d.value === 0) ? (
                <p className="text-right text-[12px] leading-snug text-muted">
                  {t('pOwn.noRevenue', 'No revenue')}
                  <br />
                  {t('pOwn.inThisWindow', 'in this window')}
                </p>
              ) : week.map((d) => (
                <div
                  key={d.date || d.label}
                  title={`${d.label}: ${formatCurrency(d.value)}`}
                  className="w-full max-w-[14px] rounded-t-[2px]"
                  style={{
                    height: `${d.height}%`,
                    background:
                      d.date && d.date.slice(0, 10) === new Date().toISOString().slice(0, 10)
                        ? 'var(--color-action)'
                        : d.value > 0
                          ? '#C3D5CB'
                          : '#E4DED1',
                  }}
                />
              ))}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-rule pt-3">
            <Metric label={t('pOwn.settled', 'Settled')} value={String(settledCount)} />
            <Metric label={t('pOwn.avgBasket', 'Avg basket')} value={formatCurrency(today.orders.averageBasket).replace(' RWF', '')} />
            <Metric label={t('pOwn.waiting2', 'Waiting')} value={waitingCount} />
          </div>
        </section>
      </div>

      {/* ── row 2: queue + right column ─────────────────────────────────────── */}
      <div className="grid grid-cols-12 items-start gap-3">
        <section className="col-span-12 overflow-hidden rounded-tile border border-rule bg-tile lg:col-span-7">
          <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOwn.toDispense', 'To dispense')}</span>
              <span className="text-[12px] text-muted">
                {t('pOwn.queuenOpenFormatcurrencyV', { defaultValue: '{{queueN}} open · {{formatCurrency}}{{v}}', queueN, formatCurrency: formatCurrency(queue.reduce((s, o) => s + Number(o.total ?? 0), 0)), v: more ? '+' : '' })}
              </span>
            </div>
            <Link href="/pharmacy/orders" className="-my-2 flex min-h-11 items-center gap-1 text-[14px] font-semibold text-action">
              {t('pOwn.viewAll', 'View all')} <ArrowRightIcon className="h-3 w-3" aria-hidden />
            </Link>
          </div>

          {queue.length === 0 ? (
            <EmptyState
              icon={<ClipboardDocumentListIcon className="h-5 w-5" />}
              title={t('pOwn.nothingWaiting', 'Nothing waiting.')}
              description={t('pOwn.ordersAppearHereTheMoment', 'Orders appear here the moment a patient checks out, and stay until they are dispensed.')}
              action={<Link href="/pharmacy/orders" className="inline-flex min-h-11 items-center rounded-control border border-rule-strong bg-tile px-4 text-[14px] font-semibold text-action hover:border-action hover:bg-wash">{t('pOwn.seeAllOrders', 'See all orders')}</Link>}
            />
          ) : (
            <table className="ev-ticket w-full">
              <thead>
                <tr>
                  <Th w="76px">{t('pOwn.ref', 'Ref')}</Th>
                  <Th>{t('pOwn.customerPayment', 'Customer & payment')}</Th>
                  <Th w="70px">{t('pOwn.age', 'Age')}</Th>
                  <Th right w="104px">{t('pOwn.amount', 'Amount')}</Th>
                </tr>
              </thead>
              <tbody>
                {queue.slice(0, 8).map((o) => {
                  const name =
                    [o.patient?.firstName, o.patient?.lastName].filter(Boolean).join(' ') ||
                    (o.orderNumber ? `Order ${o.orderNumber}` : t('pOwn.patientNotAttached', 'Patient not attached'));
                  return (
                    <tr key={o.id}>
                      <Td>
                        <span className="whitespace-nowrap font-display text-[14px] text-muted">#{shortRef(o)}</span>
                      </Td>
                      <Td>
                        <span className="block text-[14px] font-semibold text-ink">{name}</span>
                        <span className="block text-[12px] text-muted">
                          {human(o.status)} · {o.paymentMethod ? method(o.paymentMethod) : 'no method'}
                        </span>
                      </Td>
                      <Td muted><span className="whitespace-nowrap">{age(o.createdAt)}</span></Td>
                      <Td right>
                        <span className="tabular-nums">{formatCurrency(Number(o.total ?? 0))}</span>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        <div className="col-span-12 flex flex-col gap-3 lg:col-span-5">
          {/* the order you are about to touch */}
          <section className="rounded-tile border border-action bg-action p-4 text-white">
            <div className="flex items-center justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/75">{t('pOwn.nextToDispense', 'Next to dispense')}</p>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/75">
                {t('pOwn.queuenOpen', { defaultValue: '{{queueN}} open', queueN })}
              </p>
            </div>

            {nextUp ? (
              <>
                <p className="mt-2 font-display text-[22px] leading-tight">
                  {[nextUp.patient?.firstName, nextUp.patient?.lastName].filter(Boolean).join(' ') || t('pOwn.patientNotAttached', 'Patient not attached')}
                </p>
                <p className="mt-0.5 text-[14px] text-white/75">
                  #{shortRef(nextUp)} ·{' '}
                  {nextUp.paymentMethod ? method(nextUp.paymentMethod) : 'no method'} ·{' '}
                  {human(nextUp.status)}
                </p>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
                  <Cell label={t('pOwn.total', 'Total')} value={formatCurrency(Number(nextUp.total ?? 0)).replace(' RWF', '')} />
                  <Cell label={t('pOwn.age', 'Age')} value={age(nextUp.createdAt)} />
                  <Cell label={t('pOwn.branch', 'Branch')} value={branches.find((b) => b.id === nextUp.branchId)?.name.split(' ')[0] ?? '—'} />
                </div>

                <Link
                  href="/pharmacy/orders"
                  className="mt-3 block min-h-11 rounded-control bg-tile px-3 py-3 text-center text-[14px] font-semibold text-action transition-colors hover:bg-wash"
                >
                  {t('pOwn.openOrder', 'Open order')}
                </Link>
              </>
            ) : (
              <p className="mt-3 text-[14px] leading-relaxed text-white/80">
                {t('pOwn.nothingWaitingTheNextOrder', 'Nothing waiting. The next order will appear here.')}
              </p>
            )}
          </section>

          {/* payment mix — the endpoint added for this card */}
          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOwn.paymentMix', 'Payment mix')}</p>
              <p className="text-[12px] text-muted">{t('pOwn.settledcountSettled', { defaultValue: '{{settledCount}} settled', settledCount })}</p>
            </div>

            {mix.length === 0 ? (
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                {t('pOwn.noSettledOrderTodaySo', 'No settled order today, so there is no mix to draw.')}
              </p>
            ) : (
              <>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full">
                  {mix.map((m) => (
                    <div
                      key={m.method}
                      style={{ width: `${(m.amount / mixTotal) * 100}%`, background: METHOD_TONE[m.method] ?? '#B9B0A0' }}
                    />
                  ))}
                </div>
                <div className="mt-2.5 flex flex-col gap-1.5">
                  {mix.map((m) => (
                    <div key={m.method} className="flex items-center justify-between text-[12px]">
                      <span className="flex items-center gap-1.5 text-muted">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: METHOD_TONE[m.method] ?? '#B9B0A0' }}
                        />
                        {method(m.method)}
                      </span>
                      <span className="tabular-nums text-ink">
                        <b className="font-semibold">{m.count}</b>
                        <span className="ml-2 text-muted">{formatCurrency(m.amount)}</span>
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* stock */}
          <section className="overflow-hidden rounded-tile border border-rule bg-tile">
            <div className="flex items-baseline justify-between border-b border-rule px-4 py-2.5">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOwn.stock', 'Stock')}</p>
              <p className="text-[12px] text-muted">{t('pOwn.vLines', { defaultValue: '{{v}} lines', v: stock?.lines ?? 0 })}</p>
            </div>

            <div className="p-4">
              <div className="flex h-2 overflow-hidden rounded-full">
                <div style={{ width: `${((stock?.healthy ?? 0) / stockTotal) * 100}%`, background: 'var(--color-action)' }} />
                <div style={{ width: `${((stock?.low ?? 0) / stockTotal) * 100}%`, background: 'var(--color-brass)' }} />
                <div style={{ width: `${((stock?.zero ?? 0) / stockTotal) * 100}%`, background: 'var(--color-accent)' }} />
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-2 text-[12px] text-muted">
                <span><b className="text-ink">{stock?.healthy ?? 0}</b> {t('pOwn.healthy', 'healthy')}</span>
                <span><b className="text-ink">{stock?.low ?? 0}</b> {t('pOwn.low', 'low')}</span>
                <span><b className="text-ink">{stock?.zero ?? 0}</b> {t('pOwn.atZero', 'at zero')}</span>
              </div>

              {stock && stock.zeroLines.length > 0 ? (
                <div className="mt-3 flex flex-col gap-1.5 border-t border-rule pt-3">
                  {stock.zeroLines.map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-[12px]">
                      <span className="truncate text-muted">{m.name}</span>
                      <span className="ml-2 shrink-0 font-semibold tabular-nums text-alert">
                        {m.quantity} / {m.threshold}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 border-t border-rule pt-3 text-[12px] text-muted">{t('pOwn.noMedicineIsOutOf', 'No medicine is out of stock.')}</p>
              )}
            </div>
          </section>
        </div>
      </div>

      <PagingNote kind="orders" loaded={data?.queue.length ?? 0} total={data?.queueTotal ?? 0} hasMore={more} className="text-[12px] text-muted" />
      <p className="text-[12px] text-muted">
        {t('pOwn.todayIsReadFromThis', 'Today is read from this pharmacy\'s orders; the queue is every open order regardless of when it was placed.')}
      </p>
    </div>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone: 'ok' | 'al' | 'wt' }) {
  const map = { ok: 'bg-wash text-action', al: 'bg-accent-wash text-alert', wt: 'bg-canvas text-muted' };
  return <span className={`rounded-full px-2.5 py-1 text-[12px] font-semibold ${map[tone]}`}>{children}</span>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-display text-[16px] leading-none tabular-nums text-ink">{value}</p>
      <p className="mt-1 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-white/75">{label}</p>
      <p className="mt-0.5 truncate text-[14px] font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Th({ children, right, w }: { children: React.ReactNode; right?: boolean; w?: string }) {
  return (
    <th
      style={{ width: w }}
      className={`bg-[#FAF6EE] px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted ${right ? 'text-right' : 'text-left'}`}
    >
      {children}
    </th>
  );
}

function Td({ children, right, muted }: { children: React.ReactNode; right?: boolean; muted?: boolean }) {
  return (
    <td className={`border-t border-[#F3EEE3] px-4 py-2.5 ${right ? 'text-right' : ''} ${muted ? 'text-[14px] text-muted' : ''}`}>
      {children}
    </td>
  );
}
