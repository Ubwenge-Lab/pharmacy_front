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
  <div className="space-y-6 max-w-2xl mx-auto">

  <button onClick={() => router.push('/branch/inventory')}
  className="flex items-center gap-2 text-sm font-medium hover:underline"
  style={{ color: NAVY }}>
  <ArrowLeftIcon className="w-4 h-4" /> Back to Inventory
  </button>

  <div className="rounded-tile p-6 bg-[#EBF4FF]">
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-[var(--color-action-press)]">{t('branch.editMedication')}</h1>
  <p className="mt-1 text-white/70">{med?.name}</p>
  </div>

  {!backendReady && (
  <div className="flex items-start gap-3 px-4 py-4 rounded-control border border-accent/30 bg-accent-wash">
  <LockClosedIcon className="w-5 h-5 text-accent shrink-0 mt-0.5" />
  <div>
  <p className="text-sm font-semibold text-accent">{t('branch.backendPending')}</p>
  <p className="text-xs text-accent mt-0.5">
  The backend team needs to add
  <span className="font-mono font-bold mx-1">Role.BRANCH_MANAGER</span>
  to the
  <span className="font-mono mx-1">PUT /medications/:id</span>
  endpoint. The form is fully built and will work immediately once access is granted.
  </p>
  </div>
  </div>
  )}

  <form onSubmit={handleSave} className="bg-tile rounded-tile p-6 border border-rule space-y-5">

  <div>
  <label className={labelCls}>Medication Name <span className="text-accent">*</span></label>
  <input type="text" required value={form.name}
  onChange={e => setForm((f: any) => ({ ...f, name: e.target.value }))}
  className={inputCls} />
  </div>

  <div>
  <label className={labelCls}>{t('inventory.chemicalName')}</label>
  <input type="text" value={form.chemicalName}
  onChange={e => setForm((f: any) => ({ ...f, chemicalName: e.target.value }))}
  className={inputCls} />
  </div>

  <div>
  <label className={labelCls}>Category <span className="text-accent">*</span></label>
  <select required value={form.category}
  onChange={e => setForm((f: any) => ({ ...f, category: e.target.value }))}
  className={inputCls}>
  {FDA_CATEGORIES.map(c => <option key={c} value={c}>{t('medicationCategories.' + c) || c}</option>)}
  </select>
  </div>

  <div className="grid grid-cols-2 gap-4">
  <div>
  <label className={labelCls}>Price (RWF) <span className="text-accent">*</span></label>
  <input type="number" required min="0" step="any" value={form.price}
  onChange={e => setForm((f: any) => ({ ...f, price: e.target.value }))}
  className={inputCls} />
  </div>
  <div>
  <label className={labelCls}>Quantity (units) <span className="text-accent">*</span></label>
  <input type="number" required min="0" value={form.quantity}
  onChange={e => setForm((f: any) => ({ ...f, quantity: e.target.value }))}
  className={inputCls} />
  </div>
  </div>

  <div>
  <label className={labelCls}>{t('inventory.lowStockThresholdUnits')}</label>
  <input type="number" min="1" value={form.lowStockThreshold}
  onChange={e => setForm((f: any) => ({ ...f, lowStockThreshold: e.target.value }))}
  className={inputCls} />
  </div>

  <div>
  <label className={labelCls}>{t('inventory.description')}</label>
  <textarea rows={3} value={form.description}
  onChange={e => setForm((f: any) => ({ ...f, description: e.target.value }))}
  className={`${inputCls} resize-none`} />
  </div>

  <div className="flex items-center gap-3">
  <input type="checkbox" id="rx" checked={form.requiresPrescription}
  onChange={e => setForm((f: any) => ({ ...f, requiresPrescription: e.target.checked }))}
  className="w-4 h-4 rounded" />
  <label htmlFor="rx" className="text-sm font-medium text-ink">{t('inventory.requiresPrescription')}</label>
  </div>

  <div className="flex gap-3 pt-2">
  <button type="button" onClick={() => router.push('/branch/inventory')}
  className="flex-1 py-2.5 rounded-control text-sm font-semibold border border-rule text-muted hover:bg-canvas transition-all">
  Cancel
  </button>
  <button type="submit" disabled={saving}
  className="flex-1 py-2.5 rounded-control text-sm font-semibold text-white transition-all disabled:opacity-50"
  style={{ backgroundColor: TEAL }}>
  {saving ? t('branch.saving') : t('common.saveChanges')}
  </button>
  </div>
  </form>
  </div>
  );
}
