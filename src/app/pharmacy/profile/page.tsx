'use client';

import { PosCapSetting } from '@/components/pos/PosCapSetting';
import { uiLang } from '@/lib/tr';
import { formatKigaliDate } from '@/lib/time';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  CameraIcon,
  DocumentTextIcon,
  ExclamationCircleIcon,
  PencilIcon,
} from '@heroicons/react/24/outline';
import api, { unwrapItem } from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { uploadFile, uploadErrorText } from '@/lib/uploads';
import type { PharmacyProfile } from '@/types';
import { Button, EmptyState, Field, Input, Panel, Tag } from '@/components/ui';

/**
 * The pharmacy's own record.
 *
 * Three things were wrong here beyond the paint:
 *
 *  1. "Cancel" left the edited name in the field - it only turned the editor off,
 *     so the screen showed a value that had never been saved.
 *  2. The approval badge was hard-coded green: a pharmacy awaiting approval was
 *     told it was approved.
 *  3. A failed profile load rendered a page of dashes with no explanation.
 */

const getInitials = (name = '') =>
  name
    .split(/\s+/)
    .filter((w) => !/^(dr|mr|mrs|ms|prof)\.?$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

const formatDate = (d: string) =>
  formatKigaliDate(d, uiLang());

export default function PharmacyProfilePage() {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<PharmacyProfile | null>(null);
  const [ownerName, setOwnerName] = useState('');
  const [savedName, setSavedName] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    api
      .get('/pharmacies/profile/me')
      .then((r) => {
        const d = unwrapItem<PharmacyProfile>(r.data);
        // Do NOT fall back to the pharmacy name: presenting a business name as
        // the owner's name is a different claim, and it read as one on screen.
        const name = d?.representativeName ?? d?.ownerName ?? '';
        setProfile(d);
        setOwnerName(name);
        setSavedName(name);
        setLogoUrl(d?.logoUrl ?? null);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/pharmacies/profile/me', { representativeName: ownerName });
      setSavedName(ownerName);
      setEditing(false);
      toast.success(t('common.changesSaved', 'Changes saved'));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      toast.error(t('upload.invalidImageType', 'Please upload a JPEG, PNG, or WebP image.'));
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('upload.imageTooLarge', 'Image must be under 5 MB.'));
      return;
    }

    setUploadingPhoto(true);
    try {
      // /upload/medication-image always answers with a data URI (small image), but read it the same way.
      const up = await uploadFile('medication-image', file);
      const newLogoUrl: string = up.ref;

      await api.put('/pharmacies/profile/me', { logoUrl: newLogoUrl });
      setLogoUrl(up.previewUrl); // display only; the saved value is newLogoUrl
      toast.success(t('pharmacyOwner.photoUpdated', 'Profile photo updated.'));
    } catch (err) {
      toast.error(uploadErrorText(err, t, getErrorMessage));
    } finally {
      setUploadingPhoto(false);
    }
  };

  if (loading) {
    return (
      <Panel className="p-6">
        <div className="space-y-1.5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-9 animate-pulse rounded bg-canvas" />
          ))}
        </div>
      </Panel>
    );
  }

  if (failed || !profile) {
    return (
      <Panel>
        <EmptyState
          title={t('pharmacyOwner.profileUnavailable', 'Could not load your profile')}
          description={t('pharmacyOwner.profileUnavailableHint', 'Reload the page, or sign out and back in.')}
        />
      </Panel>
    );
  }

  const initials = getInitials(ownerName);
  const licenseDate = profile.dateOfIncorporation ? new Date(profile.dateOfIncorporation) : null;
  const isExpired = licenseDate ? licenseDate < new Date() : false;
  const status = (profile as PharmacyProfile & { pharmacyStatus?: string }).pharmacyStatus;

  const registrationRows: { label: string; value: string; alert?: boolean }[] = [
    {
      label: t('pharmacyOwner.registrationNumber', 'RDB certificate'),
      value: profile.rdbCertificate ? t('common.onFile', 'on file') : '—',
    },
    {
      label: t('pharmacyOwner.approvalDate', 'Approved on'),
      value: profile.approvedAt ? formatDate(profile.approvedAt) : '—',
    },
    {
      label: t('pharmacyOwner.licenseExpiry', 'Incorporated'),
      value: licenseDate ? formatDate(profile.dateOfIncorporation as string) + (isExpired ? ' · expired' : '') : '—',
      alert: isExpired,
    },
  ];

  const docs = [
    profile.pharmacyLicense ? { label: t('pharmacyOwner.pharmacyLicense', 'Pharmacy licence'), value: profile.pharmacyLicense } : null,
    profile.rdbCertificate ? { label: t('pharmacyOwner.nationalId', 'RDB certificate'), value: profile.rdbCertificate } : null,
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div className="space-y-3">
      <div className="grid gap-2.5 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        {/* Identity */}
        <Panel className="p-4 text-center">
          <div className="relative mx-auto mb-3 w-fit">
            {logoUrl ? (
              <img src={logoUrl} alt={ownerName || t('pOwn.pharmacyLogo', 'Pharmacy logo')} className="h-20 w-20 rounded-full object-cover" />
            ) : (
              <div className="grid h-20 w-20 place-items-center rounded-full bg-action font-display text-xl italic text-white">
                {initials || '?'}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp"
              className="hidden"
              onChange={handlePhotoChange}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              className="absolute -bottom-2 -right-4 grid h-11 w-11 place-items-center rounded-full border border-rule bg-tile text-muted shadow-sm transition-colors hover:text-ink disabled:opacity-60"
              aria-label={t('pharmacyOwner.clickToUpdatePhoto', 'Change photo')}
              title={t('pharmacyOwner.clickToUpdatePhoto', 'Change photo')}
            >
              <CameraIcon className="h-3.5 w-3.5" aria-hidden />
            </button>
          </div>

          <p className="font-display text-[15px] leading-tight text-ink">{profile.name || '—'}</p>
          <p className="mt-0.5 text-[12px] text-muted">{t('pharmacyOwner.role', 'Pharmacy owner')}</p>

          {status && (
            <div className="mt-2 flex justify-center">
              <Tag tone={status === 'APPROVED' ? 'positive' : status === 'REJECTED' ? 'alert' : 'neutral'}>
                {status.toLowerCase()}
              </Tag>
            </div>
          )}

          <dl className="mt-3.5 space-y-2 border-t border-rule pt-3 text-left">
            {[
              { k: t('pharmacyOwner.ownerName', 'Representative'), v: savedName || '— not recorded' },
              { k: t('common.phone', 'Phone'), v: profile.phone },
              { k: t('common.address', 'Address'), v: profile.address },
            ].map(({ k, v }) => (
              <div key={k}>
                <dt className="text-[12px] uppercase tracking-[0.06em] text-muted">{k}</dt>
                <dd className="text-[14px] text-ink">{v || '—'}</dd>
              </div>
            ))}
          </dl>
        </Panel>

        <div className="space-y-2.5">
          <Panel className="p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('pharmacyOwner.personalInformation', 'Account')}
              </h2>
              {!editing ? (
                <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                  <PencilIcon className="h-3.5 w-3.5" aria-hidden />
                  {t('pharmacyOwner.editName', 'Edit name')}
                </Button>
              ) : (
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => {
                      setOwnerName(savedName);
                      setEditing(false);
                    }}
                  >
                    {t('common.cancel', 'Cancel')}
                  </Button>
                  <Button size="sm" loading={saving} onClick={handleSave}>
                    {saving ? t('common.saving', 'Saving') : t('common.saveChanges', 'Save changes')}
                  </Button>
                </div>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Field id="owner-name" label={t('pharmacyOwner.ownerName', 'Representative')}>
                {editing ? (
                  <Input value={ownerName} onChange={(e) => setOwnerName(e.target.value)} autoFocus />
                ) : (
                  <p className="text-[14px] text-ink">{savedName || '—'}</p>
                )}
              </Field>

              <div>
                <p className="text-[12px] font-semibold text-ink">{t('pharmacyOwner.emailAddress', 'Email')}</p>
                <p className="mt-1 text-[14px] text-ink">{profile.email ?? '—'}</p>
              </div>

              <div>
                <p className="text-[12px] font-semibold text-ink">{t('common.role', 'Role')}</p>
                <p className="mt-1 text-[14px] text-ink">{t('pharmacyOwner.role', 'Pharmacy owner')}</p>
              </div>
            </div>

            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              {t(
                'pharmacyOwner.nameOnlyHint',
                'Only the representative name can be changed here. Email and phone are set at registration.',
              )}
            </p>
          </Panel>

          <Panel className="p-3.5">
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('pharmacyOwner.registrationDetails', 'Registration')}
            </h2>
            <dl className="mt-2 divide-y divide-rule">
              {registrationRows.map(({ label, value, alert }) => (
                <div key={label} className="flex items-baseline justify-between gap-3 py-1.5">
                  <dt className="text-[14px] text-muted">{label}</dt>
                  <dd className={'max-w-[58%] text-right text-[14px] ' + (alert ? 'text-alert' : 'text-ink')}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
      </div>

      <Panel className="p-3.5">
        <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
          {t('pharmacyOwner.submittedDocuments', 'Documents on file')}
        </h2>

        {docs.length === 0 ? (
          <p className="mt-2 text-[14px] text-muted">{t('staffPages.noDocOnFile', 'No documents on file.')}</p>
        ) : (
          <ul className="mt-2 space-y-1.5">
            {docs.map((doc) => (
              <li
                key={doc.label}
                className="flex items-center gap-2.5 rounded-control border border-rule bg-canvas px-2.5 py-2"
              >
                <DocumentTextIcon className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                <div className="min-w-0">
                  <p className="text-[12px] uppercase tracking-[0.06em] text-muted">{doc.label}</p>
                  <p className="truncate text-[14px] text-ink">{doc.value}</p>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-2.5 flex items-start gap-2 rounded-control bg-canvas px-2.5 py-2">
          <ExclamationCircleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" aria-hidden />
          <p className="text-[12px] leading-relaxed text-muted">
            {t(
              'pharmacyOwner.documentsNotice',
              'Documents cannot be changed here. Contact the E-Vuze team to replace one.',
            )}
          </p>
        </div>
      </Panel>
      <Panel className="mt-4 p-4">
        <PosCapSetting />
      </Panel>
    </div>
  );
}
