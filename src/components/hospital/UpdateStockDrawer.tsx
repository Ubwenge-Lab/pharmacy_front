'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { Button, Drawer, Field, Input } from '@/components/ui';
import { buildStockUpdatePayload, drugLabel, stockUpdateError, type HospitalStockItem } from '@/lib/hospitalInventory';
import { useTranslation } from 'react-i18next';

/**
 * Change the quantity on hand or the reorder level of one hospital stock row.
 * PATCH /hospitals/:id/drug-stock/:drugId takes `qtyOnHand` and `reorderLevel`
 * (whole numbers, 0 or more) — the same route the pharmacy-side stock uses.
 */
export default function UpdateStockDrawer({
  open,
  hospitalId,
  item,
  onClose,
  onSaved,
}: {
  open: boolean;
  hospitalId: string | undefined;
  item: HospitalStockItem | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [qty, setQty] = useState('');
  const [reorder, setReorder] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && item) {
      setQty(String(item.quantity));
      setReorder(String(item.reorderLevel));
      setError(null);
    }
  }, [open, item]);

  async function save() {
    if (!item || !hospitalId || saving) return;
    const problem = stockUpdateError(qty, reorder);
    if (problem) { setError(problem); return; }
    setSaving(true);
    try {
      await api.patch(`/hospitals/${hospitalId}/drug-stock/${item.drugId}`, buildStockUpdatePayload(qty, reorder));
      notifySuccess(t('hosC.stockUpdatedFor', { defaultValue: 'Stock updated for {{name}}', name: drugLabel(item) }));
      onSaved();
      onClose();
    } catch (err) {
      notifyError(err, t('lfUpdateStockDrawer.theStockCouldNotBe', 'The stock could not be updated.'));
    } finally {
      setSaving(false);
    }
  }

  function close() {
    if (saving) return;
    onClose();
  }

  return (
    <Drawer
      open={open}
      onClose={close}
      title={t('hosA.updateStock', 'Update stock')}
      subtitle={item ? `${drugLabel(item)} \u00b7 ${item.drug?.dosageStrength ?? ''} ${item.drug?.dosageForm ?? ''}`.trim() : undefined}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={close} disabled={saving}>{t('hosA.cancel', 'Cancel')}</Button>
          <Button className="flex-1" onClick={save} loading={saving} disabled={saving}>{t('hosA.saveStock', 'Save stock')}</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <Field id="st-qty" label={t('hosA.quantityOnHand', 'Quantity on hand')} hint={t('hosA.unitsCurrentlyInTheHospital', 'Units currently in the hospital store.')} error={error ?? undefined}>
          <Input
            inputMode="numeric"
            autoComplete="off"
            value={qty}
            onChange={(e) => { setQty(e.target.value); setError(null); }}
          />
        </Field>
        <Field id="st-reorder" label={t('hosA.reorderLevel', 'Reorder level')} hint={t('hosA.theLowStockAlertFires', 'The low-stock alert fires when the quantity is at or below this.')}>
          <Input
            inputMode="numeric"
            autoComplete="off"
            value={reorder}
            onChange={(e) => { setReorder(e.target.value); setError(null); }}
          />
        </Field>
      </div>
    </Drawer>
  );
}
