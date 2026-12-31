'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { Button, Drawer, Field, Input } from '@/components/ui';
import { useTranslation } from 'react-i18next';

/**
 * Add a department to this hospital (POST /hospitals/:id/departments).
 * The same name is refused twice by the server (409); a blank or over-long
 * name is caught here first.
 */
export default function AddDepartmentDrawer({
  open,
  hospitalId,
  onClose,
  onSaved,
}: {
  open: boolean;
  hospitalId: string | undefined;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setError(null);
    }
  }, [open]);

  async function save() {
    if (saving || !hospitalId) return;
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) { setError(t('hosA.giveTheDepartmentAName', 'Give the department a name.')); return; }
    if (clean.length > 80) { setError(t('lfAddDepartmentDrawer.departmentNamesAre80Characters', 'Department names are 80 characters or fewer.')); return; }
    setSaving(true);
    try {
      const res = await api.post(`/hospitals/${hospitalId}/departments`, { name: clean });
      const created = (res.data as { name?: string } | undefined)?.name ?? clean;
      notifySuccess(t('hosC.deptAdded', { defaultValue: '{{name}} added to departments', name: created }));
      onSaved();
      onClose();
    } catch (err) {
      notifyError(err, t('lfAddDepartmentDrawer.theDepartmentCouldNotBe', 'The department could not be added.'));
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
      title={t('hosA.addADepartment', 'Add a department')}
      subtitle={t('hosA.itAppearsInTheList', 'It appears in the list right away, even before a doctor is posted to it.')}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={close} disabled={saving}>{t('hosA.cancel', 'Cancel')}</Button>
          <Button className="flex-1" onClick={save} loading={saving} disabled={saving}>{t('hosA.saveDepartment', 'Save department')}</Button>
        </div>
      }
    >
      <Field id="dept-name" label={t('hosA.departmentName', 'Department name')} hint={t('hosA.eGDermatologyPhysiotherapyUnique', 'e.g. Dermatology, Physiotherapy. Unique at this hospital.')} error={error ?? undefined}>
        <Input
          value={name}
          maxLength={80}
          autoComplete="off"
          onChange={(e) => { setName(e.target.value); setError(null); }}
          placeholder={t('hosA.departmentName', 'Department name')}
        />
      </Field>
    </Drawer>
  );
}
