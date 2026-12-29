'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { Button, Dialog } from '@/components/ui';
import { Field, Input, Textarea } from '@/components/ui/Input';
import ResendSignInDetails from './ResendSignInDetails';
import { useHospitalId } from '@/lib/hospital';
import { roleLabel } from '@/lib/statusLabels';
import {
  EMPTY_STAFF_FORM, STAFF_ROLES, assignableDepartments, buildStaffBody, mapOnboardError, validateStaff,
  type DepartmentOption, type StaffErrors, type StaffForm, type StaffRole,
} from '@/lib/hospitalStaffOnboard';

/**
 * Hospital admin: create a doctor, nurse or receptionist (POST /auth/onboard/hospital-staff).
 * The API emails a temporary password and never returns it; this screen never sees or shows one.
 * The response says whether the email went out (emailSent); the success state reports exactly that, and when it did not,
 * offers "Resend sign-in details" using the staffId from the response.
 * Optional department: only departments with a real (UUID) id are offered.
 */
export default function AddStaffDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: () => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState<StaffForm>(EMPTY_STAFF_FORM);
  const [errors, setErrors] = useState<StaffErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; email: string; emailSent: boolean; staffId: string | null } | null>(null);
  const hospitalId = useHospitalId();
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);

  useEffect(() => {
    if (!open || !hospitalId) return;
    let live = true;
    api.get(`/hospitals/${hospitalId}/departments`)
      .then((res) => { if (live) setDepartments(assignableDepartments(res.data)); })
      .catch(() => { if (live) setDepartments([]); });
    return () => { live = false; };
  }, [open, hospitalId]);

  const set = <K extends keyof StaffForm>(k: K, v: StaffForm[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const close = () => {
    if (busy) return;
    setForm(EMPTY_STAFF_FORM); setErrors({}); setFormError(null); setDone(null);
    onClose();
  };
  const another = () => { setForm(EMPTY_STAFF_FORM); setErrors({}); setFormError(null); setDone(null); };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setFormError(null);
    const found = validateStaff(form);
    if (Object.keys(found).length) { setErrors(found); return; }
    setBusy(true);
    try {
      const res = await api.post('/auth/onboard/hospital-staff', buildStaffBody(form));
      setDone({ name: `${form.firstName.trim()} ${form.lastName.trim()}`, email: form.email.trim(), emailSent: res?.data?.emailSent === true, staffId: typeof res?.data?.staffId === 'string' ? res.data.staffId : null });
      onCreated();
    } catch (err) {
      const failure = mapOnboardError(err);
      if (failure.kind === 'field') setErrors({ [failure.field]: failure.key });
      else setFormError(failure.detail ? `${t(failure.key)} ${failure.detail}` : t(failure.key));
    } finally {
      setBusy(false);
    }
  };

  const err = (k: keyof StaffErrors) => (errors[k] ? t(errors[k] as string) : undefined);

  if (done) {
    return (
      <Dialog
        open={open}
        onClose={close}
        title={t('addStaff.doneTitle', { name: done.name })}
        footer={
          <>
            <Button variant="secondary" onClick={another}>{t('addStaff.addAnother')}</Button>
            <Button onClick={close}>{t('addStaff.done')}</Button>
          </>
        }
      >
        <div role="status" className="space-y-2 text-[14px] leading-relaxed text-ink">
          {done.emailSent ? (
            <p>{t('addStaff.doneBody', { email: done.email })}</p>
          ) : (
            <>
              <p className="rounded-control border border-alert bg-accent-wash px-3 py-2 text-alert">{t('addStaff.doneNotSent')}</p>
              <p className="text-muted">{t('addStaff.doneNotSentHint', { email: done.email })}</p>
              {done.staffId && <ResendSignInDetails staffId={done.staffId} onDone={onCreated} />}
            </>
          )}
          <p className="text-muted">{t('addStaff.doneHint')}</p>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onClose={close} title={t('addStaff.title')} description={t('addStaff.lede')} className="sm:max-w-[520px]">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        {formError && (
          <p role="alert" className="rounded-control border border-alert bg-accent-wash px-3 py-2 text-[14px] text-alert">{formError}</p>
        )}
        <Field id="as-role" label={t('addStaff.role')}>
          <select value={form.role} onChange={(e) => set('role', e.target.value as StaffRole)} className="min-h-11 w-full">
            {STAFF_ROLES.map((r) => <option key={r} value={r}>{roleLabel(t, r)}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="as-first" label={t('addStaff.firstName')} error={err('firstName')}>
            <Input autoComplete="off" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
          </Field>
          <Field id="as-last" label={t('addStaff.lastName')} error={err('lastName')}>
            <Input autoComplete="off" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
          </Field>
        </div>
        <Field id="as-email" label={t('addStaff.email')} error={err('email')}>
          <Input type="email" inputMode="email" autoComplete="off" value={form.email} onChange={(e) => set('email', e.target.value)} />
        </Field>
        <Field id="as-phone" label={t('addStaff.phone')} hint={t('addStaff.optional')}>
          <Input type="tel" inputMode="tel" autoComplete="off" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
        </Field>
        {departments.length > 0 && (
          <Field id="as-dept" label={t('addStaff.department')} hint={t('addStaff.optional')}>
            <select value={form.departmentId} onChange={(e) => set('departmentId', e.target.value)} className="min-h-11 w-full">
              <option value="">{t('addStaff.noDepartment')}</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </Field>
        )}
        {form.role === 'DOCTOR' && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field id="as-spec" label={t('addStaff.specialization')} error={err('specialization')}>
                <Input autoComplete="off" value={form.specialization} onChange={(e) => set('specialization', e.target.value)} />
              </Field>
              <Field id="as-license" label={t('addStaff.licenseNumber')} error={err('licenseNumber')}>
                <Input autoComplete="off" value={form.licenseNumber} onChange={(e) => set('licenseNumber', e.target.value)} />
              </Field>
            </div>
            <Field id="as-bio" label={t('addStaff.bio')} hint={t('addStaff.optional')}>
              <Textarea value={form.bio} onChange={(e) => set('bio', e.target.value)} />
            </Field>
          </>
        )}
        <div className="sticky bottom-0 -mx-4 -mb-4 mt-1 flex flex-col-reverse gap-2 border-t border-rule bg-tile px-4 py-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={close} disabled={busy}>{t('addStaff.cancel')}</Button>
          <Button type="submit" loading={busy}>{t('addStaff.submit')}</Button>
        </div>
      </form>
    </Dialog>
  );
}
