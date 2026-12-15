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

  const inputCls = 'min-h-[44px] w-full rounded-control border border-rule bg-tile px-3 py-2 text-[12px] text-ink focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 sm:min-h-9';
  const labelCls = 'mb-1 block text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted';

  return (
  <div className="mx-auto max-w-2xl space-y-3">
  <button onClick={() => router.push('/branch/inventory')}
  className="flex items-center gap-1.5 text-[11.5px] font-medium hover:underline"
  style={{ color: NAVY }}>
  <ArrowLeftIcon className="w-4 h-4" /> Back to Inventory
  </button>

  <PageHeader eyebrow="Branch - stock" title={t('branch.addMedication')} lede={t('inventory.addMedicationBranchSubtitle')} />

  {backendPending && (
  <div className="flex items-start gap-3 px-4 py-4 rounded-control border border-accent/30 bg-accent-wash">
  <LockClosedIcon className="w-5 h-5 text-accent shrink-0 mt-0.5" />
  <div>
  <p className="text-sm font-semibold text-accent">{t('branch.backendPending')}</p>
  <p className="text-xs text-accent mt-0.5">
  The backend team needs to add
  <span className="font-mono font-bold mx-1">Role.BRANCH_MANAGER</span>
  to the
  <span className="font-mono mx-1">POST /medications</span>
  endpoint. The form is fully built and will work immediately once access is granted.
  </p>
  </div>
  </div>
  )}

  <form onSubmit={handleSubmit} className="space-y-3 rounded-tile border border-rule bg-tile p-4">
  <div>
  <label className={labelCls}>Medication Name <span className="text-accent">*</span></label>
  <input type="text" required value={form.name}
  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
  placeholder="e.g. Amoxicillin 500mg" className={inputCls} />
  </div>

  <div>
  <label className={labelCls}>{t('inventory.chemicalName')}</label>
  <input type="text" value={form.chemicalName}
  onChange={e => setForm(f => ({ ...f, chemicalName: e.target.value }))}
  placeholder="e.g. Amoxicillin trihydrate" className={inputCls} />
  </div>

  <div>
  <label className={labelCls}>Category <span className="text-accent">*</span></label>
  <select required value={form.category}
  onChange={e => setForm(f => ({ ...f, category: e.target.value }))}
  className={inputCls}>
  {FDA_CATEGORIES.map(c => <option key={c} value={c}>{t('medicationCategories.' + c) || c}</option>)}
  </select>
  </div>

  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
  <div>
  <label className={labelCls}>Price (RWF) <span className="text-accent">*</span></label>
  <input type="number" required min="0" step="any" value={form.price}
  onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
  placeholder="e.g. 1500" className={inputCls} />
  </div>
  <div>
  <label className={labelCls}>Quantity (units) <span className="text-accent">*</span></label>
  <input type="number" required min="0" value={form.quantity}
  onChange={e => setForm(f => ({ ...f, quantity: e.target.value }))}
  placeholder="e.g. 100" className={inputCls} />
  </div>
  </div>

  <div>
  <label className={labelCls}>{t('inventory.lowStockThresholdUnits')}</label>
  <input type="number" min="1" value={form.lowStockThreshold}
  onChange={e => setForm(f => ({ ...f, lowStockThreshold: e.target.value }))}
  className={inputCls} />
  <p className="mt-1 text-[10.5px] text-muted">{t('inventory.alertRaisedBelow')}</p>
  </div>

  <div>
  <label className={labelCls}>{t('inventory.description')}</label>
  <textarea rows={3} value={form.description}
  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
  placeholder={t('inventory.searchBranchPlaceholder')}
  className={`${inputCls} resize-none`} />
  </div>

  <div className="flex items-center gap-3">
  <input type="checkbox" id="rx" checked={form.requiresPrescription}
  onChange={e => setForm(f => ({ ...f, requiresPrescription: e.target.checked }))}
  className="w-4 h-4 rounded" />
  <label htmlFor="rx" className="text-[12px] font-medium text-ink">{t('inventory.requiresPrescription')}</label>
  </div>

  <div className="flex gap-3 pt-2">
  <button type="button" onClick={() => router.push('/branch/inventory')}
  className="flex-1 min-h-10 rounded-control border border-rule text-[12px] font-semibold text-muted transition-colors hover:bg-canvas">
  Cancel
  </button>
  <button type="submit" disabled={loading}
  className="flex-1 min-h-10 rounded-control text-[12px] font-semibold text-white transition-colors hover:bg-action-press disabled:opacity-50"
  style={{ backgroundColor: TEAL }}>
  {loading ? t('branch.adding') : t('branch.addMedicationAction')}
  </button>
  </div>
  </form>
  </div>
  );
}
