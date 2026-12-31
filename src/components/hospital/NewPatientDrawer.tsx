'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { notifyError } from '@/lib/notify';
import { Button, Drawer, Field, Input } from '@/components/ui';
import { field, label } from './portalKit';
import { useTranslation } from 'react-i18next';

interface FormState {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  dateOfBirth: string;
  gender: string;
  nationalId: string;
  address: string;
  insuranceProvider: string;
  insurancePolicy: string;
  insuranceMemberId: string;
  insuranceCoverage: string;
}

const EMPTY: FormState = {
  firstName: '', lastName: '', phone: '', email: '', dateOfBirth: '', gender: '',
  nationalId: '', address: '', insuranceProvider: '', insurancePolicy: '',
  insuranceMemberId: '', insuranceCoverage: '',
};

export interface CreatedPatient {
  name: string;
  mrn: string;
  email: string;
  temporaryPassword: string;
}

/**
 * Create a patient at the front desk (POST /hospitals/:id/patients).
 * One call makes the sign-in account, the profile and the hospital record
 * number. The temporary password is shown once on the success step.
 */
export default function NewPatientDrawer({
  open,
  hospitalId,
  onClose,
  onCreated,
}: {
  open: boolean;
  hospitalId: string | undefined;
  onClose: () => void;
  onCreated: (patient: CreatedPatient) => void;
}) {
  const { t } = useTranslation();
  const [form, setForm] = useState<FormState>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<CreatedPatient | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(EMPTY);
      setErrors({});
      setCreated(null);
      setCopied(false);
    }
  }, [open]);

  const set = (key: keyof FormState) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: '' }));
  };

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!form.firstName.trim()) next.firstName = 'First name is required';
    if (!form.lastName.trim()) next.lastName = 'Last name is required';
    if (form.phone.trim().length < 7) next.phone = 'Enter the phone number (at least 7 digits)';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email';
    if (form.insuranceCoverage.trim() !== '') {
      const n = Number(form.insuranceCoverage);
      if (!Number.isInteger(n) || n < 0 || n > 100) next.insuranceCoverage = 'Whole number from 0 to 100';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function save() {
    if (saving || !hospitalId || !validate()) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
      };
      if (form.dateOfBirth) payload.dateOfBirth = form.dateOfBirth;
      if (form.gender) payload.gender = form.gender;
      if (form.address.trim()) payload.address = form.address.trim();
      if (form.nationalId.trim()) payload.nationalId = form.nationalId.trim();
      if (form.insuranceProvider.trim()) payload.insuranceProvider = form.insuranceProvider.trim();
      if (form.insurancePolicy.trim()) payload.insurancePolicy = form.insurancePolicy.trim();
      if (form.insuranceMemberId.trim()) payload.insuranceMemberId = form.insuranceMemberId.trim();
      if (form.insuranceCoverage.trim() !== '') payload.insuranceCoverage = Number(form.insuranceCoverage);

      const res = await api.post(`/hospitals/${hospitalId}/patients`, payload);
      const data = (res.data ?? {}) as { mrn?: string; email?: string; temporaryPassword?: string };
      const record: CreatedPatient = {
        name: `${form.firstName.trim()} ${form.lastName.trim()}`,
        mrn: String(data.mrn ?? ''),
        email: String(data.email ?? form.email.trim()),
        temporaryPassword: String(data.temporaryPassword ?? ''),
      };
      setCreated(record);
      onCreated(record);
    } catch (err) {
      notifyError(err, t('lfNewPatientDrawer.thePatientCouldNotBe', 'The patient could not be created.'));
    } finally {
      setSaving(false);
    }
  }

  function close() {
    if (saving) return;
    onClose();
  }

  async function copyCredentials() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(`Email: ${created.email}\nTemporary password: ${created.temporaryPassword}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const credentialRow = (name: string, value: string, mono?: boolean) => (
    <div className="min-w-0">
      <p className={label}>{name}</p>
      <p className={`mt-0.5 break-all text-[14px] text-ink ${mono ? 'font-mono tracking-[0.04em]' : ''}`}>{value || t('hosA.notProvided', 'Not provided')}</p>
    </div>
  );

  return (
    <Drawer
      open={open}
      onClose={close}
      title={created ? t('hosA.patientCreated', 'Patient created') : t('hosA.newPatient', 'New patient')}
      subtitle={
        created
          ? t('hosA.giveTheseDetailsToThe', 'Give these details to the patient. The password is shown only now.')
          : t('hosA.forAPatientWithNo', 'For a patient with no record yet. Staff are creating the account in person, so it can sign in straight away.')
      }
      footer={
        created ? (
          <Button className="w-full" onClick={close}>{t('hosA.done', 'Done')}</Button>
        ) : (
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={close} disabled={saving}>{t('hosA.cancel', 'Cancel')}</Button>
            <Button className="flex-1" onClick={save} loading={saving} disabled={saving}>{t('hosA.createPatient', 'Create patient')}</Button>
          </div>
        )
      }
    >
      {created ? (
        <div className="space-y-3">
          <div className="rounded-tile border border-action/30 bg-action/[0.06] px-3 py-2 text-[14px] text-ink">
            <span className="font-semibold">{created.name}</span> {t('hosA.isRegisteredAtThisHospital', 'is registered at this hospital.')}
          </div>
          <div className="rounded-tile border border-rule bg-tile p-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {credentialRow(t('lfNewPatientDrawer.recordNumber', 'Record number'), created.mrn, true)}
              {credentialRow('Sign-in email', created.email)}
            </div>
            <div className="mt-3 border-t border-rule pt-3">
              {credentialRow(t('lfNewPatientDrawer.temporaryPassword', 'Temporary password'), created.temporaryPassword, true)}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
              <p className="text-[12px] text-muted">{t('hosA.thePatientChangesItIn', 'The patient changes it in the app after signing in.')}</p>
              <button type="button" onClick={copyCredentials} className="rounded-tile border border-rule px-2.5 py-1 text-[12px] font-medium text-ink hover:border-action hover:text-action">
                {copied ? t('hosA.copied', 'Copied') : t('hosA.copyEmailAndPassword', 'Copy email and password')}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="np-first" label={t('hosA.firstName', 'First name')} error={errors.firstName || undefined}>
            <Input id="np-first" value={form.firstName} autoComplete="off" maxLength={80} onChange={(e) => set('firstName')(e.target.value)} />
          </Field>
          <Field id="np-last" label={t('hosA.lastName', 'Last name')} error={errors.lastName || undefined}>
            <Input id="np-last" value={form.lastName} autoComplete="off" maxLength={80} onChange={(e) => set('lastName')(e.target.value)} />
          </Field>
          <Field id="np-phone" label={t('hosA.phone', 'Phone')} error={errors.phone || undefined}>
            <Input id="np-phone" value={form.phone} autoComplete="off" maxLength={30} inputMode="tel" placeholder={t('hosA.n2507xxXxxXxx', '+250 7xx xxx xxx')} onChange={(e) => set('phone')(e.target.value)} />
          </Field>
          <Field id="np-email" label={t('hosA.email', 'Email')} hint={t('hosA.usedToSignIn', 'Used to sign in')} error={errors.email || undefined}>
            <Input id="np-email" type="email" value={form.email} autoComplete="off" maxLength={160} onChange={(e) => set('email')(e.target.value)} />
          </Field>
          <Field id="np-dob" label={t('hosA.dateOfBirth', 'Date of birth')}>
            <Input id="np-dob" type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth')(e.target.value)} />
          </Field>
          <div className="min-w-0">
            <label htmlFor="np-gender" className={label}>{t('hosA.gender', 'Gender')}</label>
            <select id="np-gender" value={form.gender} onChange={(e) => set('gender')(e.target.value)} className={`${field} mt-1`}>
              <option value="">{t('hosA.notRecorded', 'Not recorded')}</option>
              <option value="FEMALE">{t('hosA.female', 'Female')}</option>
              <option value="MALE">{t('hosA.male', 'Male')}</option>
              <option value="OTHER">{t('hosA.other', 'Other')}</option>
            </select>
          </div>
          <Field id="np-nid" label={t('hosA.nationalId', 'National ID')}>
            <Input id="np-nid" value={form.nationalId} autoComplete="off" maxLength={40} onChange={(e) => set('nationalId')(e.target.value)} />
          </Field>
          <Field id="np-address" label={t('hosA.address', 'Address')}>
            <Input id="np-address" value={form.address} autoComplete="off" maxLength={200} onChange={(e) => set('address')(e.target.value)} />
          </Field>
          <Field id="np-ins-provider" label={t('hosA.insuranceProvider', 'Insurance provider')}>
            <Input id="np-ins-provider" value={form.insuranceProvider} autoComplete="off" maxLength={120} placeholder={t('hosA.eGRssb', 'e.g. RSSB')} onChange={(e) => set('insuranceProvider')(e.target.value)} />
          </Field>
          <Field id="np-ins-policy" label={t('hosA.insurancePolicy', 'Insurance policy')}>
            <Input id="np-ins-policy" value={form.insurancePolicy} autoComplete="off" maxLength={120} onChange={(e) => set('insurancePolicy')(e.target.value)} />
          </Field>
          <Field id="np-ins-member" label={t('hosA.insuranceMemberId', 'Insurance member ID')}>
            <Input id="np-ins-member" value={form.insuranceMemberId} autoComplete="off" maxLength={120} onChange={(e) => set('insuranceMemberId')(e.target.value)} />
          </Field>
          <Field id="np-ins-cov" label={t('hosA.insuranceCoverage', 'Insurance coverage (%)')} hint={t('hosA.insurerShareOfTheBill', 'Insurer share of the bill')} error={errors.insuranceCoverage || undefined}>
            <Input id="np-ins-cov" type="number" min={0} max={100} step={1} inputMode="numeric" value={form.insuranceCoverage} onChange={(e) => set('insuranceCoverage')(e.target.value)} />
          </Field>
        </div>
      )}
    </Drawer>
  );
}
