// src/app/pharmacy/dashboard/page.tsx

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRightIcon, ClipboardDocumentListIcon } from '@heroicons/react/24/outline';
import api from '@/lib/api';
import { fetchAllPages, countLabel, AGGREGATE_MAX_PAGES } from '@/lib/paging';
import PagingNote from '@/components/shared/PagingNote';
import { formatCurrency } from '@/lib/currency';
import { useFetch } from '@/hooks/useFetch';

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

interface TodayOrder {
  id: string;
  orderNumber: string | null;
  status: string;
  total: number;
  paymentMethod: string | null;
  type?: string;
  createdAt: string;
  branchId: string | null;
  patient: string | null;
}

interface PaymentMixRow {
  method: string;
  count: number;
  amount: number;
}

interface TodayPayload {
  date: string;
  pharmacy: { id: string; name: string; branches: number };
  orders: {
    total: number;
    settled: number;
    waiting: number;
    cancelled: number;
    revenue: number;
    averageBasket: number;
  };
  paymentMix: PaymentMixRow[];
  branches: Array<{ id: string; name: string; orders: number; revenue: number }>;
  stock: {
    lines: number;
    healthy: number;
    zero: number;
    low: number;
    zeroLines: Array<{ id: string; name: string; quantity: number; threshold: number }>;
  };
  recent: TodayOrder[];
}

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

const human = (s: string) => s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const METHOD_LABEL: Record<string, string> = {
  MTN_MOMO: 'Mobile money',
  AIRTEL_MONEY: 'Mobile money (other network)',
  CARD: 'Card',
  CASH: 'Cash',
  INSURANCE: 'Insurance',
  UNRECORDED: 'Not recorded',
};

const METHOD_TONE: Record<string, string> = {
  MTN_MOMO: 'var(--color-action)',
  AIRTEL_MONEY: '#7C9B8B',
  CARD: '#B9B0A0',
  CASH: 'var(--color-accent)',
  INSURANCE: '#C9B37E',
  UNRECORDED: '#D8D2C6',
};

export default function PharmacyDashboardPage() {
  const [period, setPeriod] = useState<'today' | '7d' | '30d'>('today');
  const [branchId, setBranchId] = useState('');

  const fetchAll = useCallback(async (signal: AbortSignal) => {
    const [todayRes, queueRes, dailyRes] = await Promise.all([
      api.get('/pharmacies/dashboard/today', { signal }),
      // newest first, 200 per page; follow X-Next-Cursor (up to 2000 orders) so the queue is not cut at the first page
      fetchAllPages<QueueOrder>(api, '/orders/pharmacy-orders', { maxPages: AGGREGATE_MAX_PAGES, signal }),
      api.get('/pharmacies/dashboard/daily-revenue', { signal }),
    ]);
    return {
      today: todayRes.data as TodayPayload,
      queue: queueRes.items,
      queueMore: queueRes.hasMore,
      queueTotal: queueRes.total,
      daily: dailyRes.data as DailyRevenue,
    };
  }, []);

  const { data, loading, error, refetch } = useFetch(fetchAll, []);

  useEffect(() => {
    // keep the tab title honest about the window
    document.title = `Dashboard · ${data?.today.pharmacy.name ?? 'Pharmacy'}`;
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
        label: d.label ?? (d.date ? new Date(d.date).toLocaleDateString('en-GB', { weekday: 'short' }) : ''),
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
    period === 'today' ? 'RWF · settled today' : period === '7d' ? 'RWF · last 7 days' : 'RWF · last 30 days';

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
        <p className="text-[13px] font-semibold text-ink">The dashboard did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button
          onClick={refetch}
          className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action"
        >
          Try again
        </button>
      </div>
    );
  }

  if (loading || !today) {
    return (
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 h-[186px] animate-pulse rounded-tile bg-canvas lg:col-span-7" />
          <div className="col-span-12 h-[186px] animate-pulse rounded-tile bg-canvas lg:col-span-5" />
        </div>
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 h-[320px] animate-pulse rounded-tile bg-canvas lg:col-span-7" />
          <div className="col-span-12 h-[320px] animate-pulse rounded-tile bg-canvas lg:col-span-5" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">

      {/* ── header ──────────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[20px] tracking-[-0.02em] text-ink">Dashboard</h1>

        <div className="flex flex-wrap items-center gap-2">
          {branches.length > 1 && (
            <label className="relative">
              <span className="sr-only">Branch</span>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="appearance-none rounded-control border border-rule bg-tile py-1.5 pl-3 pr-7 text-[11.5px] text-ink"
              >
                <option value="">All branches</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </label>
          )}
          <Link
            href="/pharmacy/orders"
            className="flex items-center gap-1 rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white"
          >
            Open queue <ArrowRightIcon className="h-3 w-3" aria-hidden />
          </Link>
        </div>
      </div>

      <div className="flex gap-4 border-b border-rule">
        {([
          ['today', 'Today'],
          ['7d', '7 days'],
          ['30d', '30 days'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setPeriod(id)}
            className={`-mb-px border-b-2 pb-2 text-[11.5px] ${
              period === id ? 'border-action font-semibold text-ink' : 'border-transparent text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── row 1: greeting + hero ──────────────────────────────────────────── */}
      <div className="grid grid-cols-12 gap-3">
        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-7">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            {new Date().getHours() < 17 ? 'Day shift' : 'Evening shift'} · {today.pharmacy.name}
          </p>
          <h2 className="mt-2 font-display text-[30px] leading-[1.15] tracking-[-0.02em] text-ink">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}.
          </h2>
          <p className="mt-2 max-w-[52ch] text-[12.5px] leading-relaxed text-muted">
            {queue.length > 0
              ? `${queueN} ${queue.length === 1 && !more ? 'order is' : 'orders are'} waiting to be dispensed`
              : 'Nothing is waiting to be dispensed'}
            {stock && stock.zero > 0 ? `, and ${stock.zero} ${stock.zero === 1 ? 'medicine is' : 'medicines are'} at zero.` : '.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-rule pt-3">
            <Chip tone="ok">{queueN} to dispense</Chip>
            {stock && stock.zero > 0 && <Chip tone="al">{stock.zero} at zero</Chip>}
            {stock && stock.low > 0 && <Chip tone="wt">{stock.low} low</Chip>}
            <Chip tone="wt">{settledCount} settled today</Chip>
            {cancelledCount > 0 && <Chip tone="wt">{cancelledCount} cancelled</Chip>}
          </div>
        </section>

        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
              {period === 'today' ? "Today's takings" : period === '7d' ? 'Last 7 days' : 'Last 30 days'}
            </p>
            <span className="rounded-full bg-wash px-2 py-0.5 text-[10px] font-semibold text-action">
              {waitingCount} {period === 'today' ? 'waiting today' : 'open'}
            </span>
          </div>

          <div className="mt-2 flex items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-display text-[36px] leading-none tracking-[-0.02em] tabular-nums text-ink">
                {formatCurrency(heroValue).replace(' RWF', '')}
              </p>
              <p className="mt-1 text-[11px] text-muted">{heroCaption}</p>
            </div>
            <div className="flex h-14 flex-1 items-end justify-end gap-1">
              {week.every((d) => d.value === 0) ? (
                <p className="text-right text-[10px] leading-snug text-muted">
                  No revenue
                  <br />
                  in this window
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
            <Metric label="Settled" value={String(settledCount)} />
            <Metric label="Avg basket" value={formatCurrency(today.orders.averageBasket).replace(' RWF', '')} />
            <Metric label="Waiting" value={waitingCount} />
          </div>
        </section>
      </div>

      {/* ── row 2: queue + right column ─────────────────────────────────────── */}
      <div className="grid grid-cols-12 items-start gap-3">
        <section className="col-span-12 overflow-hidden rounded-tile border border-rule bg-tile lg:col-span-7">
          <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">To dispense</span>
              <span className="text-[11px] text-muted">
                {queueN} open · {formatCurrency(queue.reduce((s, o) => s + Number(o.total ?? 0), 0))}{more ? '+' : ''}
              </span>
            </div>
            <Link href="/pharmacy/orders" className="flex items-center gap-1 text-[11.5px] font-semibold text-action">
              View all <ArrowRightIcon className="h-3 w-3" aria-hidden />
            </Link>
          </div>

          {queue.length === 0 ? (
            <div className="p-8 text-center">
              <ClipboardDocumentListIcon className="mx-auto h-7 w-7 text-muted/60" aria-hidden />
              <p className="mt-2 text-[13px] font-semibold text-ink">Nothing waiting.</p>
              <p className="mx-auto mt-1 max-w-[40ch] text-[11.5px] leading-relaxed text-muted">
                Orders appear here the moment a patient checks out, and stay until they are dispensed.
              </p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr>
                  <Th w="76px">Ref</Th>
                  <Th>Customer &amp; payment</Th>
                  <Th w="70px">Age</Th>
                  <Th right w="104px">Amount</Th>
                </tr>
              </thead>
              <tbody>
                {queue.slice(0, 8).map((o) => {
                  const name =
                    [o.patient?.firstName, o.patient?.lastName].filter(Boolean).join(' ') ||
                    (o.orderNumber ? `Order ${o.orderNumber}` : 'Patient not attached');
                  return (
                    <tr key={o.id}>
                      <Td>
                        <span className="whitespace-nowrap font-display text-[12px] text-muted">#{shortRef(o)}</span>
                      </Td>
                      <Td>
                        <span className="block text-[12px] font-semibold text-ink">{name}</span>
                        <span className="block text-[10.5px] text-muted">
                          {human(o.status)} · {o.paymentMethod ? METHOD_LABEL[o.paymentMethod] ?? human(o.paymentMethod) : 'no method'}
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
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/55">Next to dispense</p>
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/55">
                {queueN} open
              </p>
            </div>

            {nextUp ? (
              <>
                <p className="mt-2 font-display text-[22px] leading-tight">
                  {[nextUp.patient?.firstName, nextUp.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached'}
                </p>
                <p className="mt-0.5 text-[11.5px] text-white/75">
                  #{shortRef(nextUp)} ·{' '}
                  {nextUp.paymentMethod ? METHOD_LABEL[nextUp.paymentMethod] ?? human(nextUp.paymentMethod) : 'no method'} ·{' '}
                  {human(nextUp.status)}
                </p>

                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
                  <Cell label="Total" value={formatCurrency(Number(nextUp.total ?? 0)).replace(' RWF', '')} />
                  <Cell label="Age" value={age(nextUp.createdAt)} />
                  <Cell label="Branch" value={branches.find((b) => b.id === nextUp.branchId)?.name.split(' ')[0] ?? '—'} />
                </div>

                <Link
                  href="/pharmacy/orders"
                  className="mt-3 block rounded-control bg-tile px-3 py-2 text-center text-[12px] font-semibold text-action"
                >
                  Open order
                </Link>
              </>
            ) : (
              <p className="mt-3 text-[12.5px] leading-relaxed text-white/80">
                Nothing waiting. The next order will appear here.
              </p>
            )}
          </section>

          {/* payment mix — the endpoint added for this card */}
          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">Payment mix</p>
              <p className="text-[10.5px] text-muted">{settledCount} settled</p>
            </div>

            {mix.length === 0 ? (
              <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
                No settled order today, so there is no mix to draw.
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
                    <div key={m.method} className="flex items-center justify-between text-[11px]">
                      <span className="flex items-center gap-1.5 text-muted">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ background: METHOD_TONE[m.method] ?? '#B9B0A0' }}
                        />
                        {METHOD_LABEL[m.method] ?? human(m.method)}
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
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">Stock</p>
              <p className="text-[10.5px] text-muted">{stock?.lines ?? 0} lines</p>
            </div>

            <div className="p-4">
              <div className="flex h-2 overflow-hidden rounded-full">
                <div style={{ width: `${((stock?.healthy ?? 0) / stockTotal) * 100}%`, background: 'var(--color-action)' }} />
                <div style={{ width: `${((stock?.low ?? 0) / stockTotal) * 100}%`, background: '#C9B37E' }} />
                <div style={{ width: `${((stock?.zero ?? 0) / stockTotal) * 100}%`, background: 'var(--color-accent)' }} />
              </div>
              <div className="mt-2 flex flex-wrap justify-between gap-2 text-[10.5px] text-muted">
                <span><b className="text-ink">{stock?.healthy ?? 0}</b> healthy</span>
                <span><b className="text-ink">{stock?.low ?? 0}</b> low</span>
                <span><b className="text-ink">{stock?.zero ?? 0}</b> at zero</span>
              </div>

              {stock && stock.zeroLines.length > 0 ? (
                <div className="mt-3 flex flex-col gap-1.5 border-t border-rule pt-3">
                  {stock.zeroLines.map((m) => (
                    <div key={m.id} className="flex items-center justify-between text-[11px]">
                      <span className="truncate text-muted">{m.name}</span>
                      <span className="ml-2 shrink-0 font-semibold tabular-nums text-accent">
                        {m.quantity} / {m.threshold}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 border-t border-rule pt-3 text-[11px] text-muted">No medicine is out of stock.</p>
              )}
            </div>
          </section>
        </div>
      </div>

      <PagingNote kind="orders" loaded={data?.queue.length ?? 0} total={data?.queueTotal ?? 0} hasMore={more} className="text-[10.5px] text-muted" />
      <p className="text-[10px] text-muted">
        Today is read from this pharmacy&apos;s orders; the queue is every open order regardless of when it was placed.
      </p>
    </div>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone: 'ok' | 'al' | 'wt' }) {
  const map = { ok: 'bg-wash text-action', al: 'bg-accent-wash text-accent', wt: 'bg-canvas text-muted' };
  return <span className={`rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${map[tone]}`}>{children}</span>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate font-display text-[16px] leading-none tabular-nums text-ink">{value}</p>
      <p className="mt-1 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
    </div>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-white/50">{label}</p>
      <p className="mt-0.5 truncate text-[12px] font-semibold tabular-nums">{value}</p>
    </div>
  );
}

function Th({ children, right, w }: { children: React.ReactNode; right?: boolean; w?: string }) {
  return (
    <th
      style={{ width: w }}
      className={`bg-[#FAF6EE] px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted ${right ? 'text-right' : 'text-left'}`}
    >
      {children}
    </th>
  );
}

function Td({ children, right, muted }: { children: React.ReactNode; right?: boolean; muted?: boolean }) {
  return (
    <td className={`border-t border-[#F3EEE3] px-4 py-2.5 ${right ? 'text-right' : ''} ${muted ? 'text-[12px] text-muted' : ''}`}>
      {children}
    </td>
  );
}
