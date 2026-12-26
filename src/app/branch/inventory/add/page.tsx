'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { useMedicationForm } from '@/hooks/useMedicationForm';
import { FDA_CATEGORIES } from '@/lib/constants';
import PageHeader from '@/components/shell/PageHeader';

const NAVY = 'var(--color-action)';
const TEAL = 'var(--color-action)';

export default function BranchAddMedicationPage() {
  const { t }  = useTranslation();
  const router  = useRouter();

  const {
  form, setForm,
  loading,
  backendPending,
  handleSubmit,
  } = useMedicationForm('branch');

  const inputCls = 'min-h-[44px] w-full rounded-control border border-rule bg-tile px-3 py-2 text-[14px] text-ink focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]';
  const labelCls = 'mb-1 block text-[14px] font-semibold text-ink';

  return (
  <div className="mx-auto max-w-2xl space-y-3">
  <button onClick={() => router.push('/branch/inventory')}
  className="flex items-center gap-1.5 text-[14px] font-medium hover:underline"
  style={{ color: NAVY }}>
  <ArrowLeftIcon className="w-4 h-4" /> {t('bPg.backToInventory', 'Back to Inventory')}
  </button>

  <PageHeader eyebrow={t('bPg.branchStock', 'Branch - stock')} title={t('branch.addMedication')} lede={t('inventory.addMedicationBranchSubtitle')} />

  {backendPending && (
  <div className="flex items-start gap-3 px-4 py-4 rounded-control border border-accent/30 bg-accent-wash">
  <LockClosedIcon className="w-5 h-5 text-alert shrink-0 mt-0.5" />
  <div>
  <p className="text-sm font-semibold text-alert">{t('branch.backendPending')}</p>
  <p className="text-xs text-alert mt-0.5">
  {t('brC.backendNeedsPost', 'The backend team needs to add Role.BRANCH_MANAGER to the POST /medications endpoint. The form is fully built and will work immediately once access is granted.')}
  </p>
  </div>
  </div>
  )}

  <form onSubmit={handleSubmit} className="space-y-3 rounded-tile border border-rule bg-tile p-4">
  <div>
  <label htmlFor="med-name" className={labelCls}>{t('bPg.medicationName', 'Medication Name')} <span className="text-alert">*</span></label>
  <input id="med-name" type="text" required value={form.name}
  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
  placeholder={t('bPg.eGAmoxicillin500mg', 'e.g. Amoxicillin 500mg')} className={inputCls} />
  </div>

  <div>
  <label htmlFor="med-generic" className={labelCls}>{t('inventory.chemicalName')}</label>
  <input id="med-generic" type="text" value={form.chemicalName}
  onChange={e => setForm(f => ({ ...f, chemicalName: e.target.value }))}
  placeholder={t('bPg.eGAmoxicillinTrihydrate', 'e.g. Amoxicillin trihydrate')} className={inputCls} />
  </div>

  <div>
  <label htmlFor="med-category" className={labelCls}>{t('bPg.category', 'Category')} <span className="text-alert">*</span></label>
  <select id="med-category" required value={form.category}
  onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
  className={inputCls}>
  {FDA_CATEGORIES.map(c => <option key={c} value={c}>{t('medicationCategories.' + c) || c}</option>)}
  </select>
  </div>

  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
  <div>
  <label htmlFor="med-price" className={labelCls}>{t('bPg.priceRwf', 'Price (RWF)')} <span className="text-alert">*</span></label>
  <input id="med-price" type="number" required min="0" step="any" value={form.price}
  onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
  placeholder={t('brC.eg', { defaultValue: 'e.g. {{v}}', v: '1500' })} className={inputCls} />
  </div>
  <div>
  <label htmlFor="med-qty" className={labelCls}>{t('bPg.quantityUnits', 'Quantity (units)')} <span className="text-alert">*</span></label>
  <input id="med-qty" type="number" required min="0" value={form.quantity}
  onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
  placeholder={t('brC.eg', { defaultValue: 'e.g. {{v}}', v: '100' })} className={inputCls} />
  </div>
  </div>

  <div>
  <label htmlFor="med-threshold" className={labelCls}>{t('inventory.lowStockThresholdUnits')}</label>
  <input id="med-threshold" type="number" min="1" value={form.lowStockThreshold}
  onChange={e => setForm(f => ({ ...f, lowStockThreshold: e.target.value }))}
  className={inputCls} />
  <p className="mt-1 text-[12px] text-muted">{t('inventory.alertRaisedBelow')}</p>
  </div>

  <div>
  <label htmlFor="med-desc" className={labelCls}>{t('inventory.description')}</label>
  <textarea id="med-desc" rows={3} value={form.description}
  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
  placeholder={t('inventory.searchBranchPlaceholder')}
  className={`${inputCls} resize-none`} />
  </div>

  <div className="flex items-center gap-3">
  <input type="checkbox" id="rx" checked={form.requiresPrescription}
  onChange={e => setForm(f => ({ ...f, requiresPrescription: e.target.checked }))}
  className="w-4 h-4 rounded" />
  <label htmlFor="rx" className="text-[14px] font-medium text-ink">{t('inventory.requiresPrescription')}</label>
  </div>

  <div className="flex gap-3 pt-2">
  <button type="button" onClick={() => router.push('/branch/inventory')}
  className="flex-1 min-h-10 rounded-control border border-rule text-[14px] font-semibold text-muted transition-colors hover:bg-canvas">
  {t('bPg.cancel', 'Cancel')}
  </button>
  <button type="submit" disabled={loading}
  className="flex-1 min-h-10 rounded-control text-[14px] font-semibold text-white transition-colors hover:bg-action-press disabled:opacity-50"
  style={{ backgroundColor: TEAL }}>
  {loading ? t('branch.adding') : t('branch.addMedicationAction')}
  </button>
  </div>
  </form>
  </div>
  );
}
