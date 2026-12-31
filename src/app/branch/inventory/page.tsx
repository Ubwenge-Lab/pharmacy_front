'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api, { unwrapData } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import { FDA_CATEGORIES } from '@/lib/constants';
import PageHeader from '@/components/shell/PageHeader';
import { Button, EmptyState, Panel, Skeleton, SkeletonRows, Table, Tag, Td, Th, Tr } from '@/components/ui';

interface Medication {
  id: string;
  name: string;
  category: string;
  price: number;
  quantity: number;
  lowStockThreshold: number;
  requiresPrescription: boolean;
  status?: string;
}

export default function BranchInventoryPage() {
  const { t }  = useTranslation();
  const router = useRouter();
  const [search, setSearch]  = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'high'>('all');

  const fetchMedications = useCallback(async (signal: AbortSignal) => {
  const res = await api.get('/medications/pharmacy/my-medications', { signal });
  return unwrapData<Medication>(res.data);
  }, []);

  const { data, loading, error } = useFetch<Medication[]>(fetchMedications, []);
  useEffect(() => { if (error) toast.error(t('errors.failedToLoadInventory', 'Could not load the inventory.')); }, [error, t]);

  const meds = data ?? [];

  const filtered = meds.filter(m => {
  const matchSearch = m.name.toLowerCase().includes(search.toLowerCase()) ||
  m.category.toLowerCase().includes(search.toLowerCase());
  const matchCat  = catFilter === '' || m.category === catFilter;
  const isLow  = m.quantity <= m.lowStockThreshold;
  const isHigh = m.quantity > m.lowStockThreshold;
  const matchStock  = stockFilter === 'all' || (stockFilter === 'low' && isLow) || (stockFilter === 'high' && isHigh);
  return matchSearch && matchCat && matchStock;
  });

  const lowStockCount  = meds.filter(m => m.quantity <= m.lowStockThreshold).length;
  const outOfStock  = meds.filter(m => m.quantity === 0).length;
  const categories  = [...new Set(meds.map(m => m.category))];

  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">{t('bPg.loadingInventory', 'Loading inventory')}</span>
        <div className="space-y-2"><Skeleton className="h-3 w-28" /><Skeleton className="h-8 w-44" /></div>
        <Skeleton className="h-11 w-full max-w-[480px]" />
        <SkeletonRows rows={6} />
      </div>
    );
  }

  const inputCls = 'min-h-11 rounded-control border border-rule-strong bg-tile px-3 text-[14px] text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]';

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={t('bPg.branchStock', 'Branch - stock')}
        title={t('branch.inventory', 'Inventory')}
        lede={t('inventory.viewAndManage')}
        facts={[
          { label: t('bPg.lines', 'Lines'), value: String(meds.length) },
          { label: t('bPg.categories', 'Categories'), value: String(categories.length) },
          { label: t('bPg.low', 'Low'), value: String(lowStockCount) },
          { label: t('bPg.out', 'Out'), value: String(outOfStock) },
        ]}
        actions={
          <Button size="sm" onClick={() => router.push('/branch/inventory/add')}>
            <PlusIcon className="h-4 w-4" aria-hidden />
            {t('inventory.addMedication')}
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-auto">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('inventory.searchByNameOrCategory')}
            aria-label={t('inventory.searchByNameOrCategory')}
            className={`${inputCls} w-full pl-9 sm:w-56`}
          />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label={t('bPg.category', 'Category')} className={inputCls}>
          <option value="">{t('bPg.allCategories', 'All Categories')}</option>
          {FDA_CATEGORIES.map((c) => <option key={c} value={c}>{t('medicationCategories.' + c, c)}</option>)}
        </select>
        <div className="flex gap-1.5" role="tablist" aria-label={t('bPg.stockLevel', 'Stock level')}>
          {(['all', 'low', 'high'] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={stockFilter === f}
              onClick={() => setStockFilter(f)}
              className={`min-h-11 rounded-full px-4 text-[14px] font-semibold transition-colors ${
                stockFilter === f ? 'bg-wash text-action' : 'border border-rule bg-tile text-muted hover:text-ink'
              }`}
            >
              {f === 'all' ? t('bPg.all', 'All') : f === 'low' ? t('bPg.lowStock', 'Low stock') : t('bPg.healthy', 'Healthy')}
            </button>
          ))}
        </div>
      </div>

      <Panel className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState title={t('inventory.noMedicationsFound')} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {[t('inventory.colMedication', 'Medication'), t('bPg.category', 'Category'), t('bPg.priceRwf', 'Price (RWF)'), t('sPos.stock', 'Stock'), t('sPos.reorderAt', 'Reorder at'), 'Rx', t('common.status', 'Status'), ''].map((h, i) => (
                    <Th key={i}>{h}</Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => {
                  const isLow = m.quantity > 0 && m.quantity <= m.lowStockThreshold;
                  const isOut = m.quantity === 0;
                  return (
                    <Tr key={m.id} className="cursor-pointer" onClick={() => router.push(`/branch/inventory/${m.id}`)}>
                      <Td data-label={t('inventory.colMedication', 'Medication')} className="text-[14px] font-semibold text-ink">{m.name}</Td>
                      <Td data-label={t('bPg.category', 'Category')} className="text-[14px] text-muted">{m.category}</Td>
                      <Td data-label={t('bPg.priceRwf', 'Price (RWF)')} className="text-[14px] tabular-nums text-ink">{m.price.toLocaleString()}</Td>
                      <Td data-label={t('sPos.stock', 'Stock')} className="text-[14px] font-semibold tabular-nums text-ink">{m.quantity}</Td>
                      <Td data-label={t('sPos.reorderAt', 'Reorder at')} className="text-[14px] tabular-nums text-muted">{m.lowStockThreshold}</Td>
                      <Td data-label="Rx" className="text-[14px] text-muted">{m.requiresPrescription ? t('bPg.yes', 'Yes') : t('common.no', 'No')}</Td>
                      <Td data-label={t('common.status', 'Status')}>
                        <Tag tone={isOut ? 'alert' : isLow ? 'caution' : 'positive'}>{isOut ? t('bPg.outOfStock', 'Out of stock') : isLow ? t('bPg.lowStock', 'Low stock') : t('bPg.healthy', 'Healthy')}</Tag>
                      </Td>
                      <Td data-label="">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/branch/inventory/${m.id}`);
                          }}
                        >
                          {t('bPg.edit', 'Edit')}
                        </Button>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <p className="border-t border-rule px-4 py-2 text-[12px] tabular-nums text-muted">{t('bPg.endOfMedicationsLengthOf', { defaultValue: 'End of medications - {{length}} of {{length2}}', length: filtered.length, length2: meds.length })}</p>
          </>
        )}
      </Panel>
    </div>
  );
}
