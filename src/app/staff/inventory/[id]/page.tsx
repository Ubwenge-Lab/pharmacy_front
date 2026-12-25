'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import type { MedicationDetail, MedicationForm } from '@/types';
import toast from 'react-hot-toast';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { useAuth } from '@/context/AuthContext';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import PageHeader from '@/components/shell/PageHeader';
import { Button, Panel } from '@/components/ui';
import { formatCurrency } from '@/lib/currency';
import { FDA_CATEGORIES } from '@/lib/constants';
import { getErrorMessage } from '@/lib/errorHandler';

export default function StaffEditMedicationPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [med, setMed] = useState<MedicationDetail | null>(null);
  const [form, setForm] = useState<MedicationForm>({} as MedicationForm);

  useEffect(() => {
    if (user?.role === 'CASHIER') router.replace('/staff/inventory');
  }, [user, router]);
  useEffect(() => { fetchMedication(); }, [params.id]);
  if (user?.role === 'CASHIER') return null;

  const fetchMedication = async () => {
    try {
      // GET /medications/:id is public — no role restriction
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
      // PUT /medications/:id — Role.PHARMACIST now permitted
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
      router.push('/staff/inventory');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const inputCls = 'min-h-[44px] w-full rounded-control border border-rule bg-tile px-3 py-2 text-[14px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 sm:min-h-9';
  const labelCls = 'mb-1 block text-[12px] font-semibold uppercase tracking-[0.14em] text-muted';
  const sectionCls = 'text-[12px] font-semibold uppercase tracking-[0.14em] text-muted';

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;

  const qty = Number(med?.quantity ?? 0);
  const threshold = Number(med?.lowStockThreshold ?? 10);
  const state = qty <= 0 ? t('sPos.outOfStock', 'Out of stock') : qty <= threshold ? t('sPos.low', 'Low') : t('sPos.healthy', 'Healthy');

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-3xl space-y-3">
      <button type="button" onClick={() => router.push('/staff/inventory')} className="flex min-h-[44px] items-center gap-1.5 text-[14px] text-muted transition-colors duration-100 hover:text-ink sm:min-h-0">
        <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden /> {t('sPos.backToInventory', 'Back to inventory')}
      </button>

      <PageHeader
        eyebrow={t('sPos.staffStock', 'Staff - stock')}
        title={med?.name ?? t('staff.editMedication', 'Edit medication')}
        lede={t('staff.editMedication', 'Edit medication')}
        facts={[
          { label: t('sPos.stock', 'Stock'), value: String(qty) },
          { label: t('sPos.price', 'Price'), value: formatCurrency(Number(med?.price ?? 0)) },
          { label: t('sPos.reorderAt', 'Reorder at'), value: String(threshold) },
          { label: t('sPos.state', 'State'), value: state },
        ]}
      />

      <Panel className="space-y-3 p-4">
        <h2 className={sectionCls}>{t('sPos.identity', 'Identity')}</h2>
        <div>
          <label htmlFor="m-name" className={labelCls}>{t('sPos.medicationName', 'Medication name')} <span className="text-alert">*</span></label>
          <input id="m-name" type="text" required value={form.name} onChange={e => setForm((f: any) => ({ ...f, name: e.target.value }))} className={inputCls} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="m-chem" className={labelCls}>{t('inventory.chemicalName', 'Chemical name')}</label>
            <input id="m-chem" type="text" value={form.chemicalName} onChange={e => setForm((f: any) => ({ ...f, chemicalName: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label htmlFor="m-cat" className={labelCls}>{t('sPos.category', 'Category')} <span className="text-alert">*</span></label>
            <select id="m-cat" required value={form.category} onChange={e => setForm((f: any) => ({ ...f, category: e.target.value }))} className={inputCls}>
              {FDA_CATEGORIES.map(c => <option key={c} value={c}>{t('medicationCategories.' + c) || c}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="m-desc" className={labelCls}>{t('inventory.description', 'Description')}</label>
          <textarea id="m-desc" rows={3} value={form.description} onChange={e => setForm((f: any) => ({ ...f, description: e.target.value }))} className={`${inputCls} resize-none`} />
        </div>
      </Panel>

      <Panel className="space-y-3 p-4">
        <h2 className={sectionCls}>{t('sPos.stockAndPrice', 'Stock and price')}</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="m-price" className={labelCls}>{t('sPos.priceRwf', 'Price (RWF)')} <span className="text-alert">*</span></label>
            <input id="m-price" type="number" required min="0" step="any" value={form.price} onChange={e => setForm((f: any) => ({ ...f, price: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label htmlFor="m-qty" className={labelCls}>{t('sPos.quantityUnits', 'Quantity (units)')} <span className="text-alert">*</span></label>
            <input id="m-qty" type="number" required min="0" value={form.quantity} onChange={e => setForm((f: any) => ({ ...f, quantity: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label htmlFor="m-low" className={labelCls}>{t('inventory.lowStockThresholdUnits', 'Reorder at (units)')}</label>
            <input id="m-low" type="number" min="1" value={form.lowStockThreshold} onChange={e => setForm((f: any) => ({ ...f, lowStockThreshold: e.target.value }))} className={inputCls} />
          </div>
        </div>
        <label htmlFor="rx" className="flex min-h-[44px] items-center gap-2 text-[14px] text-ink sm:min-h-0">
          <input type="checkbox" id="rx" checked={form.requiresPrescription} onChange={e => setForm((f: any) => ({ ...f, requiresPrescription: e.target.checked }))} className="h-4 w-4 rounded accent-[var(--color-action)]" />
          {t('inventory.requiresPrescription', 'Requires a prescription')}
        </label>
      </Panel>

      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={() => router.push('/staff/inventory')} className="min-h-[44px] flex-1 sm:min-h-10">{t('sPos.cancel', 'Cancel')}</Button>
        <Button type="submit" loading={saving} className="min-h-[44px] flex-1 sm:min-h-10">{saving ? t('common.saving', 'Saving') : t('common.saveChanges', 'Save changes')}</Button>
      </div>
    </form>
  );
}
