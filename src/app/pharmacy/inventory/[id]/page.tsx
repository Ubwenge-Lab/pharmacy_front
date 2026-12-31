// frontend/src/app/pharmacy/inventory/[id]/page.tsx
'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import type { MedicationDetail, MedicationForm } from '@/types';
import toast from 'react-hot-toast';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { ArrowLeftIcon, PencilIcon, TrashIcon } from '@heroicons/react/24/outline';
import { FDA_CATEGORIES } from '@/lib/constants';
import { getErrorMessage } from '@/lib/errorHandler';
import { formatCurrency } from '@/lib/currency';
import { Button, Dialog, Field, Input, Panel, Tag } from '@/components/ui';

/**
 * One medication, read first and edited in place.
 *
 * Two corrections:
 *
 *  1. The page drew its own PharmacySidebar, Topbar and SupportBot inside the
 *     pharmacy layout, so the shell rendered twice - two sidebars, two headers.
 *     It now renders content only.
 *  2. Saving silently dropped the manufacturer and the expiry date: both were
 *     editable in the form and neither was in the PUT body, so an edit looked
 *     saved and was not.
 */

const selectClasses =
  'min-h-10 w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-sm text-ink ' +
  'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30';

function ReadOnly({ value }: { value: string | number | null | undefined }) {
  const empty = value === null || value === undefined || value === '';
  return <p className={empty ? 'text-[14px] text-muted' : 'text-[14px] text-ink'}>{empty ? '—' : value}</p>;
}

export default function EditMedicationPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [med, setMed] = useState<MedicationDetail | null>(null);
  const [form, setForm] = useState<MedicationForm>({} as MedicationForm);

  const fetchMedication = useCallback(async () => {
    try {
      const res = await api.get(`/medications/${params.id}`);
      const m = res.data?.data ?? res.data;
      setMed(m);
      setForm({
        name: m.name || '',
        category: m.category || FDA_CATEGORIES[0],
        dosage: m.chemicalName || m.dosage || '',
        description: m.description || '',
        unitPrice: m.unitPrice ?? m.price ?? '',
        quantityInStock: m.quantityInStock ?? m.quantity ?? '',
        lowStockThreshold: m.lowStockThreshold ?? '10',
        requiresPrescription: m.requiresPrescription || false,
        manufacturer: m.manufacturer || '',
        expiryDate: m.expiryDate ? new Date(m.expiryDate).toISOString().split('T')[0] : '',
      });
    } catch {
      toast.error(t('errors.failedToLoadMedication', 'Could not load this medication.'));
    } finally {
      setLoading(false);
    }
  }, [params.id, t]);

  useEffect(() => {
    fetchMedication();
  }, [fetchMedication]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put(`/medications/${params.id}`, {
        name: form.name,
        category: form.category,
        chemicalName: form.dosage || undefined,
        description: form.description || undefined,
        price: parseFloat(String(form.unitPrice ?? '0')),
        quantity: parseInt(String(form.quantityInStock ?? '0')),
        lowStockThreshold: parseInt(String(form.lowStockThreshold)),
        requiresPrescription: form.requiresPrescription,
        // both were edited on this screen and never sent
        manufacturer: form.manufacturer || undefined,
        expiryDate: form.expiryDate || undefined,
      });
      toast.success(t('success.medicationUpdated', 'Medication updated'));
      setEditing(false);
      fetchMedication();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/medications/${params.id}`);
      toast.success(t('success.medicationRemoved', 'Medication removed'));
      router.push('/pharmacy/inventory');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
      setConfirmRemove(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <LoadingSpinner />
      </div>
    );
  }

  if (!med) {
    return (
      <Panel className="p-6">
        <p className="text-[14px] text-muted">
          {t('errors.medicationNotFound', 'This medication no longer exists.')}
        </p>
        <Button variant="secondary" className="mt-3" onClick={() => router.push('/pharmacy/inventory')}>
          {t('inventory.backToInventory', 'Back to inventory')}
        </Button>
      </Panel>
    );
  }

  const qty = Number(form.quantityInStock ?? 0);
  const threshold = Number(form.lowStockThreshold || 10);
  const state = qty === 0 ? 'out' : qty <= threshold ? 'low' : 'ok';
  // the detail endpoint returns these two; the shared type has not caught up
  const detail = med as MedicationDetail & { chemicalName?: string; branch?: { name?: string } | null };

  return (
    <div className="space-y-3">
      <button
        onClick={() => router.push('/pharmacy/inventory')}
        className="flex items-center gap-1.5 text-[14px] text-muted transition-colors hover:text-ink"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden />
        {t('inventory.backToInventory', 'Back to inventory')}
      </button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[20px] leading-tight tracking-[-0.02em] text-ink">
            {med.name}
            <Tag tone={state === 'out' ? 'alert' : state === 'low' ? 'action' : 'positive'} className="ml-2 align-middle">
              {state === 'out' ? 'out of stock' : state === 'low' ? 'below threshold' : 'in stock'}
            </Tag>
          </h1>
          <p className="mt-0.5 text-[14px] text-muted">
            {[detail.chemicalName, detail.category, detail.branch?.name].filter(Boolean).join(' · ') || 'no category recorded'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {!editing ? (
            <>
              <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                <PencilIcon className="h-3.5 w-3.5" aria-hidden />
                {t('common.edit', 'Edit')}
              </Button>
              <Button size="sm" variant="quiet" onClick={() => setConfirmRemove(true)} disabled={deleting}>
                <TrashIcon className="h-3.5 w-3.5" aria-hidden />
                {t('common.remove', 'Remove')}
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" loading={saving} onClick={handleSave}>
                {saving ? t('common.saving', 'Saving') : t('common.saveChanges', 'Save changes')}
              </Button>
              <Button
                size="sm"
                variant="quiet"
                onClick={() => {
                  setEditing(false);
                  fetchMedication();
                }}
              >
                {t('common.cancel', 'Cancel')}
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_260px] lg:items-start">
        <Panel className="p-3.5">
          <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
            {t('inventory.medicationInfo', 'Medication')}
          </h2>

          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Field id="med-name" label={t('common.name', 'Name')}>
              {editing ? (
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              ) : (
                <ReadOnly value={form.name} />
              )}
            </Field>

            <Field id="med-category" label={t('pharmacy.category', 'Category')}>
              {editing ? (
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className={selectClasses}
                >
                  {FDA_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              ) : (
                <ReadOnly value={form.category} />
              )}
            </Field>

            <Field id="med-dosage" label={t('inventory.dosageStrength', 'Dosage / strength')}>
              {editing ? (
                <Input value={form.dosage} onChange={(e) => setForm({ ...form, dosage: e.target.value })} />
              ) : (
                <ReadOnly value={form.dosage} />
              )}
            </Field>

            <Field id="med-manufacturer" label={t('inventory.manufacturer', 'Manufacturer')}>
              {editing ? (
                <Input
                  value={form.manufacturer}
                  onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                />
              ) : (
                <ReadOnly value={form.manufacturer} />
              )}
            </Field>

            <Field id="med-price" label={t('inventory.unitPriceRwf', 'Unit price')}>
              {editing ? (
                <Input
                  type="number"
                  min={0}
                  value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                />
              ) : (
                <ReadOnly value={formatCurrency(Number(form.unitPrice))} />
              )}
            </Field>

            <Field id="med-expiry" label={t('inventory.expiryDate', 'Expiry date')}>
              {editing ? (
                <Input
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                />
              ) : (
                <ReadOnly value={form.expiryDate} />
              )}
            </Field>

            <Field id="med-description" label={t('inventory.description', 'Description')} className="sm:col-span-2">
              {editing ? (
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={3}
                  className="w-full resize-none rounded-control border border-rule-strong bg-tile px-3 py-2 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30"
                />
              ) : (
                <ReadOnly value={form.description} />
              )}
            </Field>
          </div>
        </Panel>

        <div className="space-y-2.5">
          <Panel className="p-3.5">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('pOwn.stock', 'Stock')}</h2>

            <div className="mt-2.5 space-y-2.5">
              <Field id="med-qty" label={t('inventory.quantityInStock', 'On hand')}>
                {editing ? (
                  <Input
                    type="number"
                    min={0}
                    value={form.quantityInStock}
                    onChange={(e) => setForm({ ...form, quantityInStock: e.target.value })}
                  />
                ) : (
                  <p className="text-[15px] font-semibold tabular-nums text-ink">
                    {qty} <span className="text-[12px] font-normal text-muted">{t('pOwn.units', 'units')}</span>
                  </p>
                )}
              </Field>

              <Field id="med-threshold" label={t('pharmacy.lowStockThreshold', 'Reorder at')}>
                {editing ? (
                  <Input
                    type="number"
                    min={1}
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                  />
                ) : (
                  <p className="text-[14px] tabular-nums text-ink">
                    {threshold} <span className="text-[12px] text-muted">{t('pOwn.units', 'units')}</span>
                  </p>
                )}
              </Field>

              <div className="rounded-control border border-rule bg-canvas px-2.5 py-2">
                <p className="text-[12px] uppercase tracking-[0.06em] text-muted">
                  {t('inventory.stockValue', 'Stock value')}
                </p>
                <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-ink">
                  {formatCurrency(qty * Number(form.unitPrice || 0))}
                </p>
              </div>
            </div>
          </Panel>

          <Panel className="p-3.5">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('inventory.dispensing', 'Dispensing')}
            </h2>
            {editing ? (
              <label className="mt-2 flex min-h-10 cursor-pointer items-center gap-2 text-[14px] text-ink">
                <input
                  type="checkbox"
                  checked={form.requiresPrescription}
                  onChange={(e) => setForm({ ...form, requiresPrescription: e.target.checked })}
                  className="h-4 w-4 accent-[var(--color-action)]"
                />
                {t('inventory.requiresPrescription', 'Requires a prescription')}
              </label>
            ) : (
              <div className="mt-2">
                <Tag tone={form.requiresPrescription ? 'action' : 'neutral'}>
                  {form.requiresPrescription ? 'prescription required' : 'over the counter'}
                </Tag>
              </div>
            )}
          </Panel>
        </div>
      </div>

      <Dialog
        open={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title={`${t('inventory.removeTitle', 'Remove')} ${med.name}?`}
        description={t(
          'inventory.removeBody',
          'It stops appearing in inventory and cannot be sold. Past orders keep their record.',
        )}
        footer={
          <>
            <Button variant="quiet" onClick={() => setConfirmRemove(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button variant="danger" onClick={handleDelete} loading={deleting}>
              {deleting ? t('common.removing', 'Removing') : t('common.remove', 'Remove')}
            </Button>
          </>
        }
      />
    </div>
  );
}
