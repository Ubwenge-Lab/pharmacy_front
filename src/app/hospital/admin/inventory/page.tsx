'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { unwrapData } from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import { notifyError, notifySuccess } from '@/lib/notify';
import { formatCurrency } from '@/lib/currency';
import PageHeader from '@/components/shell/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Button } from '@/components/ui';
import { Pill, btnGhost, btnPrimary, ListFooter, type PillTone } from '@/components/hospital/portalKit';
import UpdateStockDrawer from '@/components/hospital/UpdateStockDrawer';
import {
  drugDetail,
  drugLabel,
  expiryNote,
  filterStock,
  formatStockDay,
  stockState,
  summarize,
  type HospitalStockItem,
  type StockFilter,
  type StockState,
} from '@/lib/hospitalInventory';
import { useTranslation } from 'react-i18next';

const STATE_TONE: Record<StockState, PillTone> = { ok: 'action', low: 'amber', out: 'accent' };
const STATE_LABEL: Record<StockState, string> = { ok: 'In stock', low: 'Low stock', out: 'Out of stock' };
// i18n-fallback: English defaults, translated through t() where rendered.
const FILTERS: Array<{ key: StockFilter; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'low', label: 'Low stock' },
  { key: 'out', label: 'Out of stock' },
  { key: 'expiring', label: 'Expiring soon' },
];

/**
 * Hospital drug stock, read from GET /hospitals/:id/drug-stock and updated
 * through PATCH /hospitals/:id/drug-stock/:drugId. Quantities, reorder levels
 * and expiry dates are whatever the hospital's own stock rows say; nothing is
 * filled in when the list is empty.
 */
export default function HospitalAdminInventoryPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const [rows, setRows] = useState<HospitalStockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<HospitalStockItem | null>(null);

  const load = useCallback(() => {
    if (!hospitalId) return;
    setLoading(true);
    api.get(`/hospitals/${hospitalId}/drug-stock`)
      .then((res) => {
        const data = unwrapData(res.data);
        setRows(Array.isArray(data) ? (data as HospitalStockItem[]) : []);
        setError('');
      })
      .catch(() => setError(t('hosA.theHospitalStockDidNot', 'The hospital stock did not load.')))
      .finally(() => setLoading(false));
  }, [hospitalId]);

  useEffect(() => { load(); }, [load]);

  const summary = useMemo(() => summarize(rows), [rows]);
  const visible = useMemo(() => filterStock(rows, filter, search), [rows, filter, search]);

  const count = (key: StockFilter) => filterStock(rows, key, '').length;

  const columns: Column<HospitalStockItem>[] = [
    {
      key: 'drug',
      header: t('hosA.drug', 'Drug'),
      sortValue: (r) => drugLabel(r),
      cell: (r) => (
        <span className="block min-w-0 max-w-[18rem] md:max-w-[12rem] xl:max-w-[26rem]">
          <span className="block truncate text-[14px] font-semibold text-ink">{drugLabel(r)}</span>
          <span className="block truncate text-[12px] text-muted">{drugDetail(r) || t('hosA.noGenericNameRecorded', 'No generic name recorded')}</span>
        </span>
      ),
    },
    {
      key: 'quantity',
      header: t('hosA.quantity', 'Quantity'),
      numeric: true,
      width: '110px',
      sortValue: (r) => r.quantity,
      cell: (r) => (
        <span className="block">
          <span className="block font-semibold tabular-nums text-ink">{r.quantity}</span>
          <span className="block text-[12px] tabular-nums text-muted">{t('hosA.reorderAtReorderlevel', { defaultValue: 'reorder at {{reorderLevel}}', reorderLevel: r.reorderLevel })}</span>
        </span>
      ),
    },
    {
      key: 'price',
      header: t('hosA.unitPrice', 'Unit price'),
      numeric: true,
      width: '100px',
      sortValue: (r) => Number(r.unitPrice),
      cell: (r) => <span className="tabular-nums text-ink">{formatCurrency(Number(r.unitPrice))}</span>,
    },
    {
      key: 'expiry',
      header: t('hosA.expiry', 'Expiry'),
      width: '130px',
      sortValue: (r) => r.expiryDate,
      cell: (r) => {
        const note = expiryNote(r.expiryDate);
        return (
          <span className="block">
            <span className="block tabular-nums text-ink">{formatStockDay(r.expiryDate)}</span>
            {note && <span className="block text-[12px] font-medium text-alert">{note}</span>}
          </span>
        );
      },
    },
    {
      key: 'status',
      header: t('hosA.status', 'Status'),
      width: '110px',
      sortValue: (r) => stockState(r),
      cell: (r) => {
        const state = stockState(r);
        return <Pill tone={STATE_TONE[state]}>{t(({ ok: 'status.inStock', low: 'status.lowStock', out: 'status.outOfStock' } as Record<string, string>)[state], STATE_LABEL[state])}</Pill>;
      },
    },
    {
      key: 'updated',
      header: t('hosA.updated', 'Updated'),
      width: '110px',
      hideMdToXl: true,
      sortValue: (r) => r.lastUpdated,
      cell: (r) => <span className="tabular-nums text-muted">{formatStockDay(r.lastUpdated)}</span>,
    },
    {
      key: 'actions',
      header: '',
      width: '92px',
      numeric: true,
      cell: (r) => (
        <button onClick={() => setEditing(r)} className={`${btnGhost} !min-h-[44px] !px-2.5 sm:!min-h-7`}>
          {t('hosA.update', 'Update')}
        </button>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosA.hospitalAdminInventory', 'Hospital admin - inventory')}
        title={t('hosA.inventory', 'Inventory')}
        lede={t('hosA.hospitalDrugStockQuantitiesOn', 'Hospital drug stock: quantities on hand, reorder levels and expiry dates, read from the hospital\'s own stock rows.')}
        facts={[
          { label: t('hosA.itemsTracked', 'Items tracked'), value: loading ? '-' : String(summary.total) },
          { label: t('hosA.unitsOnHand', 'Units on hand'), value: loading ? '-' : String(summary.units) },
          { label: t('hosA.lowOrOutOfStock', 'Low or out of stock'), value: loading ? '-' : String(summary.low + summary.out) },
          { label: t('hosA.expiringWithin30Days', 'Expiring within 30 days'), value: loading ? '-' : String(summary.expiring) },
        ]}
        actions={
          rows.some((r) => stockState(r) !== 'ok') ? (
            <Button variant="secondary" onClick={() => { setFilter('low'); setSearch(''); }}>
              {t('hosA.showLowStock', 'Show low stock')}
            </Button>
          ) : undefined
        }
      />

      {error && (
        <div role="alert" className="flex items-center justify-between rounded-tile border border-rule bg-tile px-4 py-3 text-[14px] text-ink">
          {error}
          <button onClick={load} className={btnGhost}>{t('hosA.tryAgain', 'Try again')}</button>
        </div>
      )}

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-rule px-3 py-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`min-h-[44px] rounded-full border px-3 text-[12px] sm:min-h-0 sm:px-2.5 sm:py-1 ${filter === f.key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:text-ink'}`}
            >
              {t(`hosA.filter_${f.key}`, f.label)} {count(f.key)}
            </button>
          ))}
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('hosA.searchDrugOrGenericName', 'Search drug or generic name')}
            aria-label={t('hosA.searchInventory', 'Search inventory')}
            className="ml-auto min-h-[44px] w-full rounded-control border border-rule bg-tile px-2.5 py-1.5 text-[14px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 sm:min-h-8 sm:w-[220px]"
          />
        </div>
        <div className="overflow-x-auto">
          <DataTable
            columns={columns}
            rows={visible}
            rowKey={(r) => r.drugId}
            loading={loading}
            emptyTitle={rows.length === 0 ? t('hosA.noHospitalStockIsRecorded', 'No hospital stock is recorded yet.') : t('hosA.noStockMatchesThisFilter', 'No stock matches this filter.')}
            emptyBody={
              rows.length === 0
                ? t('hosA.thisHospitalHasNoDrug', 'This hospital has no drug stock rows yet. Once stock is recorded, quantities, reorder levels and expiry dates appear here. Pharmacy stock is managed from the pharmacy inventory page.')
                : t('hosA.clearTheSearchOrPick', 'Clear the search or pick another filter to see the rest of the stock.')
            }
            footer={<ListFooter noun="stock items" shown={visible.length} total={rows.length} />}
          />
        </div>
      </div>

      <UpdateStockDrawer
        open={editing !== null}
        hospitalId={hospitalId}
        item={editing}
        onClose={() => setEditing(null)}
        onSaved={load}
      />
    </div>
  );
}
