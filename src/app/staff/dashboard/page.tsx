// src/app/staff/dashboard/page.tsx

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/shell/PageHeader';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import {
  ArrowRightIcon,
  ClipboardDocumentListIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import api from '@/lib/api';
import { fetchAllPages, countLabel, AGGREGATE_MAX_PAGES } from '@/lib/paging';
import PagingNote from '@/components/shared/PagingNote';
import { formatCurrency } from '@/lib/currency';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import { fetchStaffProfile } from '@/services/staffProfile';

/**
 * The counter's home.
 *
 * Same five slots as the owner and doctor homes:
 *   greeting · hero · the queue · the order you are about to touch · the split.
 *
 * What is real here:
 *  - the queue is /orders/pharmacy-orders filtered to open states, oldest first;
 *  - "handled today" counts orders that reached a settled state today — the only
 *    honest statement about a shift's output the API can make;
 *  - the shift card reads /attendance/my-current, so it says "not clocked in"
 *    rather than assuming a shift started. Clock in / out stay where they were.
 */

interface Attendance {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'CLOCKED_OUT' | 'COMPLETED' | 'REJECTED';
  clockInTime: string;
  clockOutTime?: string;
  rejectionReason?: string;
}

interface OrderRow {
  id: string;
  orderNumber?: string | null;
  status: string;
  total?: number;
  paymentMethod?: string | null;
  createdAt?: string;
  updatedAt?: string;
  patient?: { firstName?: string; lastName?: string } | null;
}

interface StaffProfile {
  firstName: string;
  lastName: string;
  branch: { name: string; pharmacy: { name: string } };
}

const OPEN = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'READY_FOR_CHECKOUT', 'OUT_FOR_DELIVERY'];
const SETTLED = ['COMPLETED', 'DELIVERED'];

const human = (s: string) => s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const METHOD_LABEL: Record<string, string> = {
  MTN_MOMO: 'Mobile money',
  AIRTEL_MONEY: 'Mobile money (other network)',
  CARD: 'Card',
  CASH: 'Cash',
  INSURANCE: 'Insurance',
};

const minutesSince = (iso?: string) =>
  iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)) : 0;

const ageLabel = (mins: number) =>
  mins < 60 ? `${mins}m` : mins < 2880 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;

const shortRef = (o: { orderNumber?: string | null; id: string }) =>
  (o.orderNumber ?? o.id).replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase();

export default function StaffDashboardPage() {
  const { t } = useTranslation();
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async (signal: AbortSignal) => {
    const [att, orders, prof] = await Promise.all([
      api.get('/attendance/my-current', { signal }).catch(() => ({ data: null })),
      // newest first, 200 per page; follow X-Next-Cursor (up to 2000 orders) so the queue is not cut at the first page
      fetchAllPages<OrderRow>(api, '/orders/pharmacy-orders', { maxPages: AGGREGATE_MAX_PAGES, signal }),
      fetchStaffProfile<StaffProfile>().catch(() => null),
    ]);
    return {
      attendance: (att.data ?? null) as Attendance | null,
      orders: orders.items,
      more: orders.hasMore,
      total: orders.total,
      profile: prof,
    };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);

  const queue = useMemo(() => {
    const rows = (data?.orders ?? []).filter((o) => OPEN.includes(o.status));
    return [...rows].sort((a, b) => new Date(a.createdAt ?? 0).getTime() - new Date(b.createdAt ?? 0).getTime());
  }, [data?.orders]);

  const handledToday = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return (data?.orders ?? []).filter(
      (o) => SETTLED.includes(o.status) && (o.updatedAt ?? o.createdAt ?? '').slice(0, 10) === today,
    ).length;
  }, [data?.orders]);

  const statusSplit = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const o of data?.orders ?? []) counts[o.status] = (counts[o.status] ?? 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4);
  }, [data?.orders]);

  const more = data?.more ?? false;
  const queueN = countLabel(queue.length, more);
  const oldest = queue[0];
  const oldestMinutes = minutesSince(oldest?.createdAt);

  const attendance = data?.attendance;
  const onShift = !!attendance && ['APPROVED', 'PENDING'].includes(attendance.status);
  const canClockOut = attendance?.status === 'APPROVED';
  const clockedInAt = attendance?.clockInTime
    ? new Date(attendance.clockInTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    : null;

  const profile = data?.profile;
  const firstName = profile?.firstName?.trim() || 'there';
  const branchName = profile?.branch?.name ?? 'your branch';
  const pharmacyName = profile?.branch?.pharmacy?.name ?? '';

  const hour = new Date().getHours();
  const partOfDay = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';

  const act = async (kind: 'in' | 'out') => {
    setActionLoading(true);
    try {
      await api.post(kind === 'in' ? '/attendance/clock-in' : '/attendance/clock-out', {});
      toast.success(kind === 'in' ? t('dashboard.clockInRequest') : t('dashboard.clockOutRequest'));
      refetch();
    } catch (e: unknown) {
      toast.error(getErrorMessage(e));
    } finally {
      setActionLoading(false);
    }
  };

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[13px] font-semibold text-ink">The counter view did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 h-[176px] animate-pulse rounded-tile bg-canvas lg:col-span-7" />
          <div className="col-span-12 h-[176px] animate-pulse rounded-tile bg-canvas lg:col-span-5" />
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
      <PageHeader
        eyebrow="Staff · counter"
        title="Today at the counter"
        lede="What is waiting on you, and what has already moved."
      />
      <PagingNote kind="orders" loaded={data?.orders.length ?? 0} total={data?.total ?? 0} hasMore={more} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-control border border-rule px-2.5 py-1.5 text-[11px] text-muted">{branchName}</span>
          <Link
            href="/staff/orders"
            className="flex items-center gap-1 rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white"
          >
            Open queue <ArrowRightIcon className="h-3 w-3" aria-hidden />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-3">
        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-7">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">
            {pharmacyName && !branchName.toLowerCase().includes(pharmacyName.toLowerCase())
              ? `${pharmacyName} · ${branchName}`
              : branchName}
          </p>
          <h2 className="mt-2 font-display text-[30px] leading-[1.15] tracking-[-0.02em] text-ink">
            Good {partOfDay}, <span className="italic">{firstName}.</span>
          </h2>
          <p className="mt-2 max-w-[52ch] text-[12.5px] leading-relaxed text-muted">
            {queue.length > 0
              ? `${queueN} ${queue.length === 1 && !more ? 'order is' : 'orders are'} waiting at the counter${
                  oldest ? `, the oldest for ${ageLabel(oldestMinutes)}` : ''
                }.`
              : 'Nothing is waiting. The queue is clear.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-rule pt-3">
            <Chip tone="ok">{queueN} to dispense</Chip>
            <Chip tone={onShift ? 'ok' : 'wt'}>{onShift ? 'On shift' : 'Not clocked in'}</Chip>
            <Chip tone="wt">{countLabel(handledToday, more)} handled today</Chip>
            {oldestMinutes >= 30 && <Chip tone="al">oldest {ageLabel(oldestMinutes)}</Chip>}
          </div>
        </section>

        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-5">
          <div className="flex items-start justify-between">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">Handled today</p>
            <span className="rounded-full bg-wash px-2 py-0.5 text-[10px] font-semibold text-action">{queueN} open</span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-4">
            <div>
              <p className="font-display text-[36px] leading-none tracking-[-0.02em] tabular-nums text-ink">{countLabel(handledToday, more)}</p>
              <p className="mt-1 text-[11px] text-muted">orders settled today</p>
            </div>
            <div className="text-right">
              <p className="font-display text-[22px] leading-none tabular-nums text-ink">
                {oldest ? ageLabel(oldestMinutes) : '—'}
              </p>
              <p className="mt-1 text-[10px] text-muted">oldest waiting</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-rule pt-3">
            <Metric label="Open" value={queueN} />
            <Metric label="Settled" value={countLabel(handledToday, more)} />
            <Metric label="Since" value={onShift && clockedInAt ? clockedInAt : '—'} />
          </div>
        </section>
      </div>

      <div className="grid grid-cols-12 items-start gap-3">
        <section className="col-span-12 overflow-hidden rounded-tile border border-rule bg-tile lg:col-span-7">
          <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">To dispense</span>
              <span className="text-[11px] text-muted">
                {queueN} open · {formatCurrency(queue.reduce((s, o) => s + Number(o.total ?? 0), 0))}{more ? '+' : ''}
              </span>
            </div>
            <Link href="/staff/orders" className="flex items-center gap-1 text-[11.5px] font-semibold text-action">
              View all <ArrowRightIcon className="h-3 w-3" aria-hidden />
            </Link>
          </div>

          {queue.length === 0 ? (
            <div className="p-8 text-center">
              <ClipboardDocumentListIcon className="mx-auto h-7 w-7 text-muted/60" aria-hidden />
              <p className="mt-2 text-[13px] font-semibold text-ink">Nothing waiting at the counter.</p>
              <p className="mx-auto mt-1 max-w-[40ch] text-[11.5px] leading-relaxed text-muted">
                Orders appear here as soon as a patient checks out, and stay until they are dispensed.
              </p>
            </div>
          ) : (
            <table className="w-full">
              <thead>
                <tr>
                  <Th w="76px">Ref</Th>
                  <Th>Patient &amp; payment</Th>
                  <Th w="66px">Age</Th>
                  <Th right w="104px">Amount</Th>
                </tr>
              </thead>
              <tbody>
                {queue.slice(0, 8).map((o) => (
                  <tr key={o.id}>
                    <Td>
                      <span className="whitespace-nowrap font-display text-[12px] text-muted">#{shortRef(o)}</span>
                    </Td>
                    <Td>
                      <span className="block text-[12px] font-semibold text-ink">
                        {[o.patient?.firstName, o.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached'}
                      </span>
                      <span className="block text-[10.5px] text-muted">
                        {human(o.status)} ·{' '}
                        {o.paymentMethod ? METHOD_LABEL[o.paymentMethod] ?? human(o.paymentMethod) : 'no method'}
                      </span>
                    </Td>
                    <Td muted>
                      <span className="whitespace-nowrap">{ageLabel(minutesSince(o.createdAt))}</span>
                    </Td>
                    <Td right>
                      <span className="tabular-nums">{formatCurrency(Number(o.total ?? 0))}</span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <div className="col-span-12 flex flex-col gap-3 lg:col-span-5">
          <section className="rounded-tile border border-action bg-action p-4 text-white">
            <div className="flex items-center justify-between">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/55">Next to dispense</p>
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-white/55">{queueN} open</p>
            </div>
            {oldest ? (
              <>
                <p className="mt-2 font-display text-[22px] leading-tight">
                  {[oldest.patient?.firstName, oldest.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached'}
                </p>
                <p className="mt-0.5 text-[11.5px] text-white/75">
                  #{shortRef(oldest)} ·{' '}
                  {oldest.paymentMethod ? METHOD_LABEL[oldest.paymentMethod] ?? human(oldest.paymentMethod) : 'no method'} ·{' '}
                  {human(oldest.status)}
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
                  <Cell label="Total" value={formatCurrency(Number(oldest.total ?? 0)).replace(' RWF', '')} />
                  <Cell label="Waiting" value={ageLabel(oldestMinutes)} />
                  <Cell label="Branch" value={branchName.split(' ')[0]} />
                </div>
                <Link
                  href="/staff/orders"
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

          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">Queue by state</p>
              <p className="text-[10.5px] text-muted">{data?.total ?? data?.orders?.length ?? 0} orders</p>
            </div>
            {statusSplit.length === 0 ? (
              <p className="mt-2 text-[11.5px] text-muted">No orders recorded.</p>
            ) : (
              <div className="mt-2.5 flex flex-col gap-1.5">
                {statusSplit.map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between text-[11px]">
                    <span className="text-muted">{human(status)}</span>
                    <span className="tabular-nums text-ink">
                      <b className="font-semibold">{countLabel(count, more)}</b>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-center justify-between">
              <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted">My shift</p>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  onShift ? 'bg-wash text-action' : 'bg-canvas text-muted'
                }`}
              >
                {attendance ? human(attendance.status) : 'not clocked in'}
              </span>
            </div>

            {attendance ? (
              <div className="mt-2.5 flex items-start gap-2 text-[11.5px] text-muted">
                <ClockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <p>
                  Clocked in at <b className="font-semibold text-ink">{clockedInAt ?? '—'}</b>
                  {attendance.clockOutTime
                    ? `, out at ${new Date(attendance.clockOutTime).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : ', still on the floor'}
                  .
                </p>
              </div>
            ) : (
              <p className="mt-2.5 text-[11.5px] leading-relaxed text-muted">
                No attendance record today. Clock in to start the shift.
              </p>
            )}

            <div className="mt-3 flex gap-2 border-t border-rule pt-3">
              <button
                onClick={() => act('in')}
                disabled={actionLoading || onShift}
                className="flex-1 rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white disabled:opacity-40"
              >
                {t('staff.clockIn')}
              </button>
              <button
                onClick={() => act('out')}
                disabled={actionLoading || !canClockOut}
                className="flex-1 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action disabled:opacity-40"
              >
                {t('staff.clockOut')}
              </button>
            </div>
          </section>
        </div>
      </div>

      <p className="text-[10px] text-muted">
        Handled today counts orders that reached a settled state today; it is not a target, and no target is assumed.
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
      className={`bg-[#FAF6EE] px-4 py-2 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted ${
        right ? 'text-right' : 'text-left'
      }`}
    >
      {children}
    </th>
  );
}

function Td({ children, right, muted }: { children: React.ReactNode; right?: boolean; muted?: boolean }) {
  return (
    <td
      className={`border-t border-[#F3EEE3] px-4 py-2.5 ${right ? 'text-right' : ''} ${muted ? 'text-[12px] text-muted' : ''}`}
    >
      {children}
    </td>
  );
}
