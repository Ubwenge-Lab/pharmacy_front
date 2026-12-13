'use client';

import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowLeftIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { useMedicationForm } from '@/hooks/useMedicationForm';
import { FDA_CATEGORIES } from '@/lib/constants';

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

  const inputCls = 'w-full px-3 py-2.5 border border-rule rounded-control text-sm outline-none focus:border-action/30 transition-colors';
  const labelCls = 'block text-sm font-semibold text-ink mb-1';

  return (
  <div className="space-y-6 max-w-2xl mx-auto">
  <button onClick={() => router.push('/branch/inventory')}
  className="flex items-center gap-2 text-sm font-medium hover:underline"
  style={{ color: NAVY }}>
  <ArrowLeftIcon className="w-4 h-4" /> Back to Inventory
  </button>

  <div className="rounded-tile p-6 bg-[#EBF4FF]">
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-[var(--color-action-press)]">{t('branch.addMedication')}</h1>
  <p className="mt-1 text-white/70">{t('inventory.addMedicationBranchSubtitle')}</p>
  </div>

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

  <form onSubmit={handleSubmit} className="bg-tile rounded-tile p-6 border border-rule space-y-5">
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

  <div className="grid grid-cols-2 gap-4">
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
  <p className="text-xs text-muted mt-1">{t('inventory.alertRaisedBelow')}</p>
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
  <label htmlFor="rx" className="text-sm font-medium text-ink">{t('inventory.requiresPrescription')}</label>
  </div>

  <div className="flex gap-3 pt-2">
  <button type="button" onClick={() => router.push('/branch/inventory')}
  className="flex-1 py-2.5 rounded-control text-sm font-semibold border border-rule text-muted hover:bg-canvas transition-all">
  Cancel
  </button>
  <button type="submit" disabled={loading}
  className="flex-1 py-2.5 rounded-control text-sm font-semibold text-white transition-all disabled:opacity-50"
  style={{ backgroundColor: TEAL }}>
  {loading ? t('branch.adding') : t('branch.addMedicationAction')}
  </button>
  </div>
  </form>
  </div>
  );
}
