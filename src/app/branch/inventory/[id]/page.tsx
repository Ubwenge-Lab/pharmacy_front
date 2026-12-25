'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import type { MedicationDetail, MedicationForm } from '@/types';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { ArrowLeftIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { FDA_CATEGORIES } from '@/lib/constants';
import PageHeader from '@/components/shell/PageHeader';

const NAVY = 'var(--color-action)';
const TEAL = 'var(--color-action)';


export default function BranchEditMedicationPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [backendReady, setBackendReady] = useState(true);
  const [med, setMed] = useState<MedicationDetail | null>(null);
  const [form, setForm] = useState<MedicationForm>({} as MedicationForm);

  useEffect(() => { fetchMedication(); }, [params.id]);

  const fetchMedication = async () => {
  try {
  // GET /medications/:id is public — no role restriction — works for all roles
  const res = await api.get(`/medications/${params.id}`);
  const data = res.data;
  setMed(data);
  setForm({
  name: data.name || '',
  category: data.category || FDA_CATEGORIES[0],
  chemicalName: data.chemicalName || '',
  description: data.description || '',
  price: String(data.price || ''),
  quantity: String(data.quantity || ''),
  lowStockThreshold: String(data.lowStockThreshold ?? 10),
  requiresPrescription: data.requiresPrescription || false,
  manufacturer: data.manufacturer || '',
  expiryDate: data.expiryDate ? new Date(data.expiryDate).toISOString().split('T')[0] : '',
  });
  } catch {
  toast.error(t('errors.failedToLoadMedication'));
  } finally {
  setLoading(false);
  }
  };

  const handleSave = async (e: React.FormEvent) => {
  e.preventDefault();
  setSaving(true);
  try {
  // BACKEND PENDING: PUT /medications/:id
  // This endpoint currently restricts access to Role.PHARMACY only.
  // The backend team needs to add Role.BRANCH_MANAGER to the @Roles decorator
  // in medications.controller.ts. No frontend changes will be needed once done.
  await api.put(`/medications/${params.id}`, {
  name: form.name,
  category: form.category,
  chemicalName: form.chemicalName || undefined,
  description: form.description || undefined,
  price: parseFloat(form.price ?? '0'),
  quantity: parseInt(form.quantity ?? '0'),
  lowStockThreshold: parseInt(form.lowStockThreshold),
  requiresPrescription: form.requiresPrescription,
  });
  toast.success(t('success.medicationUpdated'));
  router.push('/branch/inventory');
  } catch (error: unknown) {
  if ((error as any)?.response?.status === 403) {
  setBackendReady(false);
  toast.error(t('errors.backendNotEnabled'));
  } else {
  toast.error(getErrorMessage(error));
  }
  } finally {
  setSaving(false);
  }
  };

  const inputCls = "w-full px-3 py-2.5 border border-rule rounded-control text-sm outline-none focus:border-action/30 transition-colors";
  const labelCls = "block text-sm font-semibold text-ink mb-1";

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;

  return (
  <div className="mx-auto max-w-2xl space-y-3">

  <button onClick={() => router.push('/branch/inventory')}
  className="flex items-center gap-1.5 text-[14px] font-medium hover:underline"
  style={{ color: NAVY }}>
  <ArrowLeftIcon className="w-4 h-4" /> {t('bPg.backToInventory', 'Back to Inventory')}
  </button>

  <PageHeader eyebrow={t('bPg.branchStock', 'Branch - stock')} title={t('branch.editMedication')} lede={med?.name} />

  {!backendReady && (
  <div className="flex items-start gap-3 px-4 py-4 rounded-control border border-accent/30 bg-accent-wash">
  <LockClosedIcon className="w-5 h-5 text-alert shrink-0 mt-0.5" />
  <div>
  <p className="text-sm font-semibold text-alert">{t('branch.backendPending')}</p>
  <p className="text-xs text-alert mt-0.5">
  The backend team needs to add
  <span className="font-mono font-bold mx-1">Role.BRANCH_MANAGER</span>
  to the
  <span className="font-mono mx-1">PUT /medications/:id</span>
  endpoint. The form is fully built and will work immediately once access is granted.
  </p>
  </div>
  </div>
  )}

  <form onSubmit={handleSave} className="space-y-3 rounded-tile border border-rule bg-tile p-4">

  <div>
  <label htmlFor="inv-name" className={labelCls}>{t('bPg.medicationName', 'Medication Name')} <span className="text-alert">*</span></label>
  <input id="inv-name" type="text" required value={form.name}
  onChange={e => setForm((f: any) => ({ ...f, name: e.target.value }))}
  className={inputCls} />
  </div>

  <div>
  <label htmlFor="inv-chem" className={labelCls}>{t('inventory.chemicalName')}</label>
  <input id="inv-chem" type="text" value={form.chemicalName}
  onChange={e => setForm((f: any) => ({ ...f, chemicalName: e.target.value }))}
  className={inputCls} />
  </div>

  <div>
  <label htmlFor="inv-category" className={labelCls}>{t('bPg.category', 'Category')} <span className="text-alert">*</span></label>
  <select id="inv-category" required value={form.category}
  onChange={e => setForm((f: any) => ({ ...f, category: e.target.value }))}
  className={inputCls}>
  {FDA_CATEGORIES.map(c => <option key={c} value={c}>{t('medicationCategories.' + c) || c}</option>)}
  </select>
  </div>

  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
  <div>
  <label htmlFor="inv-price" className={labelCls}>{t('bPg.priceRwf', 'Price (RWF)')} <span className="text-alert">*</span></label>
  <input id="inv-price" type="number" required min="0" step="any" value={form.price}
  onChange={e => setForm((f: any) => ({ ...f, price: e.target.value }))}
  className={inputCls} />
  </div>
  <div>
  <label htmlFor="inv-qty" className={labelCls}>{t('bPg.quantityUnits', 'Quantity (units)')} <span className="text-alert">*</span></label>
  <input id="inv-qty" type="number" required min="0" value={form.quantity}
  onChange={e => setForm((f: any) => ({ ...f, quantity: e.target.value }))}
  className={inputCls} />
  </div>
  </div>

  <div>
  <label htmlFor="inv-low" className={labelCls}>{t('inventory.lowStockThresholdUnits')}</label>
  <input id="inv-low" type="number" min="1" value={form.lowStockThreshold}
  onChange={e => setForm((f: any) => ({ ...f, lowStockThreshold: e.target.value }))}
  className={inputCls} />
  </div>

  <div>
  <label htmlFor="inv-desc" className={labelCls}>{t('inventory.description')}</label>
  <textarea id="inv-desc" rows={3} value={form.description}
  onChange={e => setForm((f: any) => ({ ...f, description: e.target.value }))}
  className={`${inputCls} resize-none`} />
  </div>

  <div className="flex items-center gap-3">
  <input type="checkbox" id="rx" checked={form.requiresPrescription}
  onChange={e => setForm((f: any) => ({ ...f, requiresPrescription: e.target.checked }))}
  className="w-4 h-4 rounded" />
  <label htmlFor="rx" className="text-[14px] font-medium text-ink">{t('inventory.requiresPrescription')}</label>
  </div>

  <div className="flex gap-3 pt-2">
  <button type="button" onClick={() => router.push('/branch/inventory')}
  className="flex-1 min-h-10 rounded-control border border-rule text-[14px] font-semibold text-muted transition-colors hover:bg-canvas">
  {t('bPg.cancel', 'Cancel')}
  </button>
  <button type="submit" disabled={saving}
  className="flex-1 min-h-10 rounded-control text-[14px] font-semibold text-white transition-colors hover:bg-action-press disabled:opacity-50"
  style={{ backgroundColor: TEAL }}>
  {saving ? t('branch.saving') : t('common.saveChanges')}
  </button>
  </div>
  </form>
  </div>
  );
}
