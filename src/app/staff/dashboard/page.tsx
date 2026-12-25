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
import { Button, EmptyState, Skeleton } from '@/components/ui';
import { paymentMethodLabel } from '@/lib/paymentLabel';
import { useFetch } from '@/hooks/useFetch';
import { fetchStaffProfile } from '@/services/staffProfile';
import HelpTourCard from '@/components/help/HelpTourCard';
import { cleanOrders, humanize, normalizeAttendance, normalizeStaffProfile } from '@/lib/dashboardSafe';
import { statusLabel } from '@/lib/statusLabels';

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



const minutesSince = (iso?: string) =>
  iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)) : 0;

const ageLabel = (mins: number) =>
  mins < 60 ? `${mins}m` : mins < 2880 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;

const shortRef = (o: { orderNumber?: string | null; id: string }) =>
  (o.orderNumber ?? o.id ?? '').replace(/[^A-Za-z0-9]/g, '').slice(-4).toUpperCase();

export default function StaffDashboardPage() {
  const { t } = useTranslation();
  const human = (value?: string | null) => statusLabel(t, value);
  const method = (m?: string | null) => (paymentMethodLabel(m, t) || t('sPos.noMethodRecorded', 'No method recorded'));
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async (signal: AbortSignal) => {
    const [att, orders, prof] = await Promise.all([
      api.get('/attendance/my-current', { signal }).catch(() => ({ data: null })),
      // newest first, 200 per page; follow X-Next-Cursor (up to 2000 orders) so the queue is not cut at the first page
      fetchAllPages<OrderRow>(api, '/orders/pharmacy-orders', { maxPages: AGGREGATE_MAX_PAGES, signal }),
      fetchStaffProfile<StaffProfile>().catch(() => null),
    ]);
    return {
      attendance: normalizeAttendance(att.data) as Attendance | null,
      orders: cleanOrders<OrderRow>(orders.items),
      more: orders.hasMore,
      total: orders.total,
      profile: normalizeStaffProfile(prof) as StaffProfile | null,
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
  const greeting = hour < 12 ? t('sMore.goodMorning', 'Good morning,') : hour < 17 ? t('sMore.goodAfternoon', 'Good afternoon,') : t('sMore.goodEvening', 'Good evening,');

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
        <p className="text-[14px] font-semibold text-ink">{t('sPos.theCounterViewDidNot', 'The counter view did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <Button variant="secondary" className="mt-3" onClick={refetch}>{t('sPos.tryAgain', 'Try again')}</Button>
      </div>
    );
  }

  if (loading) {
    // same grid and heights as the loaded page: nothing moves when the data arrives
    return (
      <div className="flex flex-col gap-3" role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">{t('sPos.loadingTheCounterView', 'Loading the counter view')}</span>
        <div className="space-y-2 pb-1"><Skeleton className="h-3 w-28 animate-pulse" /><Skeleton className="h-8 w-64" /></div>
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 flex h-[196px] flex-col gap-3 rounded-tile border border-rule bg-tile p-5 lg:col-span-7">
            <Skeleton className="h-3 w-40" /><Skeleton className="h-8 w-60" /><Skeleton className="h-4 w-3/4" /><Skeleton className="mt-auto h-7 w-2/3" />
          </div>
          <div className="col-span-12 flex h-[196px] flex-col gap-3 rounded-tile border border-rule bg-tile p-5 lg:col-span-5">
            <Skeleton className="h-3 w-32" /><Skeleton className="h-10 w-28" /><Skeleton className="mt-auto h-8 w-full" />
          </div>
        </div>
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-12 rounded-tile border border-rule bg-tile p-4 lg:col-span-7">
            <Skeleton className="h-3 w-24" />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="mt-4 flex items-center justify-between gap-3"><div className="flex-1 space-y-2"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-1/3" /></div><Skeleton className="h-4 w-16" /></div>
            ))}
          </div>
          <div className="col-span-12 flex flex-col gap-3 lg:col-span-5"><Skeleton className="h-[210px] rounded-tile" /><Skeleton className="h-[130px] rounded-tile" /></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <HelpTourCard role="staff" />
      <PageHeader
        eyebrow={t('sPos.staffCounter', 'Staff · counter')}
        title={t('sPos.todayAtTheCounter', 'Today at the counter')}
        lede={t('sPos.whatIsWaitingOnYou', 'What is waiting on you, and what has already moved.')}
      />
      <PagingNote kind="orders" loaded={data?.orders.length ?? 0} total={data?.total ?? 0} hasMore={more} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-control border border-rule px-2.5 py-1.5 text-[12px] text-muted">{branchName}</span>
          <Link
            href="/staff/orders"
            className="ev-fill inline-flex min-h-11 items-center gap-1.5 rounded-control border border-transparent bg-action px-4 text-[14px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
          >
            {t('sPos.openQueue', 'Open queue')} <ArrowRightIcon className="h-3.5 w-3.5" aria-hidden />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-3">
        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-7">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
            {pharmacyName && !branchName.toLowerCase().includes(pharmacyName.toLowerCase())
              ? `${pharmacyName} · ${branchName}`
              : branchName}
          </p>
          <h2 className="mt-2 font-display text-[30px] leading-[1.15] tracking-[-0.02em] text-ink">
            {greeting} <span className="italic">{firstName}.</span>
          </h2>
          <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-muted">
            {queue.length > 0
              ? t(
                  `sMore.${queue.length === 1 && !more ? 'waitingOne' : 'waitingMany'}${oldest ? 'Oldest' : ''}`,
                  { count: queueN, age: oldest ? ageLabel(oldestMinutes) : '' },
                )
              : t('sPos.nothingIsWaitingTheQueue', 'Nothing is waiting. The queue is clear.')}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-rule pt-3">
            <Chip tone="ok">{t('sPos.queuenToDispense', { defaultValue: '{{queueN}} to dispense', queueN })}</Chip>
            <Chip tone={onShift ? 'ok' : 'wt'}>{onShift ? t('sPos.onShift', 'On shift') : t('sPos.notClockedIn', 'Not clocked in')}</Chip>
            <Chip tone="wt">{t('sPos.countlabelHandledToday', { defaultValue: '{{countLabel}} handled today', countLabel: countLabel(handledToday, more) })}</Chip>
            {oldestMinutes >= 30 && <Chip tone="al">{t('sPos.oldestAgelabel', { defaultValue: 'oldest {{ageLabel}}', ageLabel: ageLabel(oldestMinutes) })}</Chip>}
          </div>
        </section>

        <section className="col-span-12 rounded-tile border border-rule bg-tile p-5 lg:col-span-5">
          <div className="flex items-start justify-between">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.handledToday', 'Handled today')}</p>
            <span className="rounded-full bg-wash px-2 py-0.5 text-[12px] font-semibold text-action">{t('sPos.queuenOpen', { defaultValue: '{{queueN}} open', queueN })}</span>
          </div>
          <div className="mt-2 flex items-end justify-between gap-4">
            <div>
              <p className="font-display text-[36px] leading-none tracking-[-0.02em] tabular-nums text-ink">{countLabel(handledToday, more)}</p>
              <p className="mt-1 text-[12px] text-muted">{t('sPos.ordersSettledToday', 'orders settled today')}</p>
            </div>
            <div className="text-right">
              <p className="font-display text-[22px] leading-none tabular-nums text-ink">
                {oldest ? ageLabel(oldestMinutes) : '—'}
              </p>
              <p className="mt-1 text-[12px] text-muted">{t('sPos.oldestWaiting', 'oldest waiting')}</p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-rule pt-3">
            <Metric label={t('sPos.open', 'Open')} value={queueN} />
            <Metric label={t('sPos.settled', 'Settled')} value={countLabel(handledToday, more)} />
            <Metric label={t('sPos.since', 'Since')} value={onShift && clockedInAt ? clockedInAt : '—'} />
          </div>
        </section>
      </div>

      <div className="grid grid-cols-12 items-start gap-3">
        <section className="col-span-12 overflow-hidden rounded-tile border border-rule bg-tile lg:col-span-7">
          <div className="flex items-baseline justify-between border-b border-rule px-4 py-3">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.toDispense', 'To dispense')}</span>
              <span className="text-[12px] text-muted">
                {t('sPos.queuenOpenFormatcurrencyV', { defaultValue: '{{queueN}} open · {{formatCurrency}}{{v}}', queueN, formatCurrency: formatCurrency(queue.reduce((s, o) => s + Number(o.total ?? 0), 0)), v: more ? '+' : '' })}
              </span>
            </div>
            <Link href="/staff/orders" className="-my-2 flex min-h-11 items-center gap-1 text-[14px] font-semibold text-action">
              {t('sPos.viewAll', 'View all')} <ArrowRightIcon className="h-3 w-3" aria-hidden />
            </Link>
          </div>

          {queue.length === 0 ? (
            <EmptyState
              icon={<ClipboardDocumentListIcon className="h-5 w-5" />}
              title={t('sPos.nothingWaitingAtTheCounter', 'Nothing waiting at the counter.')}
              description={t('sPos.ordersAppearHereAsSoon', 'Orders appear here as soon as a patient checks out, and stay until they are dispensed.')}
              action={<Link href="/staff/orders" className="inline-flex min-h-11 items-center rounded-control border border-rule-strong bg-tile px-4 text-[14px] font-semibold text-action hover:border-action hover:bg-wash">{t('sPos.seeAllOrders', 'See all orders')}</Link>}
            />
          ) : (
            <table className="ev-ticket w-full">
              <thead>
                <tr>
                  <Th w="76px">{t('sPos.ref', 'Ref')}</Th>
                  <Th>{t('sPos.patientPayment', 'Patient & payment')}</Th>
                  <Th w="66px">{t('sPos.age', 'Age')}</Th>
                  <Th right w="104px">{t('sPos.amount', 'Amount')}</Th>
                </tr>
              </thead>
              <tbody>
                {queue.slice(0, 8).map((o) => (
                  <tr key={o.id}>
                    <Td>
                      <span className="whitespace-nowrap font-display text-[14px] text-muted">#{shortRef(o)}</span>
                    </Td>
                    <Td>
                      <span className="block text-[14px] font-semibold text-ink">
                        {[o.patient?.firstName, o.patient?.lastName].filter(Boolean).join(' ') || t('sPos.patientNotAttached', 'Patient not attached')}
                      </span>
                      <span className="block text-[12px] text-muted">
                        {human(o.status)} ·{' '}
                        {o.paymentMethod ? method(o.paymentMethod) : 'no method'}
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
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/75">{t('sPos.nextToDispense', 'Next to dispense')}</p>
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-white/75">{t('sPos.queuenOpen', { defaultValue: '{{queueN}} open', queueN })}</p>
            </div>
            {oldest ? (
              <>
                <p className="mt-2 font-display text-[22px] leading-tight">
                  {[oldest.patient?.firstName, oldest.patient?.lastName].filter(Boolean).join(' ') || t('sPos.patientNotAttached', 'Patient not attached')}
                </p>
                <p className="mt-0.5 text-[14px] text-white/75">
                  #{shortRef(oldest)} ·{' '}
                  {oldest.paymentMethod ? method(oldest.paymentMethod) : 'no method'} ·{' '}
                  {human(oldest.status)}
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3">
                  <Cell label={t('sPos.total', 'Total')} value={formatCurrency(Number(oldest.total ?? 0)).replace(' RWF', '')} />
                  <Cell label={t('sPos.waiting', 'Waiting')} value={ageLabel(oldestMinutes)} />
                  <Cell label={t('sPos.branch', 'Branch')} value={branchName.split(' ')[0]} />
                </div>
                <Link
                  href="/staff/orders"
                  className="mt-3 block min-h-11 rounded-control bg-tile px-3 py-3 text-center text-[14px] font-semibold text-action transition-colors hover:bg-wash"
                >
                  {t('sPos.openOrder', 'Open order')}
                </Link>
              </>
            ) : (
              <p className="mt-3 text-[14px] leading-relaxed text-white/80">
                {t('sPos.nothingWaitingTheNextOrder', 'Nothing waiting. The next order will appear here.')}
              </p>
            )}
          </section>

          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.queueByState', 'Queue by state')}</p>
              <p className="text-[12px] text-muted">{t('sPos.vOrders', { defaultValue: '{{v}} orders', v: data?.total ?? data?.orders?.length ?? 0 })}</p>
            </div>
            {statusSplit.length === 0 ? (
              <p className="mt-2 text-[14px] text-muted">{t('sPos.noOrdersRecorded', 'No orders recorded.')}</p>
            ) : (
              <div className="mt-2.5 flex flex-col gap-1.5">
                {statusSplit.map(([status, count]) => (
                  <div key={status} className="flex items-center justify-between text-[12px]">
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
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.myShift', 'My shift')}</p>
              <span
                className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${
                  onShift ? 'bg-wash text-action' : 'bg-canvas text-muted'
                }`}
              >
                {attendance ? human(attendance.status) : 'not clocked in'}
              </span>
            </div>

            {attendance ? (
              <div className="mt-2.5 flex items-start gap-2 text-[14px] text-muted">
                <ClockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                <p>
                  {t('sPos.clockedInAt', 'Clocked in at')} <b className="font-semibold text-ink">{clockedInAt ?? '—'}</b>
                  {attendance.clockOutTime
                    ? t('sTpl.outAtV', { defaultValue: ', out at {{v}}', v: new Date(attendance.clockOutTime).toLocaleTimeString('en-GB', {
                        hour: '2-digit',
                        minute: '2-digit',
                      }) })
                    : ', still on the floor'}
                  .
                </p>
              </div>
            ) : (
              <p className="mt-2.5 text-[14px] leading-relaxed text-muted">
                {t('sPos.noAttendanceRecordTodayClock', 'No attendance record today. Clock in to start the shift.')}
              </p>
            )}

            <div className="mt-3 flex gap-2 border-t border-rule pt-3">
              <Button className="flex-1" onClick={() => act('in')} disabled={actionLoading || onShift} loading={actionLoading}>
                {t('staff.clockIn')}
              </Button>
              <Button variant="secondary" className="flex-1" onClick={() => act('out')} disabled={actionLoading || !canClockOut}>
                {t('staff.clockOut')}
              </Button>
            </div>
          </section>
        </div>
      </div>

      <p className="text-[12px] text-muted">
        {t('sPos.handledTodayCountsOrdersThat', 'Handled today counts orders that reached a settled state today; it is not a target, and no target is assumed.')}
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
      className={`bg-[#FAF6EE] px-4 py-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted ${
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
      className={`border-t border-[#F3EEE3] px-4 py-2.5 ${right ? 'text-right' : ''} ${muted ? 'text-[14px] text-muted' : ''}`}
    >
      {children}
    </td>
  );
}
