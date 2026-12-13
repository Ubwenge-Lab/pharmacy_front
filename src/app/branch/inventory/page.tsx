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

  const statCards = [
  { label: 'Total Items',  value: meds.length },
  { label: 'Categories',  value: categories.length },
  { label: 'Low Stock',  value: lowStockCount, red: true },
  { label: 'Out of Stock',  value: outOfStock,  red: true },
  ];

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;

  return (
  <div className="space-y-5">
  {/* Hero */}
  <div className="rounded-tile p-6 bg-[#EBF4FF]">
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-[var(--color-action-press)]">{t('branch.inventory')}</h1>
  <p className="text-sm font-medium text-[var(--color-action)] mt-1">{t('inventory.viewAndManage')}</p>
  </div>

  {/* Stat cards */}
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
  {statCards.map(s => (
  <div key={s.label} className="bg-tile rounded-control border border-rule shadow-sm p-5 text-center">
  <p className={`font-display text-[24px] tracking-[-0.02em] ${s.red && s.value > 0 ? 'text-accent' : 'text-[var(--color-action-press)]'}`}>
  {s.value}
  </p>
  <p className="text-xs text-muted mt-1">{s.label}</p>
  </div>
  ))}
  </div>

  {/* Filters + Add */}
  <div className="flex flex-wrap items-center gap-3">
  {/* Search by name */}
  <div className="relative">
  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input
  type="text"
  value={search}
  onChange={e => setSearch(e.target.value)}
  placeholder={t('inventory.searchByNameOrCategory')}
  className="pl-9 pr-4 py-2 border border-rule rounded-control text-sm outline-none focus:border-action/30 w-56"
  />
  </div>

  {/* Category dropdown */}
  <div className="relative">
  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <select
  value={catFilter}
  onChange={e => setCatFilter(e.target.value)}
  className="pl-9 pr-4 py-2 border border-rule rounded-control text-sm outline-none focus:border-action/30 appearance-none bg-tile"
  >
  <option>All Categories</option>
  {FDA_CATEGORIES.map(c => <option key={c}>{c}</option>)}
  </select>
  </div>

  {/* Stock filter pills */}
  {(['all', 'low', 'high'] as const).map(f => (
  <button
  key={f}
  onClick={() => setStockFilter(f)}
  className={`px-4 py-2 rounded-control text-xs font-semibold transition-all ${
  stockFilter === f
  ? 'text-white'
  : 'bg-tile border border-rule text-muted hover:bg-canvas'
  }`}
  style={stockFilter === f ? { backgroundColor: 'var(--color-action)' } : {}}
  >
  {f === 'all' ? 'All' : f === 'low' ? 'Low Stock' : 'High On Stock'}
  </button>
  ))}

  {/* Add button */}
  <button
  onClick={() => router.push('/branch/inventory/add')}
  className="ml-auto flex items-center gap-1.5 px-4 py-2 rounded-control text-white text-xs font-semibold transition-opacity hover:opacity-90"
  style={{ backgroundColor: 'var(--color-action)' }}
  >
  <PlusIcon className="w-4 h-4" />
  {t('inventory.addMedication')}
  </button>
  </div>

  {/* Table */}
  <div className="bg-tile rounded-tile border border-rule shadow-sm overflow-hidden">
  {filtered.length === 0 ? (
  <div className="py-16 text-center text-muted text-sm">
  {t('inventory.noMedicationsFound')}
  </div>
  ) : (
  <div className="overflow-x-auto">
  <table className="w-full text-sm">
  <thead>
  <tr className="border-b border-rule">
  {['Medication', 'Category', 'Price', 'Quantity', 'Threshold', 'Prescription', 'Status', 'Actions'].map(h => (
  <th key={h} className="text-left px-5 py-3.5 text-xs font-semibold text-muted">{h}</th>
  ))}
  </tr>
  </thead>
  <tbody className="divide-y divide-rule">
  {filtered.map(m => {
  const isLow = m.quantity > 0 && m.quantity <= m.lowStockThreshold;
  const isOut = m.quantity === 0;
  return (
  <tr key={m.id} className="hover:bg-canvas/60 transition-colors">
  <td className="px-5 py-3.5 font-semibold text-ink">{m.name}</td>
  <td className="px-5 py-3.5">
  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-wash text-action">
  {m.category}
  </span>
  </td>
  <td className="px-5 py-3.5 text-muted">{m.price.toLocaleString()} rwf</td>
  <td className="px-5 py-3.5 font-semibold text-ink">{m.quantity} units</td>
  <td className="px-5 py-3.5 text-muted">{m.lowStockThreshold} units</td>
  <td className="px-5 py-3.5 text-muted">{m.requiresPrescription ? 'YES' : 'NO'}</td>
  <td className="px-5 py-3.5">
  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
  isOut ? 'bg-accent-wash text-accent'
  : isLow ? 'bg-accent-wash text-accent'
  : 'bg-wash text-action'
  }`}>
  {isOut ? 'Out of stock' : isLow ? 'Low stock' : 'In stocks'}
  </span>
  </td>
  <td className="px-5 py-3.5">
  <button
  onClick={() => router.push(`/branch/inventory/${m.id}`)}
  className="px-3 py-1.5 rounded-control text-white text-xs font-semibold transition-opacity hover:opacity-90"
  style={{ backgroundColor: 'var(--color-action)' }}
  >
  EDIT
  </button>
  </td>
  </tr>
  );
  })}
  </tbody>
  </table>
  <p className="text-xs text-muted px-5 py-3 border-t border-rule">
  Showing {filtered.length} of {meds.length} medications
  </p>
  </div>
  )}
  </div>
  </div>
  );
}
