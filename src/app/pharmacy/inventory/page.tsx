// src/app/pharmacy/inventory/page.tsx

'use client';

import { uiLang } from '@/lib/tr';
import { formatKigaliMonthYear } from '@/lib/time';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/shell/PageHeader';
import toast from 'react-hot-toast';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import api, { unwrapData } from '@/lib/api';
import { formatCurrency } from '@/lib/currency';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';
import { Button, Field, Input, SuccessCheck } from '@/components/ui';
import { useTranslation } from 'react-i18next';

/**
 * Inventory — family E1, with E3 as a mode.
 *
 * A row opens the drawer; ticking rows raises the bulk bar and the drawer steps
 * aside. The table is the same component every E screen will use, and the drawer
 * is the same panel — only the columns and the fields change per surface.
 *
 * Edit is wired to PUT /medications/:id. Batch and expiry are shown read-only
 * because the update DTO does not accept them yet; pretending otherwise would
 * be a Save button that silently drops fields.
 */

interface Medication {
  id: string;
  name: string;
  chemicalName?: string | null;
  category?: string | null;
  price: number;
  quantity: number;
  lowStockThreshold: number;
  batchNumber?: string | null;
  expiryDate?: string | null;
  requiresPrescription?: boolean;
  branch?: { name?: string } | null;
}

interface Draft {
  quantity: string;
  lowStockThreshold: string;
  price: string;
}

const stateOf = (med: Medication) =>
  med.quantity <= 0 ? 'out' : med.quantity <= med.lowStockThreshold ? 'low' : 'healthy';

const STATE_STYLE: Record<string, string> = {
  healthy: 'bg-wash text-action',
  low: 'bg-amber-wash text-amber',
  out: 'bg-accent-wash text-alert',
};

const STATE_LABEL: Record<string, string> = { healthy: 'Healthy', low: 'Low', out: 'Out' };

export default function InventoryPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'healthy' | 'low' | 'out'>('all');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedName, setSavedName] = useState<string | null>(null);
  useEffect(() => {
    if (!savedName) return;
    const timer = setTimeout(() => setSavedName(null), 3500);
    return () => clearTimeout(timer);
  }, [savedName]);

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get('/medications/pharmacy/my-medications', { signal });
    return { medications: unwrapData<Medication>(res.data) };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);
  const medications = data?.medications ?? [];

  const counts = useMemo(() => {
    const result = { all: medications.length, healthy: 0, low: 0, out: 0 };
    medications.forEach((med) => {
      result[stateOf(med)] += 1;
    });
    return result;
  }, [medications]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return medications
      .filter((med) => (filter === 'all' ? true : stateOf(med) === filter))
      .filter((med) => (query ? med.name.toLowerCase().includes(query) : true))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [medications, filter, search]);

  const active = medications.find((med) => med.id === activeId) ?? null;

  // Bars are relative to the biggest stock on this branch, not to an absolute
  // ceiling: with a uniform catalogue every bar read as "full", which told the
  // reader nothing.
  const maxStock = medications.reduce((max, med) => Math.max(max, med.quantity), 1);

  const openRow = (med: Medication) => {
    setActiveId(med.id);
    setDraft({
      quantity: String(med.quantity),
      lowStockThreshold: String(med.lowStockThreshold),
      price: String(med.price),
    });
  };

  const dirty =
    !!active &&
    !!draft &&
    (draft.quantity !== String(active.quantity) ||
      draft.lowStockThreshold !== String(active.lowStockThreshold) ||
      draft.price !== String(active.price));

  const draftErrors: Partial<Record<keyof Draft, string>> = {};
  if (draft) {
    if (draft.quantity === '') draftErrors.quantity = 'Enter the units on hand (0 or more).';
    if (draft.lowStockThreshold === '') draftErrors.lowStockThreshold = 'Enter a reorder level.';
    if (draft.price === '' || Number.isNaN(Number(draft.price))) draftErrors.price = 'Enter a price.';
  }

  const closeDrawer = () => {
    setActiveId(null);
    setDraft(null);
  };

  const save = async () => {
    if (!active || !draft) return;
    setSaving(true);
    try {
      await api.put(`/medications/${active.id}`, {
        quantity: Number(draft.quantity),
        lowStockThreshold: Number(draft.lowStockThreshold),
        price: Number(draft.price),
      });
      toast.success(t('pOwn.nameUpdated', { defaultValue: '{{name}} updated', name: active.name }));
      setSavedName(active.name);
      await refetch();
      closeDrawer();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const step = (delta: number) => {
    if (!draft) return;
    const next = Math.max(0, Number(draft.quantity || 0) + delta);
    setDraft({ ...draft, quantity: String(next) });
  };

  const exportCsv = () => {
    const rows = selected.size > 0 ? visible.filter((med) => selected.has(med.id)) : visible;
    const header = 'name,category,stock,reorder,price,batch,expiry';
    const body = rows
      .map((med) =>
        [med.name, med.category ?? '', med.quantity, med.lowStockThreshold, med.price, med.batchNumber ?? '', med.expiryDate ?? '']
          .map((value) => `"${String(value).replace(/"/g, '""')}"`)
          .join(','),
      )
      .join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'inventory.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const columns: Column<Medication>[] = [
    {
      key: 'name',
      header: t('pOwn.medicine', 'Medicine'),
      sortValue: (med) => med.name,
      cell: (med) => (
        <span className="block">
          <span className="block text-[14px] font-semibold text-ink">{med.name}</span>
          <span className="block text-[12px] text-muted">
            {[med.chemicalName ?? med.category ?? t('pOwn.uncategorised', 'Uncategorised'), med.requiresPrescription ? 'Rx' : null]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </span>
      ),
    },
    {
      key: 'stock',
      header: t('pOwn.stock', 'Stock'),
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
                style={{
                  width: `${Math.max(pct, 4)}%`,
                  background: state === 'out' ? 'var(--color-accent)' : state === 'low' ? 'var(--color-amber)' : 'var(--color-action)',
                }}
              />
            </span>
          </span>
        );
      },
    },
    {
      key: 'reorder',
      header: t('pOwn.reorder', 'Reorder'),
      width: '84px',
      numeric: true,
      sortValue: (med) => med.lowStockThreshold,
      cell: (med) => <span className="text-[12px] tabular-nums text-muted">{med.lowStockThreshold}</span>,
    },
    {
      key: 'price',
      header: t('pOwn.priceRwf', 'Price (RWF)'),
      width: '104px',
      numeric: true,
      sortValue: (med) => med.price,
      cell: (med) => <span className="text-[12px] tabular-nums text-ink">{Number(med.price).toLocaleString()}</span>,
    },
    {
      key: 'state',
      header: t('pOwn.state', 'State'),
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
        <p className="text-[14px] font-semibold text-ink">{t('pOwn.inventoryDidNotLoad', 'Inventory did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <Button variant="secondary" className="mt-3" onClick={refetch}>{t('pOwn.tryAgain', 'Try again')}</Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[600px] flex-col lg:h-[calc(100vh-104px)]">
      <div className="pb-3">
        <PageHeader
          eyebrow={t('pOwn.pharmacyStock', 'Pharmacy · stock')}
          title={t('pOwn.inventory', 'Inventory')}
          lede={t('pOwn.everyLineOnThisBranch', 'Every line on this branch\'s shelf, with what needs attention first.')}
          facts={[
            { label: t('pOwn.lines', 'Lines'), value: String(counts.all) },
            { label: t('pOwn.healthy2', 'Healthy'), value: String(counts.healthy) },
            { label: t('pOwn.low2', 'Low'), value: String(counts.low) },
            { label: t('pOwn.out', 'Out'), value: String(counts.out) },
          ]}
          actions={<>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative block w-full sm:w-auto">
            <span className="sr-only">{t('pOwn.searchMedicines', 'Search medicines')}</span>
            <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('pOwn.searchMedicine', 'Search medicine…')}
              className="min-h-11 w-full rounded-control border border-rule-strong bg-tile py-2 pl-9 pr-3 text-[14px] text-ink placeholder:text-muted focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)] sm:w-[220px]"
            />
          </label>
          <Button variant="secondary" onClick={exportCsv}>{t('pOwn.export', 'Export')}</Button>
          <Link href="/pharmacy/inventory/add" className="ev-fill inline-flex min-h-11 items-center rounded-control border border-transparent bg-action px-4 text-[14px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
            {t('pOwn.addMedicine', '+ Add medicine')}
          </Link>
        </div>
          </>}
        />
      </div>

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-rule px-3 py-2" data-allow-scroll>
            {([
              ['all', `All ${counts.all}`],
              ['healthy', `Healthy ${counts.healthy}`],
              ['low', `Low ${counts.low}`],
              ['out', `Out ${counts.out}`],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                aria-pressed={filter === key}
                className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[14px] transition-colors duration-150 ${
                  filter === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:border-action hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
            <span role="status" aria-live="polite" className="ml-auto flex min-h-11 shrink-0 items-center gap-2 pl-3 text-[14px] font-semibold text-action-press">
              {savedName && (<><SuccessCheck size={18} /><span className="max-w-[200px] truncate">{t('pOwn.stockSavedSavedname', { defaultValue: 'Stock saved: {{savedName}}', savedName })}</span></>)}
            </span>
          </div>

          {selected.size > 0 && (
            <div className="flex items-center gap-2 border-b border-rule bg-wash px-3 py-1 text-[14px] text-action">
              <b>{t('pOwn.sizeSelected', { defaultValue: '{{size}} selected', size: selected.size })}</b>
              <Button size="sm" variant="secondary" onClick={exportCsv}>{t('pOwn.export', 'Export')}</Button>
              <Button
                size="sm"
                variant="quiet"
                className="ml-auto"
                onClick={() => {
                  setSelected(new Set());
                  setActiveId(null);
                }}
              >
                {t('pOwn.clearSelection', 'Clear selection')}
              </Button>
            </div>
          )}

          <DataTable
            columns={columns}
            rows={visible}
            rowKey={(med) => med.id}
            loading={loading}
            selectable
            selected={selected}
            onSelect={(next) => {
              setSelected(next);
              if (next.size > 0) {
                setActiveId(null);
                setDraft(null);
              }
            }}
            onRowClick={openRow}
            activeKey={activeId ?? undefined}
            emptyTitle={filter === 'all' ? t('pOwn.noMedicinesOnThisBranch', 'No medicines on this branch.') : t('pOwn.nothingInThisState', 'Nothing in this state.')}
            emptyBody={t('pOwn.addAMedicineOrClear', 'Add a medicine, or clear the filter to see the whole catalogue.')}
            footer={
              <div className="flex items-center justify-between text-[12px] text-muted">
                <span>{t('pOwn.clickAnyRowToEdit', 'Click any row to edit stock and batch details; tick checkboxes for bulk actions.')}</span>
                <span>
                  {t('pOwn.showingLengthOfLength2', { defaultValue: 'Showing {{length}} of {{length2}}', length: visible.length, length2: medications.length })}
                </span>
              </div>
            }
          />
        </div>

        {active && draft && (
          <SlideOver
            open
            onClose={closeDrawer}
            label={t('pOwn.editing', 'Editing')}
            title={active.name}
            subtitle={[active.chemicalName ?? active.category ?? t('pOwn.uncategorised', 'Uncategorised'), active.branch?.name].filter(Boolean).join(' · ')}
            dirty={dirty}
            footer={
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={closeDrawer}>{t('pOwn.cancel', 'Cancel')}</Button>
                <Button className="flex-1" onClick={save} disabled={!dirty || saving || Object.keys(draftErrors).length > 0} loading={saving}>
                  {saving ? t('pOwn.saving', 'Saving…') : t('pOwn.saveChanges', 'Save changes')}
                </Button>
              </div>
            }
          >
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="inv-qty" className="text-sm font-semibold text-ink">{t('pOwn.stockOnHand', 'Stock on hand')}</label>
                <p id="inv-qty-hint" className="text-[14px] text-muted">{t('pOwn.unitsOnTheShelf', 'Units on the shelf')}</p>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="inv-qty"
                    value={draft.quantity}
                    onChange={(event) => setDraft({ ...draft, quantity: event.target.value.replace(/[^0-9]/g, '') })}
                    inputMode="numeric"
                    aria-describedby={draftErrors.quantity ? 'inv-qty-hint inv-qty-error' : 'inv-qty-hint'}
                    aria-invalid={draftErrors.quantity ? true : undefined}
                    className="tabular-nums"
                  />
                  <Button size="sm" variant="secondary" aria-label={t('pOwn.removeOne', 'Remove one')} onClick={() => step(-1)}>−1</Button>
                  <Button size="sm" variant="secondary" aria-label={t('pOwn.addTen', 'Add ten')} onClick={() => step(10)}>+10</Button>
                </div>
                {draftErrors.quantity && <p id="inv-qty-error" role="alert" className="text-[14px] font-medium text-alert">{draftErrors.quantity}</p>}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Field id="inv-reorder" label={t('pOwn.reorderAt', 'Reorder at')} hint={t('pOwn.units2', 'Units')} error={draftErrors.lowStockThreshold}>
                  <Input
                    value={draft.lowStockThreshold}
                    onChange={(event) => setDraft({ ...draft, lowStockThreshold: event.target.value.replace(/[^0-9]/g, '') })}
                    inputMode="numeric"
                    className="tabular-nums"
                  />
                </Field>
                <Field id="inv-price" label={t('pOwn.priceRwf', 'Price (RWF)')} hint={t('pOwn.perUnit', 'Per unit')} error={draftErrors.price}>
                  <Input
                    value={draft.price}
                    onChange={(event) => setDraft({ ...draft, price: event.target.value.replace(/[^0-9.]/g, '') })}
                    inputMode="decimal"
                    className="tabular-nums"
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-rule pt-3">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOwn.batch', 'Batch')}</p>
                  <p className="mt-1 text-[14px] text-ink">{active.batchNumber ?? t('pOwn.notRecorded', 'Not recorded')}</p>
                </div>
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOwn.expires', 'Expires')}</p>
                  <p className="mt-1 text-[14px] text-ink">
                    {active.expiryDate ? formatKigaliMonthYear(active.expiryDate, uiLang()) : t('pOwn.notRecorded', 'Not recorded')}
                  </p>
                </div>
              </div>

              <p className="border-t border-rule pt-3 text-[12px] leading-relaxed text-muted">
                {t('pOwn.batchAndExpiryAreRead', 'Batch and expiry are read-only here: the update endpoint does not accept them yet. Stock, reorder level and price save straight to the branch.')}
              </p>

              <p className="text-[12px] text-muted">
                {t('pOwn.currentValueOnTheShelf', 'Current value on the shelf:')}{' '}
                <b className="text-ink">{formatCurrency(Number(active.price) * active.quantity)}</b>
              </p>
            </div>
          </SlideOver>
        )}
      </div>
    </div>
  );
}
