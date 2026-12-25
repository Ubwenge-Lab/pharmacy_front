// src/app/pharmacy/branches/new/page.tsx

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import PageHeader from '@/components/shell/PageHeader';
import { Button, Field, Input, Panel, StickyActions } from '@/components/ui';
import { validateBranchForm, type BranchFormValues } from '@/lib/branchForm';
import { useTranslation } from 'react-i18next';

const EMPTY: BranchFormValues = { name: '', address: '', phone: '', branchManagerEmail: '', latitude: '', longitude: '' };

/**
 * Add a branch. The API creates the branch and invites its manager by email;
 * the list at /pharmacy/branches loads fresh on arrival, so the new branch is
 * there without a manual reload.
 */
export default function NewBranchPage() {
  const { t } = useTranslation();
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
  });

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error(t('pOwn.thisBrowserCannotShareA', 'This browser cannot share a location. Enter the coordinates by hand.'));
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
        toast.error(t('pOwn.locationWasNotSharedEnter', 'Location was not shared. Enter the coordinates by hand.'));
      },
      { timeout: 8000 },
    );
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, address: true, phone: true, branchManagerEmail: true, latitude: true, longitude: true });
    if (Object.keys(errors).length > 0) {
      // send the cursor to the first field that needs attention
      const order: Array<[keyof BranchFormValues, string]> = [
        ['name', 'branch-name'], ['address', 'branch-address'], ['phone', 'branch-phone'],
        ['branchManagerEmail', 'branch-manager'], ['latitude', 'branch-lat'], ['longitude', 'branch-lng'],
      ];
      const first = order.find(([key]) => errors[key]);
      if (first) document.getElementById(first[1])?.focus();
      return;
    }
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
      toast.success(t('pOwn.vWasAddedItsManager', { defaultValue: '{{v}} was added. Its manager has been invited.', v: values.name.trim() }));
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
        eyebrow={t('pOwn.pharmacyBranches', 'Pharmacy - branches')}
        title={t('pOwn.addABranch', 'Add a branch')}
        lede={t('pOwn.weEmailTheBranchManager', 'We email the branch manager an invitation with a temporary password.')}
        actions={
          <Link href="/pharmacy/branches" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action hover:underline">
            {t('pOwn.backToBranches', 'Back to branches')}
          </Link>
        }
      />
      <Panel className="p-4">
        <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field id="branch-name" label={t('pOwn.branchName', 'Branch name')} hint={t('pOwn.asPatientsWillSeeIt', 'As patients will see it, for example Kimironko branch.')} error={shown('name')} className="sm:col-span-2">
            <Input autoComplete="off" {...bind('name')} />
          </Field>
          <Field id="branch-address" label={t('pOwn.address', 'Address')} error={shown('address')} className="sm:col-span-2">
            <Input autoComplete="street-address" {...bind('address')} />
          </Field>
          <Field id="branch-phone" label={t('pOwn.phone', 'Phone')} hint={t('pOwn.withTheCountryCodeFor', 'With the country code, for example +250 788 000 000.')} error={shown('phone')}>
            <Input type="tel" autoComplete="tel" placeholder="+250" {...bind('phone')} />
          </Field>
          <Field id="branch-manager" label={t('pOwn.managerEmail', 'Manager email')} hint={t('pOwn.theInvitationIsSentHere', 'The invitation is sent here.')} error={shown('branchManagerEmail')}>
            <Input type="email" autoComplete="off" {...bind('branchManagerEmail')} />
          </Field>
          <Field id="branch-lat" label={t('pOwn.latitude', 'Latitude')} hint={t('pOwn.degreesBetween90And90', 'Degrees, between -90 and 90')} error={shown('latitude')}>
            <Input inputMode="decimal" {...bind('latitude')} />
          </Field>
          <Field id="branch-lng" label={t('pOwn.longitude', 'Longitude')} hint={t('pOwn.degreesBetween180And180', 'Degrees, between -180 and 180')} error={shown('longitude')}>
            <Input inputMode="decimal" {...bind('longitude')} />
          </Field>
          <div className="sm:col-span-2">
            <Button type="button" variant="secondary" size="sm" onClick={useMyLocation} loading={locating}>
              {t('pOwn.useMyCurrentLocation', 'Use my current location')}
            </Button>
          </div>
          <div className="sm:col-span-2">
            <StickyActions>
              <Button type="button" variant="quiet" onClick={() => router.push('/pharmacy/branches')}>
                {t('pOwn.cancel', 'Cancel')}
              </Button>
              <Button type="submit" loading={saving}>
                {t('pOwn.addBranch', 'Add branch')}
              </Button>
            </StickyActions>
          </div>
        </form>
      </Panel>
    </div>
  );
}
