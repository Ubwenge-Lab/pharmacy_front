'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import api, { unwrapData } from '@/lib/api';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import toast from 'react-hot-toast';
import { useAuth } from '@/context/AuthContext';
import { FDA_CATEGORIES } from '@/lib/constants';
import { useStaffPermissions } from '@/hooks/useStaffPermissions';
import PermissionGate from '@/components/shared/PermissionGate';
import {
  MagnifyingGlassIcon,
  PlusIcon,
  PencilIcon,
  ExclamationTriangleIcon,
} from '@heroicons/react/24/outline';

export default function StaffInventoryPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();
  const { can } = useStaffPermissions();
  const isCashier = user?.role === 'CASHIER';
  const [medications, setMedications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'OUT'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => { fetchMedications(); }, []);

  const fetchMedications = async () => {
    setLoading(true);
    try {
      // GET /medications/pharmacy/my-medications — Role.PHARMACIST now permitted
      const res = await api.get('/medications/pharmacy/my-medications');
      setMedications(unwrapData(res.data));
    } catch {
      toast.error(t('errors.failedToLoadMedication'));
    } finally {
      setLoading(false);
    }
  };

  const filtered = medications.filter(m => {
    const matchSearch = !searchTerm ||
      m.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.category?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCat = categoryFilter === 'All Categories' || m.category === categoryFilter;
    const qty = m.quantity ?? 0;
    const threshold = m.lowStockThreshold ?? 10;
    if (stockFilter === 'LOW') return matchSearch && matchCat && qty > 0 && qty <= threshold;
    if (stockFilter === 'OUT') return matchSearch && matchCat && qty === 0;
    return matchSearch && matchCat;
  });

  const stockBadge = (med: any) => {
    const qty = med.quantity ?? 0;
    const threshold = med.lowStockThreshold ?? 10;
    if (qty === 0) return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-accent-wash text-accent text-xs font-semibold rounded-full">
        Out of Stock
      </span>
    );
    if (qty <= threshold) return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-accent-wash text-accent text-xs font-semibold rounded-full">
        <ExclamationTriangleIcon className="w-3 h-3" /> Low
      </span>
    );
    return <span className="inline-flex px-2 py-0.5 bg-wash text-action text-xs font-semibold rounded-full">{t('inventory.inStock')}</span>;
  };

  const summaryStats = {
    total:      medications.length,
    outOfStock: medications.filter(m => (m.quantity ?? 0) === 0).length,
    lowStock:   medications.filter(m => { const q = m.quantity ?? 0; return q > 0 && q <= (m.lowStockThreshold ?? 10); }).length,
    categories: new Set(medications.map(m => m.category)).size,
  };

  return (
    <div className="space-y-6">

      <div className="rounded-tile p-6 lg:p-8 text-white bg-action-press">
        <h1 className="text-2xl lg:font-display text-[24px] tracking-[-0.02em]">{t('staff.inventory')}</h1>
        <p className="mt-1 text-white/70">{t('staff.inventorySubtitle')}</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: t('inventory.totalItems'),  value: summaryStats.total,      textClass: 'text-ink' },
          { label: t('inventory.categories'),  value: summaryStats.categories,  textClass: 'text-action' },
          { label: t('inventory.lowStock'),    value: summaryStats.lowStock,    textClass: 'text-accent' },
          { label: t('inventory.outOfStock'), value: summaryStats.outOfStock,  textClass: 'text-accent' },
        ].map(s => (
          <div key={s.label} className="bg-tile rounded-control p-4 border border-rule">
            <p className={`font-display text-[19px] tracking-[-0.01em] ${s.textClass}`}>{s.value}</p>
            <p className="text-xs text-muted mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="bg-tile rounded-control p-4 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between border border-rule">
        <div className="relative w-full sm:w-72">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input type="text" placeholder={t('inventory.searchBranchPlaceholder')}
            value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 border border-rule rounded-control text-sm outline-none focus:border-action/30" />
        </div>

        <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
          className="w-full sm:w-52 px-3 py-2.5 border border-rule rounded-control text-sm outline-none">
          <option value="All Categories">{t('inventory.allCategories')}</option>
          {FDA_CATEGORIES.filter(c => c !== 'All Categories').map(c => <option key={c} value={c}>{t('medicationCategories.' + c) || c}</option>)}
        </select>

        <div className="flex gap-2 shrink-0">
          {(['ALL', 'LOW', 'OUT'] as const).map(f => (
            <button key={f} onClick={() => setStockFilter(f)}
              className={`px-3 py-2 rounded-control text-xs font-medium transition-all ${stockFilter === f ? 'bg-action text-white' : 'bg-canvas text-ink'}`}>
              {f === 'ALL' ? t('inventory.stockAll') : f === 'LOW' ? t('inventory.stockLow') : t('inventory.stockOut')}
            </button>
          ))}
        </div>

        {!isCashier && (
          <PermissionGate permission="ADD_MEDICATION">
            <button onClick={() => router.push('/staff/inventory/add')}
              className="flex items-center gap-1.5 px-4 py-2.5 text-white rounded-control text-sm font-medium shrink-0 bg-action">
              <PlusIcon className="w-4 h-4" /> {t('staff.addMedication')}
            </button>
          </PermissionGate>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><LoadingSpinner /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-tile rounded-control p-16 text-center border border-rule">
          <p className="text-muted font-medium">{t('errors.noMedicationsFound')}</p>
          <p className="text-muted text-sm mt-1">
            {searchTerm || categoryFilter !== 'All Categories' ? t('inventory.adjustFilters') : t('inventory.addFirstMedication')}
          </p>
        </div>
      ) : (
        <div className="bg-tile rounded-control overflow-hidden border border-rule">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-canvas border-b border-rule">
                <tr>
                  {[
                    t('inventory.colMedication'),
                    t('inventory.colCategory'),
                    t('inventory.colPrice'),
                    t('inventory.colQuantity'),
                    t('inventory.colThreshold'),
                    t('inventory.colPrescription'),
                    t('inventory.colStatus'),
                    ...(isCashier ? [] : [t('inventory.colActions')]),
                  ].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-muted uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {filtered.map((med: any) => (
                  <tr key={med.id} className="hover:bg-canvas transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{med.name}</p>
                      {med.description && <p className="text-xs text-muted truncate max-w-40">{med.description}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block px-2 py-0.5 bg-wash text-action text-xs rounded-full whitespace-nowrap">{med.category}</span>
                    </td>
                    <td className="px-4 py-3 font-semibold whitespace-nowrap text-action">
                      {Number(med.price ?? 0).toLocaleString()} RWF
                    </td>
                    <td className="px-4 py-3">
                      <span className={`font-bold ${(med.quantity ?? 0) === 0 ? 'text-accent' : (med.quantity ?? 0) <= (med.lowStockThreshold ?? 10) ? 'text-accent' : 'text-ink'}`}>
                        {med.quantity ?? 0}
                      </span>
                      <span className="text-muted text-xs ml-1">{t('inventory.units')}</span>
                    </td>
                    <td className="px-4 py-3 text-muted text-xs">{med.lowStockThreshold ?? 10} units</td>
                    <td className="px-4 py-3">
                      {med.requiresPrescription
                        ? <span className="px-2 py-0.5 bg-accent-wash text-accent text-xs rounded-full">{t('inventory.required')}</span>
                        : <span className="px-2 py-0.5 bg-canvas text-muted text-xs rounded-full">{t('common.no')}</span>}
                    </td>
                    <td className="px-4 py-3">{stockBadge(med)}</td>
                    {!isCashier && (
                      <td className="px-4 py-3">
                        <PermissionGate permission="EDIT_MEDICATION" showLocked lockedMessage="No edit access">
                          <button onClick={() => router.push(`/staff/inventory/${med.id}`)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-control text-xs font-medium bg-action text-action"
                            aria-label={`Edit ${med.name}`}>
                            <PencilIcon className="w-3.5 h-3.5" /> Edit
                          </button>
                        </PermissionGate>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-rule bg-canvas">
            <p className="text-xs text-muted">
              Showing <span className="font-semibold">{filtered.length}</span> of <span className="font-semibold">{medications.length}</span> medications
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
