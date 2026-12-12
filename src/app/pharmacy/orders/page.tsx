'use client';

import { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api, { unwrapData } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { useFetch } from '@/hooks/useFetch';
import { Button, EmptyState, Input, Kpi, Panel, Pagination, Table, Tabs, Tag, Td, Th, Tr } from '@/components/ui';
import { MagnifyingGlassIcon, ShoppingBagIcon } from '@heroicons/react/24/outline';

/**
 * Orders across every branch.
 *
 * Corrections to how this list behaved:
 *
 *  1. The row read `patientName` and `staffName`, which the API never returns -
 *     every customer showed a dash. It now reads the real `patient` / `staff`.
 *  2. The status tabs covered six of the statuses, so DELIVERED and CANCELLED
 *     orders counted in "All" but were reachable from no tab.
 *  3. Eight columns repeated what the row already said: "Handled by" was empty on
 *     every order, "Actions" duplicated the clickable row, and the date had a
 *     column of its own. Five columns now, with the date under the order number
 *     and the handler under the customer - where it belongs.
 *
 * Pending sorts first; within a status, newest first. The whole row opens the order.
 */

interface OrderRow {
  id: string;
  orderNumber?: string | null;
  branchId?: string | null;
  status: string;
  total?: number | null;
  createdAt?: string | null;
  type?: string | null;
  patient?: { firstName?: string; lastName?: string; phone?: string } | null;
  staff?: { firstName?: string; lastName?: string } | null;
}

interface Branch {
  id: string;
  name?: string;
}

const PAGE_SIZE = 20;

const FLOW_RANK: Record<string, number> = {
  PENDING: 0,
  ACCEPTED: 1,
  PREPARING: 2,
  READY_FOR_PICKUP: 3,
  READY_FOR_CHECKOUT: 3,
  OUT_FOR_DELIVERY: 4,
  DELIVERED: 5,
  COMPLETED: 6,
  CANCELLED: 7,
  REJECTED: 7,
};

const statusLabel = (s: string) => s.replace(/_/g, ' ').toLowerCase();

function statusTone(s: string): 'neutral' | 'positive' | 'alert' | 'action' {
  if (s === 'PENDING') return 'action';
  if (s === 'COMPLETED' || s === 'DELIVERED') return 'positive';
  if (s === 'CANCELLED' || s === 'REJECTED') return 'alert';
  return 'neutral';
}

const patientName = (o: OrderRow) => {
  const name = [o.patient?.firstName, o.patient?.lastName].filter(Boolean).join(' ');
  return name || 'Walk-in / unknown';
};

const staffName = (o: OrderRow) => [o.staff?.firstName, o.staff?.lastName].filter(Boolean).join(' ') || null;

export default function PharmacyOrdersPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [tab, setTab] = useState('ALL');
  const [search, setSearch] = useState('');
  const [branch, setBranch] = useState('');
  const [page, setPage] = useState(1);

  const fetchOrdersData = useCallback(async (signal: AbortSignal) => {
    const [ordRes, brRes] = await Promise.all([
      api.get('/orders/pharmacy-orders', { signal }),
      api.get('/branches/my-branches', { signal }),
    ]);
    return {
      orders: unwrapData<OrderRow>(ordRes.data),
      branches: unwrapData<Branch>(brRes.data),
    };
  }, []);

  const { data, loading, error } = useFetch<{ orders: OrderRow[]; branches: Branch[] }>(fetchOrdersData, []);

  const orders = data?.orders ?? [];
  const branches = data?.branches ?? [];

  const branchName = useMemo(() => {
    const map = new Map(branches.map((b) => [b.id, b.name ?? 'unnamed branch']));
    return (o: OrderRow) => (o.branchId ? map.get(o.branchId) ?? 'branch not in your list' : 'no branch recorded');
  }, [branches]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const o of orders) c[o.status] = (c[o.status] ?? 0) + 1;
    return c;
  }, [orders]);

  const tabs = useMemo(() => {
    const known = ['PENDING', 'ACCEPTED', 'READY_FOR_PICKUP', 'OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED'];
    const rest = Object.keys(counts).filter((s) => !known.includes(s));
    return [
      { id: 'ALL', label: `All (${orders.length})` },
      ...known.filter((s) => counts[s] > 0).map((s) => ({ id: s, label: `${statusLabel(s)} (${counts[s]})` })),
      ...rest.map((s) => ({ id: s, label: `${statusLabel(s)} (${counts[s]})` })),
    ];
  }, [counts, orders.length]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = orders.filter((o) => {
      if (tab !== 'ALL' && o.status !== tab) return false;
      if (branch && o.branchId !== branch) return false;
      if (!q) return true;
      return [o.orderNumber, o.id, patientName(o), o.patient?.phone, staffName(o), branchName(o)]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
    return [...rows].sort((a, b) => {
      const rank = (FLOW_RANK[a.status] ?? 9) - (FLOW_RANK[b.status] ?? 9);
      if (rank !== 0) return rank;
      return new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();
    });
  }, [orders, tab, branch, search, branchName]);

  const pageRows = visible.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pending = (counts.PENDING ?? 0) + (counts.ACCEPTED ?? 0) + (counts.PREPARING ?? 0);
  const ready =
    (counts.READY_FOR_PICKUP ?? 0) + (counts.OUT_FOR_DELIVERY ?? 0) + (counts.READY_FOR_CHECKOUT ?? 0);
  const completed = (counts.COMPLETED ?? 0) + (counts.DELIVERED ?? 0);
  const cancelled = (counts.CANCELLED ?? 0) + (counts.REJECTED ?? 0);
  const revenue = orders
    .filter((o) => o.status === 'COMPLETED' || o.status === 'DELIVERED')
    .reduce((sum, o) => sum + Number(o.total ?? 0), 0);

  if (error) {
    return (
      <Panel>
        <div className="p-4">
          <p className="text-[12px] text-alert">{t('errors.failedToLoadOrders', 'Could not load orders.')}</p>
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-3">
      {/* The topbar already names the section; the toolbar carries state instead of repeating it. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11.5px] text-muted">
          <span className="font-semibold text-ink">{visible.length}</span>{' '}
          {visible.length === 1 ? 'order' : 'orders'}
          {pending > 0 && (
            <>
              {' · '}
              <span className="font-semibold text-accent">{pending}</span> waiting on you
            </>
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <MagnifyingGlassIcon
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={t('pharmacyOwner.searchOrders', 'Order number, customer, phone')}
              aria-label="Search orders"
              className="h-9 w-[240px] pl-8 text-[12px]"
            />
          </div>
          {branches.length > 1 && (
            <select
              value={branch}
              onChange={(e) => {
                setBranch(e.target.value);
                setPage(1);
              }}
              aria-label={t('pharmacyOwner.allBranches', 'Branches')}
              className="h-9 rounded-control border border-rule-strong bg-tile px-2 text-[12px] text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
            >
              <option value="">{t('pharmacyOwner.allBranches', 'All branches')}</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Kpi
          label="Waiting on you"
          value={String(pending)}
          context="pending, accepted or preparing"
          tone={pending > 0 ? 'alert' : 'default'}
        />
        <Kpi label="Ready" value={String(ready)} context="for pickup or delivery" />
        <Kpi label="Completed + delivered" value={String(completed)} context={`${cancelled} cancelled`} />
        <Kpi
          label="Revenue, completed"
          value={formatCurrency(revenue)}
          context="all time, completed + delivered"
        />
      </div>

      <Tabs
        items={tabs}
        value={tab}
        onChange={(id) => {
          setTab(id);
          setPage(1);
        }}
      />

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="space-y-1.5 p-3">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-9 animate-pulse rounded bg-canvas" />
            ))}
          </div>
        ) : pageRows.length === 0 ? (
          <EmptyState
            icon={<ShoppingBagIcon className="h-7 w-7" aria-hidden />}
            title={search ? 'Nothing matches that search' : 'No orders here'}
            description={
              search
                ? 'Try an order number, a customer name, or a phone number.'
                : tab === 'ALL'
                  ? 'Orders appear here as soon as a customer checks out at one of your branches.'
                  : 'No order currently has this status.'
            }
            action={
              search ? (
                <Button size="sm" variant="secondary" onClick={() => setSearch('')}>
                  Clear search
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Order</Th>
                  <Th>Customer</Th>
                  <Th className="hidden md:table-cell">Branch</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Total</Th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((o) => {
                  const handler = staffName(o);
                  return (
                    <Tr
                      key={o.id}
                      onClick={() => router.push(`/pharmacy/orders/${o.id}`)}
                      className="cursor-pointer"
                    >
                      <Td>
                        <p className="whitespace-nowrap font-mono text-[12px] font-semibold text-ink">
                          {o.orderNumber || `#${o.id.slice(0, 8)}`}
                        </p>
                        <p className="mt-0.5 whitespace-nowrap text-[10px] uppercase tracking-[0.06em] text-muted">
                          {o.type ? o.type.toLowerCase() : 'order'}
                          {o.createdAt && (
                            <>
                              {' · '}
                              {new Date(o.createdAt).toLocaleDateString('en-GB', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </>
                          )}
                        </p>
                      </Td>
                      <Td>
                        <p className="whitespace-nowrap text-[12.5px] text-ink">{patientName(o)}</p>
                        <p className="mt-0.5 whitespace-nowrap text-[10.5px] text-muted">
                          {o.patient?.phone ?? 'no phone recorded'}
                          {handler && <span className="hidden sm:inline"> · served by {handler}</span>}
                        </p>
                      </Td>
                      <Td className="hidden whitespace-nowrap text-[11.5px] text-muted md:table-cell">
                        {branchName(o)}
                      </Td>
                      <Td>
                        <Tag tone={statusTone(o.status)}>{statusLabel(o.status)}</Tag>
                      </Td>
                      <Td className="whitespace-nowrap text-right text-[12px] tabular-nums text-ink">
                        {formatCurrency(o.total)}
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={visible.length} onChange={setPage} />
          </>
        )}
      </Panel>
    </div>
  );
}
