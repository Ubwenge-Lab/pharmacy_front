'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import PageHeader from '@/components/shell/PageHeader';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { useMedicationForm } from '@/hooks/useMedicationForm';
import { FDA_CATEGORIES } from '@/lib/constants';

export default function StaffAddMedicationPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { user } = useAuth();

  // Cashiers cannot add medications — redirect immediately
  useEffect(() => {
    if (user?.role === 'CASHIER') router.replace('/staff/inventory');
  }, [user, router]);
  const {
    form, setForm,
    loading,
    contextLoading: profileLoading,
    branchName,
    handleSubmit,
  } = useMedicationForm('staff');

  if (user?.role === 'CASHIER') return null;

  const inputCls = 'min-h-[44px] w-full rounded-control border border-rule bg-tile px-3 py-2 text-[14px] text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]';
  const labelCls = 'mb-1 block text-[14px] font-semibold text-ink';

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <button onClick={() => router.push('/staff/inventory')}
        className="flex items-center gap-2 text-sm font-medium hover:underline text-ink">
        <ArrowLeftIcon className="w-4 h-4" /> {t('sPos.backToInventory2', 'Back to Inventory')}
      </button>

      <PageHeader eyebrow={t('sPos.staffStock', 'Staff - stock')} title={t('staff.addMedication', 'Add medication')} lede={t('inventory.addMedicationBranchSubtitle', 'Adds to your assigned branch.')} />

      {profileLoading ? (
        <div className="flex justify-center py-10"><LoadingSpinner /></div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-tile rounded-tile p-6 border border-rule space-y-5">
          <div>
            <label htmlFor="med-1" className={labelCls}>{t('form.branch')}</label>
            <input id="med-1" type="text" readOnly value={branchName || t('sPos.yourBranch', 'Your branch')}
              className={`${inputCls} bg-canvas text-muted`} />
            <p className="text-xs text-muted mt-1">{t('inventory.medicationAddedToAssignedBranch')}</p>
          </div>

          <div>
            <label htmlFor="med-2" className={labelCls}>{t('sPos.medicationName2', 'Medication Name')} <span className="text-alert">*</span></label>
            <input id="med-2" type="text" required value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder={t('sPos.eGAmoxicillin500mg', 'e.g. Amoxicillin 500mg')} className={inputCls} />
          </div>

          <div>
            <label htmlFor="med-3" className={labelCls}>{t('inventory.chemicalName')}</label>
            <input id="med-3" type="text" value={form.chemicalName}
              onChange={e => setForm(f => ({ ...f, chemicalName: e.target.value }))}
              placeholder={t('sPos.eGAmoxicillinTrihydrate', 'e.g. Amoxicillin trihydrate')} className={inputCls} />
          </div>

          <div>
            <label htmlFor="med-4" className={labelCls}>{t('sPos.category', 'Category')} <span className="text-alert">*</span></label>
            <select id="med-4" required value={form.category}
              onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
              className={inputCls}>
              {FDA_CATEGORIES.map(c => <option key={c} value={c}>{t('medicationCategories.' + c) || c}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="med-5" className={labelCls}>{t('sPos.priceRwf', 'Price (RWF)')} <span className="text-alert">*</span></label>
              <input id="med-5" type="number" required min="0" step="any" value={form.price}
                onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                placeholder="e.g. 1500" className={inputCls} />
            </div>
            <div>
              <label htmlFor="med-6" className={labelCls}>{t('sPos.quantityUnits', 'Quantity (units)')} <span className="text-alert">*</span></label>
              <input id="med-6" type="number" required min="0" value={form.quantity}
                onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
                placeholder="e.g. 100" className={inputCls} />
            </div>
          </div>

          <div>
            <label htmlFor="med-7" className={labelCls}>{t('inventory.lowStockThresholdUnits')}</label>
            <input id="med-7" type="number" min="1" value={form.lowStockThreshold}
              onChange={e => setForm(f => ({ ...f, lowStockThreshold: e.target.value }))}
              className={inputCls} />
            <p className="text-xs text-muted mt-1">{t('inventory.alertRaisedBelow')}</p>
          </div>

          <div>
            <label htmlFor="med-8" className={labelCls}>{t('inventory.description')}</label>
            <textarea id="med-8" rows={3} value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder={t('inventory.searchBranchPlaceholder')}
              className={`${inputCls} resize-none`} />
          </div>

          <div className="flex items-center gap-3">
            <input type="checkbox" id="rx" checked={form.requiresPrescription}
              onChange={e => setForm(f => ({ ...f, requiresPrescription: e.target.checked }))}
              className="w-4 h-4 rounded" />
            <label htmlFor="rx" className="text-sm font-medium text-ink">{t('inventory.requiresPrescription')}</label>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={() => router.push('/staff/inventory')}
              className="flex-1 py-2.5 rounded-control text-sm font-semibold border border-rule text-muted hover:bg-canvas">
              {t('sPos.cancel', 'Cancel')}
            </button>
            <button type="submit" disabled={loading}
              className="flex-1 py-2.5 rounded-control text-sm font-semibold text-white disabled:opacity-50 bg-action">
              {loading ? t('branch.adding') : t('staff.addMedication')}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
