// src/app/pharmacy/branches/page.tsx

'use client';

import { uiLang } from '@/lib/tr';
import { formatKigaliDate } from '@/lib/time';
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import api, { unwrapData } from '@/lib/api';
import { fetchAllPages, countLabel, AGGREGATE_MAX_PAGES } from '@/lib/paging';
import PagingNote from '@/components/shared/PagingNote';
import { formatCurrency } from '@/lib/currency';
import { useFetch } from '@/hooks/useFetch';
import SlideOver from '@/components/overlay/SlideOver';
import PageHeader from '@/components/shell/PageHeader';
import { Button, EmptyState, Skeleton, Tag } from '@/components/ui';
import { useTranslation } from 'react-i18next';

/**
 * Branch management.
 *
 * Cards per branch, a live comparison table, a coverage map, and a detail panel.
 * Every figure is derived from what the API returns:
 *   /branches/my-branches  -> identity, manager, status
 *   /branches/:id          -> monthlyRevenue, staff[], medicationCount
 *   /orders/pharmacy-orders-> today's takings, dispensed, waiting, per branch
 *   /medications/...       -> low and out-of-stock lines, per branch
 *
 * "On shift" is not aggregated by branch anywhere in the API, so the panel lists
 * the branch's staff and does not claim who is currently clocked in.
 */

interface Branch {
  id: string;
  name: string;
  address?: string | null;
  phone?: string | null;
  branchStatus?: string | null;
  isActive?: boolean;
  createdAt?: string;
  latitude?: number;
  longitude?: number;
  manager?: { email?: string; firstName?: string; lastName?: string } | null;
  branchManagerEmail?: string | null;
}

interface BranchDetail extends Branch {
  monthlyRevenue?: number;
  medicationCount?: number;
  staff?: Array<{ id: string; firstName?: string; lastName?: string; role?: string }>;
}

interface Order {
  id: string;
  status: string;
  total?: number;
  branchId?: string | null;
  createdAt?: string;
}

interface Medication {
  id: string;
  branchId: string;
  quantity: number;
  lowStockThreshold: number;
}

const OPEN = ['PENDING', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'READY_FOR_CHECKOUT', 'OUT_FOR_DELIVERY'];
const SETTLED = ['COMPLETED', 'DELIVERED'];

const statusOf = (branch: Branch) => (branch.branchStatus ?? (branch.isActive ? 'APPROVED' : 'INACTIVE')).toUpperCase();

export default function BranchManagementPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    const [branchesRes, ordersRes, medsRes] = await Promise.all([
      api.get('/branches/my-branches', { signal }),
      // newest first, 200 per page; follow X-Next-Cursor (up to 2000 orders) so waiting counts are not cut at the first page
      fetchAllPages<Order>(api, '/orders/pharmacy-orders', { maxPages: AGGREGATE_MAX_PAGES, signal }),
      api.get('/medications/pharmacy/my-medications', { signal }),
    ]);
    const branches = unwrapData<Branch>(branchesRes.data);
    const details = await Promise.all(
      branches.map((branch) => api.get<BranchDetail>(`/branches/${branch.id}`, { signal }).then((res) => res.data).catch(() => null)),
    );
    return {
      branches: branches.map((branch, index) => ({ ...branch, ...(details[index] ?? {}) })) as BranchDetail[],
      orders: ordersRes.items,
      ordersMore: ordersRes.hasMore,
      ordersTotal: ordersRes.total,
      medications: unwrapData<Medication>(medsRes.data),
    };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);

  const branches = data?.branches ?? [];
  const orders = data?.orders ?? [];
  const more = data?.ordersMore ?? false;
  const medications = data?.medications ?? [];

  const today = new Date().toISOString().slice(0, 10);

  const stats = useMemo(() => {
    const map = new Map<
      string,
      { takings: number; orders: number; dispensed: number; waiting: number; low: number; out: number }
    >();
    branches.forEach((branch) => map.set(branch.id, { takings: 0, orders: 0, dispensed: 0, waiting: 0, low: 0, out: 0 }));

    orders.forEach((order) => {
      if (!order.branchId) return;
      const row = map.get(order.branchId);
      if (!row) return;
      const isToday = (order.createdAt ?? '').slice(0, 10) === today;
      const amount = Number(order.total ?? 0);
      if (isToday) row.orders += 1;
      if (SETTLED.includes(order.status) && isToday) {
        row.dispensed += 1;
        row.takings += amount;
      }
      if (OPEN.includes(order.status)) row.waiting += 1;
    });

    medications.forEach((med) => {
      const row = map.get(med.branchId);
      if (!row) return;
      if (med.quantity <= 0) row.out += 1;
      else if (med.quantity <= med.lowStockThreshold) row.low += 1;
    });

    return map;
  }, [branches, orders, medications, today]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return branches.filter((branch) => (query ? branch.name.toLowerCase().includes(query) : true));
  }, [branches, search]);

  const active = branches.find((branch) => branch.id === activeId) ?? null;
  const activeStats = active ? stats.get(active.id) : undefined;

  const totals = useMemo(() => {
    let takings = 0;
    let waiting = 0;
    let low = 0;
    stats.forEach((row) => {
      takings += row.takings;
      waiting += row.waiting;
      low += row.low + row.out;
    });
    return { takings, waiting, low };
  }, [stats]);

  // map: normalise latitude/longitude into a 0..100 box
  const points = useMemo(() => {
    const coords = branches.filter((b) => typeof b.latitude === 'number' && typeof b.longitude === 'number');
    if (coords.length === 0) return [];
    const lats = coords.map((b) => Number(b.latitude));
    const lngs = coords.map((b) => Number(b.longitude));
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = maxLat - minLat || 1;
    const spanLng = maxLng - minLng || 1;
    return coords.map((branch) => ({
      id: branch.id,
      name: branch.name,
      x: 12 + ((Number(branch.longitude) - minLng) / spanLng) * 70,
      y: 80 - ((Number(branch.latitude) - minLat) / spanLat) * 60,
    }));
  }, [branches]);

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('pOwn.branchesDidNotLoad', 'Branches did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <Button variant="secondary" className="mt-3" onClick={refetch}>{t('pOwn.tryAgain', 'Try again')}</Button>
      </div>
    );
  }

  return (
    <div className="flex w-full min-h-[640px] gap-3">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        <PageHeader
          eyebrow={t('pOwn.pharmacyBranches2', 'Pharmacy · branches')}
          title={t('pOwn.branchManagement', 'Branch Management')}
          facts={[
            { label: t('pOwn.branches', 'Branches'), value: loading ? '-' : String(branches.length) },
            { label: t('pOwn.approved', 'Approved'), value: loading ? '-' : String(branches.filter((b) => statusOf(b) === 'APPROVED').length) },
            { label: t('pOwn.waitingOrders', 'Waiting orders'), value: loading ? '-' : countLabel(totals.waiting, more) },
            { label: t('pOwn.stockLinesLow', 'Stock lines low'), value: loading ? '-' : String(totals.low) },
          ]}
          actions={
            <>
              <label className="relative block">
                <span className="sr-only">{t('pOwn.searchBranches', 'Search branches')}</span>
                <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t('pOwn.searchBranch', 'Search branch…')}
                  className="min-h-11 w-full rounded-control border border-rule-strong bg-tile py-2 pl-9 pr-3 text-[14px] text-ink placeholder:text-muted focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)] sm:w-[220px]"
                />
              </label>
              <Link
                href="/pharmacy/branches/new"
                className="ev-fill inline-flex min-h-11 items-center rounded-control border border-transparent bg-action px-4 text-[14px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
              >
                {t('pOwn.addBranch2', '+ Add branch')}
              </Link>
            </>
          }
        />

        {/* branch cards */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {loading &&
            [0, 1].map((i) => (
              <div key={i} className="h-[190px] rounded-tile border border-rule bg-tile p-4" role="status" aria-busy="true">
                <span className="sr-only">{t('pOwn.loadingBranch', 'Loading branch')}</span>
                <Skeleton className="h-3 w-24" /><Skeleton className="mt-3 h-5 w-2/3" /><Skeleton className="mt-2 h-3 w-1/2" />
                <div className="mt-5 grid grid-cols-3 gap-3"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div>
              </div>
            ))}

          {!loading && visible.length === 0 && (
            <div className="rounded-tile border border-rule bg-tile md:col-span-2">
              <EmptyState
                title={branches.length === 0 ? t('pOwn.noBranchesYet', 'No branches yet') : t('pOwn.noBranchMatchesThatSearch', 'No branch matches that search')}
                description={branches.length === 0 ? t('pOwn.addYourFirstBranchAnd', 'Add your first branch and invite its manager. It appears here as soon as it is created.') : t('pOwn.checkTheSpellingOrClear', 'Check the spelling or clear the search.')}
                action={
                  branches.length === 0 ? (
                    <Link href="/pharmacy/branches/new" className="ev-fill inline-flex min-h-11 items-center rounded-control border border-transparent bg-action px-4 text-[14px] font-semibold text-white">{t('pOwn.addABranch', 'Add a branch')}</Link>
                  ) : (
                    <Button variant="secondary" onClick={() => setSearch('')}>{t('pOwn.clearSearch', 'Clear search')}</Button>
                  )
                }
              />
            </div>
          )}

          {!loading &&
            visible.map((branch) => {
              const row = stats.get(branch.id);
              return (
                <button
                  key={branch.id}
                  onClick={() => setActiveId(branch.id)}
                  aria-label={t('pOwn.openName', { defaultValue: 'Open {{name}}', name: branch.name })}
                  className={`ev-card ev-card--link p-4 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action ${
                    activeId === branch.id ? '!border-action' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
                      {branch.name.split(' - ').slice(-1)[0] ?? branch.name}
                    </span>
                    <Tag tone={statusOf(branch) === 'APPROVED' ? 'positive' : statusOf(branch) === 'PENDING' ? 'caution' : 'neutral'} className="!text-[12px]">
                      {statusOf(branch).toLowerCase()}
                    </Tag>
                  </div>
                  <p className="mt-1 font-display text-[15px] leading-snug text-ink">{branch.name}</p>
                  <p className="mt-0.5 text-[12px] text-muted">{branch.address ?? t('pOwn.noAddressRecorded', 'No address recorded')}</p>

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-rule pt-2">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('pOwn.takings', 'Takings')}</p>
                      <p className="text-[14px] font-semibold tabular-nums text-ink">{formatCurrency(row?.takings ?? 0)}</p>
                      <p className="text-[12px] text-muted">{t('pOwn.vToday', { defaultValue: '{{v}} today', v: row?.orders ?? 0 })}</p>
                    </div>
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('pOwn.orders', 'Orders')}</p>
                      <p className="text-[14px] font-semibold tabular-nums text-ink">{countLabel(row?.waiting ?? 0, more)}</p>
                      <p className="text-[12px] text-muted">{t('pOwn.waiting', 'waiting')}</p>
                    </div>
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('pOwn.staff', 'Staff')}</p>
                      <p className="text-[14px] font-semibold tabular-nums text-ink">{branch.staff?.length ?? 0}</p>
                      <p className="text-[12px] text-muted">{t('pOwn.onRecord', 'on record')}</p>
                    </div>
                  </div>
                  <p className="mt-2 truncate text-[12px] text-muted">{branch.manager?.email ?? branch.branchManagerEmail ?? t('pOwn.noManager', 'No manager')}</p>
                </button>
              );
            })}
        </div>

        {/* comparison + map */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="font-display text-[14px] text-ink">{t('pOwn.todaySBranchComparison', 'Today\'s branch comparison')}</p>
                <p className="text-[12px] text-muted">{t('pOwn.liveShiftPerformanceAcrossKigali', 'Live shift performance across Kigali locations')}</p>
              </div>
              <span className="rounded-full bg-canvas px-2 py-0.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                {new Date().getHours() < 17 ? t('pOwn.dayShift', 'Day shift') : t('pOwn.eveningShift', 'Evening shift')}
              </span>
            </div>

            <div className="mt-3 overflow-x-auto" data-allow-scroll>
            <table className="w-full">
              <caption className="sr-only">{t('pOwn.todaySFiguresForEach', 'Today\'s figures for each branch')}</caption>
              <thead>
                <tr>
                  <th className="pb-2 text-left text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('pOwn.metric', 'Metric')}</th>
                  {visible.map((branch) => (
                    <th key={branch.id} className="pb-2 text-right text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                      {branch.name.split(' - ').slice(-1)[0]?.replace(' Branch', '') ?? t('pOwn.branch', 'Branch')}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  [t('lfBranches.todaySTakings', 'Today\'s takings'), (row?: { takings: number }) => formatCurrency(row?.takings ?? 0)],
                  [t('lfBranches.ordersPlacedToday', 'Orders placed today'), (row?: { orders: number }) => String(row?.orders ?? 0)],
                  ['Dispensed', (row?: { dispensed: number }) => String(row?.dispensed ?? 0)],
                  [t('lfBranches.waitingToDispense', 'Waiting to dispense'), (row?: { waiting: number }) => countLabel(row?.waiting ?? 0, more)],
                  [t('lfBranches.lowOrOutOfStock', 'Low or out of stock'), (row?: { low: number; out: number }) => String((row?.low ?? 0) + (row?.out ?? 0))],
                  [t('lfBranches.staffOnRecord', 'Staff on record'), (_row: unknown, branch: BranchDetail) => String(branch.staff?.length ?? 0)],
                ].map(([label, read]) => (
                  <tr key={label as string} className="border-t border-rule">
                    <td className="py-2 text-[12px] text-muted">{label as string}</td>
                    {visible.map((branch) => (
                      <td key={branch.id} className="py-2 text-right text-[12px] tabular-nums text-ink">
                        {(read as (row: unknown, branch: BranchDetail) => string)(stats.get(branch.id), branch)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </section>

          <section className="rounded-tile border border-rule bg-tile p-4">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="font-display text-[14px] text-ink">{t('pOwn.coverage', 'Coverage')}</p>
                <p className="text-[12px] text-muted">{t('pOwn.lengthLocations', { defaultValue: '{{length}} locations', length: branches.length })}</p>
              </div>
              <Link href="/pharmacy/map" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action">
                {t('pOwn.openMap', 'Open map')}
              </Link>
            </div>

            <div className="relative mt-3 h-[190px] overflow-hidden rounded-control border border-rule bg-canvas">
              <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden>
                <path d="M0 62 H100" stroke="#E6E1D6" strokeWidth="0.6" />
                <path d="M0 38 H100" stroke="#E6E1D6" strokeWidth="0.6" />
                <path d="M28 0 V100" stroke="#E6E1D6" strokeWidth="0.6" />
                <path d="M64 0 V100" stroke="#E6E1D6" strokeWidth="0.6" />
                <path d="M0 18 C 30 24, 55 16, 100 22" stroke="#EFEADF" strokeWidth="1.4" fill="none" />
                <path d="M0 78 C 26 70, 60 84, 100 74" stroke="#EFEADF" strokeWidth="1.4" fill="none" />
                {points.map((point) => (
                  <circle key={point.id} cx={point.x} cy={point.y} r="2.2" fill="var(--color-action)" stroke="#FFFDF9" strokeWidth="1" />
                ))}
              </svg>
              {points.length === 0 && (
                <p className="absolute inset-0 grid place-items-center px-6 text-center text-[12px] text-muted">
                  {t('pOwn.noCoordinatesRecordedForThese', 'No coordinates recorded for these branches.')}
                </p>
              )}
            </div>

            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-muted">
              {points.map((point) => (
                <span key={point.id} className="truncate">
                  <b className="text-ink">{point.name.split(' - ').slice(-1)[0]?.replace(' Branch', '')}</b> ·{' '}
                  {Number(branches.find((b) => b.id === point.id)?.latitude).toFixed(3)},{' '}
                  {Number(branches.find((b) => b.id === point.id)?.longitude).toFixed(3)}
                </span>
              ))}
            </div>
          </section>
        </div>

        <PagingNote kind="orders" loaded={orders.length} total={data?.ordersTotal ?? orders.length} hasMore={more} className="text-[12px] text-muted" />
        <p className="text-[12px] text-muted">
          {t('pOwn.formatcurrencyTakenTodayCountlabelOrders', { defaultValue: '{{formatCurrency}} taken today · {{countLabel}} orders waiting · {{low}} stock lines low or out.', formatCurrency: formatCurrency(totals.takings), countLabel: countLabel(totals.waiting, more), low: totals.low })}
        </p>
      </div>

      {active && (
        <SlideOver
          open
          onClose={() => setActiveId(null)}
          label={t('pOwn.branchDetails', 'Branch details')}
          title={active.name}
          subtitle={active.address ?? undefined}
          footer={
            <div className="flex flex-col gap-2">
              <Link
                href={`/pharmacy/branches/${active.id}`}
                className="ev-fill inline-flex min-h-11 items-center justify-center rounded-control border border-transparent bg-action px-3 text-center text-[14px] font-semibold text-white"
              >
                {t('pOwn.openFullBranchPage', 'Open full branch page')}
              </Link>
              <Link
                href="/pharmacy/map"
                className="inline-flex min-h-11 items-center justify-center rounded-control border border-rule-strong bg-tile px-3 text-center text-[14px] font-semibold text-action hover:border-action hover:bg-wash"
              >
                {t('pOwn.viewOnBranchMap', 'View on branch map')}
              </Link>
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('pOwn.state', 'State')} value={statusOf(active).toLowerCase()} badge />
              <Field label={t('pOwn.phone', 'Phone')} value={active.phone ?? '—'} />
              <Field label={t('pOwn.manager', 'Manager')} value={active.manager?.email ?? active.branchManagerEmail ?? t('pOwn.unassigned', 'Unassigned')} />
              <Field
                label={t('pOwn.opened', 'Opened')}
                value={active.createdAt ? formatKigaliDate(active.createdAt, uiLang()) : '—'}
              />
            </div>

            <div className="border-t border-rule pt-3">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOwn.coordinates', 'Coordinates')}</p>
              <p className="mt-1 text-[12px] tabular-nums text-ink">
                {active.latitude !== undefined ? Number(active.latitude).toFixed(3) : '—'}, {active.longitude !== undefined ? Number(active.longitude).toFixed(3) : '—'}
              </p>
            </div>

            <div className="border-t border-rule pt-3">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOwn.staffOnRecord', 'Staff on record')}</p>
              {active.staff && active.staff.length > 0 ? (
                <div className="mt-1 flex flex-col gap-1">
                  {active.staff.map((person) => (
                    <div key={person.id} className="flex items-baseline justify-between gap-2 text-[12px]">
                      <span className="truncate text-ink">
                        {[person.firstName, person.lastName].filter(Boolean).join(' ') || t('pOwn.staffMember', 'Staff member')}
                      </span>
                      <span className="shrink-0 text-muted">{person.role ? person.role.toLowerCase() : '—'}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-[12px] text-muted">{t('pOwn.noStaffRecordedOnThis', 'No staff recorded on this branch.')}</p>
              )}
              <p className="mt-2 text-[12px] leading-snug text-muted">
                {t('pOwn.whoIsCurrentlyClockedIn', 'Who is currently clocked in is recorded per person, not aggregated by branch - so this lists the roster, not the shift.')}
              </p>
            </div>
          </div>
        </SlideOver>
      )}
    </div>
  );
}

function Field({ label, value, badge }: { label: string; value: string; badge?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      {badge ? (
        <p className="mt-0.5">
          <span className={`inline-block rounded-full px-2 py-0.5 text-[12px] font-semibold ${value === 'approved' ? 'bg-wash text-action' : 'bg-canvas text-muted'}`}>
            {value}
          </span>
        </p>
      ) : (
        <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">{value}</p>
      )}
    </div>
  );
}
