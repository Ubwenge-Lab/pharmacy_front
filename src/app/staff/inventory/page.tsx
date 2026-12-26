'use client';

import { uiLang } from '@/lib/tr';
import { formatKigaliMonthYear } from '@/lib/time';
import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useStaffPermissions } from '@/hooks/useStaffPermissions';
import PageHeader from '@/components/shell/PageHeader';
import toast from 'react-hot-toast';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import api, { unwrapData } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';
import { useTranslation } from 'react-i18next';

/**
 * Staff inventory: the same table, drawer and footer as the pharmacy inventory.
 *
 * What differs is permission. A cashier reads the shelf and opens the detail
 * drawer but cannot change anything; a pharmacist with EDIT_MEDICATION can adjust
 * stock, reorder level and price from the drawer and open the full edit form;
 * ADD_MEDICATION gates the add button. Batch and expiry are read-only because
 * the update endpoint does not accept them.
 */

interface Medication {
  id: string;
  name: string;
  chemicalName?: string | null;
  category?: string | null;
  description?: string | null;
  manufacturer?: string | null;
  price: number;
  quantity: number;
  lowStockThreshold: number;
  batchNumber?: string | null;
  expiryDate?: string | null;
  requiresPrescription?: boolean;
}

interface Draft {
  quantity: string;
  lowStockThreshold: string;
  price: string;
}

const stateOf = (med: Medication) =>
  med.quantity <= 0 ? 'out' : med.quantity <= (med.lowStockThreshold ?? 10) ? 'low' : 'healthy';

const STATE_STYLE: Record<string, string> = {
  healthy: 'bg-wash text-action',
  low: 'bg-amber-wash text-amber',
  out: 'bg-accent-wash text-alert',
};
const STATE_LABEL: Record<string, string> = { healthy: 'Healthy', low: 'Low', out: 'Out' };

const label = 'text-[12px] font-semibold uppercase tracking-[0.14em] text-muted';
const field = 'mt-1 min-h-[44px] w-full rounded-control border border-rule bg-tile px-2 py-1.5 text-[14px] tabular-nums text-ink focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 sm:min-h-9';

export default function StaffInventoryPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { can } = useStaffPermissions();
  const canEdit = user?.role !== 'CASHIER' && can('EDIT_MEDICATION');
  const canAdd = user?.role !== 'CASHIER' && can('ADD_MEDICATION');

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'healthy' | 'low' | 'out'>('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get('/medications/pharmacy/my-medications', { signal });
    return { medications: unwrapData<Medication>(res.data) };
  }, []);
  const { data, loading, error, refetch } = useFetch(load, []);
  const medications = data?.medications;

  const counts = useMemo(() => {
    const result = { all: 0, healthy: 0, low: 0, out: 0 };
    (medications ?? []).forEach((med) => {
      result.all += 1;
      result[stateOf(med)] += 1;
    });
    return result;
  }, [medications]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (medications ?? [])
      .filter((med) => (filter === 'all' ? true : stateOf(med) === filter))
      .filter((med) => (query ? [med.name, med.category, med.chemicalName].some((v) => v?.toLowerCase().includes(query)) : true))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [medications, filter, search]);

  const active = (medications ?? []).find((med) => med.id === activeId) ?? null;
  const maxStock = (medications ?? []).reduce((max, med) => Math.max(max, med.quantity), 1);

  const openRow = (med: Medication) => {
    setActiveId(med.id);
    setDraft({ quantity: String(med.quantity), lowStockThreshold: String(med.lowStockThreshold ?? 10), price: String(med.price) });
  };
  const closeDrawer = () => { setActiveId(null); setDraft(null); };

  const dirty =
    canEdit && !!active && !!draft &&
    (draft.quantity !== String(active.quantity) ||
      draft.lowStockThreshold !== String(active.lowStockThreshold ?? 10) ||
      draft.price !== String(active.price));

  const save = async () => {
    if (!active || !draft) return;
    setSaving(true);
    try {
      await api.put(`/medications/${active.id}`, {
        quantity: Number(draft.quantity),
        lowStockThreshold: Number(draft.lowStockThreshold),
        price: Number(draft.price),
      });
      toast.success(t('sPos.nameUpdated', { defaultValue: '{{name}} updated', name: active.name }));
      await refetch();
      closeDrawer();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns: Column<Medication>[] = [
    {
      key: 'name',
      header: t('sPos.medicine', 'Medicine'),
      sortValue: (med) => med.name,
      cell: (med) => (
        <span className="block">
          <span className="block text-[14px] font-semibold text-ink">{med.name}</span>
          <span className="block text-[12px] text-muted">
            {[med.chemicalName ?? med.category ?? t('sPos.uncategorised', 'Uncategorised'), med.requiresPrescription ? 'Rx' : null].filter(Boolean).join(' - ')}
          </span>
        </span>
      ),
    },
    {
      key: 'stock',
      header: t('sPos.stock', 'Stock'),
      width: '150px',
      sortValue: (med) => med.quantity,
      cell: (med) => {
        const state = stateOf(med);
        const pct = Math.min(100, Math.round((med.quantity / maxStock) * 100));
        return (
          <span className="block">
            <span className="block text-[12px] font-semibold tabular-nums text-ink">{med.quantity}</span>
            <span className="mt-1 block h-1 w-[74px] overflow-hidden rounded-full bg-wash">
              <span
                className="block h-full rounded-full"
                style={{ width: `${Math.max(pct, 4)}%`, background: state === 'out' ? 'var(--color-accent)' : state === 'low' ? 'var(--color-amber)' : 'var(--color-action)' }}
              />
            </span>
          </span>
        );
      },
    },
    {
      key: 'reorder',
      header: t('sPos.reorder', 'Reorder'),
      width: '84px',
      numeric: true,
      sortValue: (med) => med.lowStockThreshold ?? 10,
      cell: (med) => <span className="text-[12px] tabular-nums text-muted">{med.lowStockThreshold ?? 10}</span>,
    },
    {
      key: 'price',
      header: t('sPos.priceRwf', 'Price (RWF)'),
      width: '104px',
      numeric: true,
      sortValue: (med) => med.price,
      cell: (med) => <span className="text-[12px] tabular-nums text-ink">{Number(med.price).toLocaleString()}</span>,
    },
    {
      key: 'state',
      header: t('sPos.state', 'State'),
      width: '86px',
      numeric: true,
      sortValue: (med) => stateOf(med),
      cell: (med) => {
        const state = stateOf(med);
        return <span className={`inline-block rounded-full px-2 py-0.5 text-[12px] font-semibold ${STATE_STYLE[state]}`}>{STATE_LABEL[state]}</span>;
      },
    },
  ];

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('sPos.inventoryDidNotLoad', 'Inventory did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 min-h-[44px] rounded-control border border-rule px-3 py-1.5 text-[14px] font-semibold text-action sm:min-h-0">
          {t('sPos.tryAgain', 'Try again')}
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[600px] flex-col lg:h-[calc(100vh-104px)]">
      <div className="pb-3">
        <PageHeader
          eyebrow={t('sPos.staffStock', 'Staff - stock')}
          title={t('sPos.inventory', 'Inventory')}
          lede={t('sPos.everyLineOnThisBranch', 'Every line on this branch\'s shelf, with what needs attention first.')}
          facts={[
            { label: t('sPos.lines', 'Lines'), value: String(counts.all) },
            { label: t('sPos.healthy', 'Healthy'), value: String(counts.healthy) },
            { label: t('sPos.low', 'Low'), value: String(counts.low) },
            { label: t('sPos.out', 'Out'), value: String(counts.out) },
          ]}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative">
                <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t('sPos.searchMedicine', 'Search medicine')}
                  aria-label={t('sPos.searchMedicine', 'Search medicine')}
                  className="min-h-[44px] w-[200px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[14px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 sm:min-h-9"
                />
              </label>
              {canAdd && (
                <Link href="/staff/inventory/add" className="inline-flex min-h-[44px] items-center rounded-control bg-action px-3 py-1.5 text-[14px] font-semibold text-white transition-colors duration-100 hover:bg-action-press sm:min-h-9">
                  {t('sPos.addMedicine', '+ Add medicine')}
                </Link>
              )}
            </div>
          }
        />
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-rule px-3 py-2">
            {([
              ['all', `All ${counts.all}`],
              ['healthy', `Healthy ${counts.healthy}`],
              ['low', `Low ${counts.low}`],
              ['out', `Out ${counts.out}`],
            ] as const).map(([key, text]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`min-h-[44px] rounded-full border px-3 text-[12px] transition-colors duration-100 sm:min-h-0 sm:px-2.5 sm:py-1 ${
                  filter === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:text-ink'
                }`}
              >
                {text}
              </button>
            ))}
          </div>

          <DataTable
            columns={columns}
            rows={visible}
            rowKey={(med) => med.id}
            loading={loading}
            onRowClick={openRow}
            activeKey={activeId ?? undefined}
            emptyTitle={filter === 'all' ? t('sPos.noMedicinesOnThisBranch', 'No medicines on this branch.') : t('sPos.nothingInThisState', 'Nothing in this state.')}
            emptyBody={canAdd ? t('sPos.addAMedicineOrClear', 'Add a medicine, or clear the filter to see the whole catalogue.') : t('sPos.clearTheFilterToSee', 'Clear the filter to see the whole catalogue.')}
            footer={
              <div className="flex items-center justify-between text-[12px] text-muted">
                <span>{canEdit ? t('sPos.clickAnyRowToAdjust', 'Click any row to adjust stock, reorder level and price.') : t('sPos.clickAnyRowToSee', 'Click any row to see its details.')}</span>
                <span>{t('sPos.endOfMedicinesLengthOf', { defaultValue: 'End of medicines - {{length}} of {{all}}', length: visible.length, all: counts.all })}</span>
              </div>
            }
          />
        </div>

        {active && draft && (
          <SlideOver
            open
            onClose={closeDrawer}
            label={canEdit ? t('sPos.editing', 'Editing') : t('sPos.medicine', 'Medicine')}
            title={active.name}
            subtitle={[active.chemicalName ?? active.category ?? t('sPos.uncategorised', 'Uncategorised'), active.requiresPrescription ? t('sPos.prescriptionOnly', 'Prescription only') : null].filter(Boolean).join(' - ')}
            dirty={dirty}
            footer={
              canEdit ? (
                <div className="flex gap-2">
                  <button onClick={closeDrawer} className="min-h-[44px] flex-1 rounded-control border border-rule px-3 py-1.5 text-[14px] font-semibold text-action transition-colors duration-100 hover:bg-canvas sm:min-h-0">
                    {t('sPos.cancel', 'Cancel')}
                  </button>
                  <button onClick={save} disabled={!dirty || saving} className="min-h-[44px] flex-1 rounded-control bg-action px-3 py-1.5 text-[14px] font-semibold text-white transition-colors duration-100 hover:bg-action-press disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0">
                    {saving ? t('sPos.saving', 'Saving...') : t('sPos.saveChanges', 'Save changes')}
                  </button>
                </div>
              ) : (
                <button onClick={closeDrawer} className="min-h-[44px] w-full rounded-control border border-rule px-3 py-1.5 text-[14px] font-semibold text-action transition-colors duration-100 hover:bg-canvas sm:min-h-0">
                  {t('sPos.close', 'Close')}
                </button>
              )
            }
          >
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className={label}>{t('sPos.state', 'State')}</p>
                  <p className="mt-1"><span className={`inline-block rounded-full px-2 py-0.5 text-[12px] font-semibold ${STATE_STYLE[stateOf(active)]}`}>{STATE_LABEL[stateOf(active)]}</span></p>
                </div>
                <div>
                  <p className={label}>{t('sPos.shelfValue', 'Shelf value')}</p>
                  <p className="mt-1 text-[14px] font-semibold tabular-nums text-ink">{formatCurrency(Number(active.price) * active.quantity)}</p>
                </div>
              </div>

              {canEdit ? (
                <>
                  <div>
                    <label htmlFor="inv-qty" className={label}>{t('sPos.stockOnHand', 'Stock on hand')}</label>
                    <input id="inv-qty" value={draft.quantity} onChange={(e) => setDraft({ ...draft, quantity: e.target.value.replace(/[^0-9]/g, '') })} inputMode="numeric" className={field} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="inv-reorder" className={label}>{t('sPos.reorderAt', 'Reorder at')}</label>
                      <input id="inv-reorder" value={draft.lowStockThreshold} onChange={(e) => setDraft({ ...draft, lowStockThreshold: e.target.value.replace(/[^0-9]/g, '') })} inputMode="numeric" className={field} />
                    </div>
                    <div>
                      <label htmlFor="inv-price" className={label}>{t('sPos.priceRwf', 'Price (RWF)')}</label>
                      <input id="inv-price" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value.replace(/[^0-9.]/g, '') })} inputMode="decimal" className={field} />
                    </div>
                  </div>
                  <Link href={`/staff/inventory/${active.id}`} className="inline-flex min-h-[44px] items-center text-[12px] font-semibold text-action underline-offset-2 hover:underline sm:min-h-0">
                    {t('sPos.openTheFullEditForm', 'Open the full edit form')}
                  </Link>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <div><p className={label}>{t('sPos.stockOnHand', 'Stock on hand')}</p><p className="mt-1 text-[14px] tabular-nums text-ink">{active.quantity}</p></div>
                  <div><p className={label}>{t('sPos.reorderAt', 'Reorder at')}</p><p className="mt-1 text-[14px] tabular-nums text-ink">{active.lowStockThreshold ?? 10}</p></div>
                  <div><p className={label}>{t('sPos.priceRwf', 'Price (RWF)')}</p><p className="mt-1 text-[14px] tabular-nums text-ink">{Number(active.price).toLocaleString()}</p></div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 border-t border-rule pt-3">
                <div><p className={label}>{t('sPos.category', 'Category')}</p><p className="mt-1 text-[14px] text-ink">{active.category ?? t('sPos.notRecorded', 'Not recorded')}</p></div>
                <div><p className={label}>{t('sPos.prescription', 'Prescription')}</p><p className="mt-1 text-[14px] text-ink">{active.requiresPrescription ? t('sPos.required', 'Required') : t('sPos.notRequired', 'Not required')}</p></div>
                <div><p className={label}>{t('sPos.batch', 'Batch')}</p><p className="mt-1 text-[14px] text-ink">{active.batchNumber ?? t('sPos.notRecorded', 'Not recorded')}</p></div>
                <div>
                  <p className={label}>{t('sPos.expires', 'Expires')}</p>
                  <p className="mt-1 text-[14px] text-ink">{active.expiryDate ? formatKigaliMonthYear(active.expiryDate, uiLang()) : t('sPos.notRecorded', 'Not recorded')}</p>
                </div>
              </div>
              {active.description && <p className="border-t border-rule pt-3 text-[12px] leading-relaxed text-muted">{active.description}</p>}
            </div>
          </SlideOver>
        )}
      </div>
    </div>
  );
}
