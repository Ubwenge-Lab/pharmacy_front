'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api, { unwrapData } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import { FDA_CATEGORIES } from '@/lib/constants';
import PageHeader from '@/components/shell/PageHeader';
import { Button, EmptyState, Panel, Table, Tag, Td, Th, Tr } from '@/components/ui';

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
  const [catFilter, setCatFilter] = useState('All Categories');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'high'>('all');

  const fetchMedications = useCallback(async (signal: AbortSignal) => {
  const res = await api.get('/medications/pharmacy/my-medications', { signal });
  return unwrapData<Medication>(res.data);
  }, []);

  const { data, loading, error } = useFetch<Medication[]>(fetchMedications, []);
  useEffect(() => { if (error) toast.error(t('errors.failedToLoadInventory')); }, [error, t]);

  const meds = data ?? [];

  const filtered = meds.filter(m => {
  const matchSearch = m.name.toLowerCase().includes(search.toLowerCase()) ||
  m.category.toLowerCase().includes(search.toLowerCase());
  const matchCat  = catFilter === 'All Categories' || m.category === catFilter;
  const isLow  = m.quantity <= m.lowStockThreshold;
  const isHigh = m.quantity > m.lowStockThreshold;
  const matchStock  = stockFilter === 'all' || (stockFilter === 'low' && isLow) || (stockFilter === 'high' && isHigh);
  return matchSearch && matchCat && matchStock;
  });

  const lowStockCount  = meds.filter(m => m.quantity <= m.lowStockThreshold).length;
  const outOfStock  = meds.filter(m => m.quantity === 0).length;
  const categories  = [...new Set(meds.map(m => m.category))];

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;

  const inputCls = 'h-9 rounded-control border border-rule bg-tile px-3 text-[12px] text-ink outline-none focus:border-action focus:ring-2 focus:ring-action/30';

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow="Branch - stock"
        title={t('branch.inventory', 'Inventory')}
        lede={t('inventory.viewAndManage')}
        facts={[
          { label: 'Lines', value: String(meds.length) },
          { label: 'Categories', value: String(categories.length) },
          { label: 'Low', value: String(lowStockCount) },
          { label: 'Out', value: String(outOfStock) },
        ]}
        actions={
          <Button size="sm" onClick={() => router.push('/branch/inventory/add')}>
            <PlusIcon className="h-4 w-4" aria-hidden />
            {t('inventory.addMedication')}
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('inventory.searchByNameOrCategory')}
            aria-label={t('inventory.searchByNameOrCategory')}
            className={`${inputCls} w-56 pl-8`}
          />
        </div>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} aria-label="Category" className={inputCls}>
          <option>All Categories</option>
          {FDA_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="flex gap-1.5" role="tablist" aria-label="Stock level">
          {(['all', 'low', 'high'] as const).map((f) => (
            <button
              key={f}
              role="tab"
              aria-selected={stockFilter === f}
              onClick={() => setStockFilter(f)}
              className={`min-h-8 rounded-full px-3 text-[11px] font-semibold transition-colors ${
                stockFilter === f ? 'bg-wash text-action' : 'border border-rule bg-tile text-muted hover:text-ink'
              }`}
            >
              {f === 'all' ? 'All' : f === 'low' ? 'Low stock' : 'Healthy'}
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
                  {['Medication', 'Category', 'Price (RWF)', 'Stock', 'Reorder at', 'Rx', 'Status', ''].map((h) => (
                    <Th key={h}>{h}</Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => {
                  const isLow = m.quantity > 0 && m.quantity <= m.lowStockThreshold;
                  const isOut = m.quantity === 0;
                  return (
                    <Tr key={m.id} className="cursor-pointer" onClick={() => router.push(`/branch/inventory/${m.id}`)}>
                      <Td className="text-[12px] font-semibold text-ink">{m.name}</Td>
                      <Td className="text-[11.5px] text-muted">{m.category}</Td>
                      <Td className="text-[11.5px] tabular-nums text-ink">{m.price.toLocaleString()}</Td>
                      <Td className="text-[11.5px] font-semibold tabular-nums text-ink">{m.quantity}</Td>
                      <Td className="text-[11.5px] tabular-nums text-muted">{m.lowStockThreshold}</Td>
                      <Td className="text-[11.5px] text-muted">{m.requiresPrescription ? 'Yes' : 'No'}</Td>
                      <Td>
                        <Tag tone={isOut || isLow ? 'alert' : 'positive'}>{isOut ? 'Out of stock' : isLow ? 'Low stock' : 'Healthy'}</Tag>
                      </Td>
                      <Td>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/branch/inventory/${m.id}`);
                          }}
                        >
                          Edit
                        </Button>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <p className="border-t border-rule px-4 py-2 text-[10px] tabular-nums text-muted">End of medications - {filtered.length} of {meds.length}</p>
          </>
        )}
      </Panel>
    </div>
  );
}
