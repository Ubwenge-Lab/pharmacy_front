'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import { Button, Drawer, Field, Input } from '@/components/ui';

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
    if (!clean) { setError('Give the department a name.'); return; }
    if (clean.length > 80) { setError('Department names are 80 characters or fewer.'); return; }
    setSaving(true);
    try {
      const res = await api.post(`/hospitals/${hospitalId}/departments`, { name: clean });
      const created = (res.data as { name?: string } | undefined)?.name ?? clean;
      notifySuccess(`${created} added to departments`);
      onSaved();
      onClose();
    } catch (err) {
      notifyError(err, 'The department could not be added.');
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
      title="Add a department"
      subtitle="It appears in the list right away, even before a doctor is posted to it."
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={close} disabled={saving}>Cancel</Button>
          <Button className="flex-1" onClick={save} loading={saving} disabled={saving}>Save department</Button>
        </div>
      }
    >
      <Field id="dept-name" label="Department name" hint="e.g. Dermatology, Physiotherapy. Unique at this hospital." error={error ?? undefined}>
        <Input
          value={name}
          maxLength={80}
          autoComplete="off"
          onChange={(e) => { setName(e.target.value); setError(null); }}
          placeholder="Department name"
        />
      </Field>
    </Drawer>
  );
}
