// src/app/pharmacy/branches/new/page.tsx

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import PageHeader from '@/components/shell/PageHeader';
import { Button, Field, Input, Panel } from '@/components/ui';
import { validateBranchForm, type BranchFormValues } from '@/lib/branchForm';

const EMPTY: BranchFormValues = { name: '', address: '', phone: '', branchManagerEmail: '', latitude: '', longitude: '' };

/**
 * Add a branch. The API creates the branch and invites its manager by email;
 * the list at /pharmacy/branches loads fresh on arrival, so the new branch is
 * there without a manual reload.
 */
export default function NewBranchPage() {
  const router = useRouter();
  const [values, setValues] = useState<BranchFormValues>(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<keyof BranchFormValues, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  const errors = validateBranchForm(values);
  const shown = (key: keyof BranchFormValues) => (touched[key] ? errors[key] : undefined);

  const bind = (key: keyof BranchFormValues) => ({
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValues((v) => ({ ...v, [key]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [key]: true })),
    className: 'min-h-[44px] sm:min-h-10',
  });

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error('This browser cannot share a location. Enter the coordinates by hand.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValues((v) => ({ ...v, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setLocating(false);
      },
      () => {
        setLocating(false);
        toast.error('Location was not shared. Enter the coordinates by hand.');
      },
      { timeout: 8000 },
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, address: true, phone: true, branchManagerEmail: true, latitude: true, longitude: true });
    if (Object.keys(errors).length > 0) return;
    setSaving(true);
    try {
      await api.post('/branches/create', {
        name: values.name.trim(),
        address: values.address.trim(),
        phone: values.phone.trim(),
        branchManagerEmail: values.branchManagerEmail.trim().toLowerCase(),
        latitude: Number(values.latitude),
        longitude: Number(values.longitude),
      });
      toast.success(`${values.name.trim()} was added. Its manager has been invited.`);
      router.push('/pharmacy/branches');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-3">
      <PageHeader
        eyebrow="Pharmacy - branches"
        title="Add a branch"
        lede="We email the branch manager an invitation with a temporary password."
        actions={
          <Link href="/pharmacy/branches" className="inline-flex min-h-[44px] items-center text-[11.5px] font-semibold text-action hover:underline sm:min-h-8">
            Back to branches
          </Link>
        }
      />
      <Panel className="p-4">
        <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="branch-name" label="Branch name" error={shown('name')} className="sm:col-span-2">
            <Input autoComplete="off" {...bind('name')} />
          </Field>
          <Field id="branch-address" label="Address" error={shown('address')} className="sm:col-span-2">
            <Input autoComplete="street-address" {...bind('address')} />
          </Field>
          <Field id="branch-phone" label="Phone" error={shown('phone')}>
            <Input type="tel" autoComplete="tel" {...bind('phone')} />
          </Field>
          <Field id="branch-manager" label="Manager email" error={shown('branchManagerEmail')}>
            <Input type="email" autoComplete="off" {...bind('branchManagerEmail')} />
          </Field>
          <Field id="branch-lat" label="Latitude" hint="Between -90 and 90" error={shown('latitude')}>
            <Input inputMode="decimal" {...bind('latitude')} />
          </Field>
          <Field id="branch-lng" label="Longitude" hint="Between -180 and 180" error={shown('longitude')}>
            <Input inputMode="decimal" {...bind('longitude')} />
          </Field>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <Button type="button" variant="secondary" size="sm" onClick={useMyLocation} loading={locating} className="min-h-[44px] sm:min-h-8">
              Use my current location
            </Button>
            <span className="flex-1" />
            <Button type="button" variant="quiet" size="sm" onClick={() => router.push('/pharmacy/branches')} className="min-h-[44px] sm:min-h-8">
              Cancel
            </Button>
            <Button type="submit" size="sm" loading={saving} className="min-h-[44px] sm:min-h-8">
              Add branch
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  );
}
