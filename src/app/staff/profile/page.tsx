'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { roleLabel as roleLabel_ } from '@/lib/statusLabels';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { useStaffPermissions } from '@/hooks/useStaffPermissions';
import StatusBadge from '@/components/shared/StatusBadge';
import {
  PencilSquareIcon,
  DocumentTextIcon,
  PhotoIcon,
  EyeIcon,
  ExclamationCircleIcon,
  CheckIcon,
  XMarkIcon,
  LockClosedIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import { openFile } from '@/lib/openFile';
import PageHeader from '@/components/shell/PageHeader';
import { Button, Panel } from '@/components/ui';
import { SUPPORTED_LANGUAGES } from '@/lib/i18n';
import { fetchStaffProfile, invalidateStaffProfile } from '@/services/staffProfile';

interface StaffProfile {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string;
  nationalId?: string;
  gender?: string;
  dateOfBirth?: string;
  status: string;
  createdAt: string;
  licenseUrl?: string;
  licenseExpiry?: string;
  nationalIdExpiry?: string;
  user: { email: string; role: string };
  branch: {
    name: string;
    address: string;
    phone?: string;
    pharmacy: { name: string };
  };
  permissions?: { permissions: string[] };
}

interface EditForm {
  firstName: string;
  lastName: string;
  phone: string;
}

const labelCls = 'mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted';
const inputCls = 'min-h-[44px] w-full rounded-control border border-rule bg-tile px-3 py-2 text-[14px] text-ink focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted sm:min-h-9';

function ReadField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className={labelCls}>{label}</p>
      <p className="rounded-control border border-rule bg-canvas px-3 py-2 text-[14px] text-ink">{value}</p>
    </div>
  );
}

function EditField({
  label, value, onChange, disabled = false,
}: {
  label: string; value: string; onChange: (v: string) => void; disabled?: boolean;
}) {
  const id = `f-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div>
      <label htmlFor={id} className={`block ${labelCls}`}>{label}</label>
      <input id={id} value={value} onChange={e => onChange(e.target.value)} disabled={disabled} className={inputCls} />
    </div>
  );
}

export default function StaffProfilePage() {
  const { t, i18n } = useTranslation();
  const { permissions, loading: permsLoading } = useStaffPermissions();
  const [profile, setProfile]       = useState<StaffProfile | null>(null);
  const [loading, setLoading]       = useState(true);
  const [isEditing, setIsEditing]   = useState(false);
  const [saving, setSaving]         = useState(false);
  const [form, setForm]             = useState<EditForm>({ firstName: '', lastName: '', phone: '' });

  useEffect(() => {
    fetchStaffProfile<StaffProfile>()
      .then(data => {
        setProfile(data);
        setForm({
          firstName: data.firstName ?? '',
          lastName:  data.lastName  ?? '',
          phone:     data.phone     ?? '',
        });
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleEdit = () => {
    if (!profile) return;
    setForm({ firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone ?? '' });
    setIsEditing(true);
  };

  const handleCancel = () => setIsEditing(false);

  const handleSave = async () => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast.error(t('form.firstLastRequired'));
      return;
    }
    setSaving(true);
    try {
      const res = await api.put('/staff/profile/me', {
        firstName: form.firstName.trim(),
        lastName:  form.lastName.trim(),
        phone:     form.phone.trim() || undefined,
      });
      invalidateStaffProfile();
      setProfile(res.data);
      setIsEditing(false);
      toast.success(t('profile.updateSuccess'));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;
  if (!profile) return <div className="text-center py-20 text-muted">{t('profile2.profileNotFound')}</div>;

  const initials    = `${profile.firstName[0] ?? ''}${profile.lastName[0] ?? ''}`.toUpperCase();
  const memberSince = new Date(profile.createdAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const isApproved  = profile.status === 'ACTIVE';
  const roleLabel   = roleLabel_(t, profile.user.role);

  const documents = [
    profile.licenseUrl ? {
      label:  t('staffPages.pharmacistLicense'),
      expiry: profile.licenseExpiry
        ? `${t('staffPages.docExpires')} ${new Date(profile.licenseExpiry).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
        : `${t('staffPages.docExpires')} —`,
      url:  profile.licenseUrl,
      icon: DocumentTextIcon,
    } : null,
    profile.nationalId ? {
      label:  t('staffPages.nationalIdCert'),
      expiry: profile.nationalIdExpiry
        ? `${t('staffPages.docExpired')} ${new Date(profile.nationalIdExpiry).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
        : `${t('staffPages.docIdPrefix')} ${profile.nationalId}`,
      url:  null,
      icon: PhotoIcon,
    } : null,
  ].filter(Boolean) as { label: string; expiry: string; url: string | null; icon: React.ComponentType<{ className?: string }> }[];

  const sectionHead = 'flex items-center justify-between border-b border-rule px-4 py-2.5';
  const sectionTitle = 'text-[12px] font-semibold uppercase tracking-[0.14em] text-muted';
  const groups: Record<string, string[]> = {
    Orders: ['VIEW_ORDERS', 'ACCEPT_ORDERS', 'UPDATE_ORDER_STATUS', 'CANCEL_ORDERS'],
    Inventory: ['VIEW_INVENTORY', 'ADD_MEDICATION', 'EDIT_MEDICATION', 'DELETE_MEDICATION', 'MANAGE_STOCK_TRANSFERS'],
    Payments: ['VIEW_PAYMENTS', 'PROCESS_PAYMENTS', 'ISSUE_REFUNDS'],
    Prescriptions: ['VIEW_PRESCRIPTIONS', 'APPROVE_PRESCRIPTIONS', 'REJECT_PRESCRIPTIONS'],
    Analytics: ['VIEW_ANALYTICS', 'VIEW_REPORTS', 'EXPORT_DATA'],
    Customers: ['VIEW_CUSTOMERS', 'MANAGE_CUSTOMER_INFO'],
    'Staff & Settings': ['VIEW_STAFF', 'MANAGE_STAFF', 'MANAGE_BRANCH_SETTINGS'],
  };

  return (
    <div className="mx-auto max-w-5xl space-y-3">
      <PageHeader
        eyebrow={t('sPos.staffAccount', 'Staff - account')}
        title={t('profile2.myProfile', 'My profile')}
        lede={`${profile.firstName} ${profile.lastName}`}
        facts={[
          { label: t('sPos.role', 'Role'), value: roleLabel },
          { label: t('sPos.pharmacy', 'Pharmacy'), value: profile.branch.pharmacy.name },
          { label: t('sPos.branch', 'Branch'), value: profile.branch.name },
          { label: t('sPos.status', 'Status'), value: isApproved ? t('sPos.active', 'Active') : profile.status },
        ]}
        actions={
          isEditing ? (
            <>
              <Button variant="secondary" size="sm" onClick={handleCancel} disabled={saving} className="min-h-[44px] sm:min-h-8">{t('common.cancel', 'Cancel')}</Button>
              <Button size="sm" onClick={handleSave} loading={saving} className="min-h-[44px] sm:min-h-8">{t('common.save', 'Save')}</Button>
            </>
          ) : (
            <Button variant="secondary" size="sm" onClick={handleEdit} className="min-h-[44px] sm:min-h-8">
              <PencilSquareIcon className="h-3.5 w-3.5" aria-hidden /> {t('pharmacyOwner.editProfile', 'Edit profile')}
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="space-y-3">
          <Panel className="overflow-hidden p-0">
            <div className={sectionHead}><h2 className={sectionTitle}>{t('profile2.personalInfo', 'Personal information')}</h2></div>
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
              {isEditing ? (
                <>
                  <EditField label={t('profile2.firstName', 'First name')} value={form.firstName} onChange={v => setForm(f => ({ ...f, firstName: v }))} />
                  <EditField label={t('profile2.lastName', 'Last name')} value={form.lastName} onChange={v => setForm(f => ({ ...f, lastName: v }))} />
                  <EditField label={t('staffPages.phoneNumberLabel', 'Phone')} value={form.phone} onChange={v => setForm(f => ({ ...f, phone: v }))} />
                  <EditField label={t('staffPages.emailAddressLabel', 'Email')} value={profile.user.email} onChange={() => {}} disabled />
                </>
              ) : (
                <>
                  <ReadField label={t('staffPages.fullName', 'Full name')} value={`${profile.firstName} ${profile.lastName}`} />
                  <ReadField label={t('staffPages.emailAddressLabel', 'Email')} value={profile.user.email} />
                  <ReadField label={t('staffPages.phoneNumberLabel', 'Phone')} value={profile.phone || t('sPos.notRecorded', 'Not recorded')} />
                  <ReadField label={t('form.role', 'Role')} value={roleLabel} />
                </>
              )}
            </div>
          </Panel>

          <Panel className="overflow-hidden p-0">
            <div className={sectionHead}>
              <h2 className={sectionTitle}>{t('pharmacyOwner.registrationDetails', 'Registration')}</h2>
              <StatusBadge status={isApproved ? 'APPROVED' : 'PENDING'} label={isApproved ? t('pharmacyOwner.approved', 'Approved') : t('branch.pending', 'Pending')} />
            </div>
            <dl className="divide-y divide-rule text-[14px]">
              {[
                { label: t('pharmacyOwner.pharmacyName', 'Pharmacy'), value: profile.branch.pharmacy.name },
                { label: t('form.branch', 'Branch'), value: profile.branch.name },
                { label: t('staffMgmt.memberSince', 'Member since'), value: memberSince },
                { label: t('staffPages.licenseStatus', 'Licence'), value: isApproved ? t('staffPages.licenseValid', 'Valid') : t('staffPages.actionRequired', 'Action required') },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <Panel className="overflow-hidden p-0">
            <div className={sectionHead}><h2 className={sectionTitle}>{t('pharmacyOwner.submittedDocuments', 'Documents')}</h2></div>
            <div className="space-y-2 p-4">
              {documents.length === 0 && <p className="text-[14px] text-muted">{t('staffPages.noDocOnFile', 'No documents on file.')}</p>}
              {documents.map(({ label, expiry, url, icon: Icon }) => (
                <div key={label} className="flex items-center justify-between gap-3 rounded-control border border-rule bg-canvas/50 p-3">
                  <div className="flex items-center gap-3">
                    <span className="grid h-8 w-8 place-items-center rounded-control bg-wash"><Icon className="h-4 w-4 text-action" /></span>
                    <div>
                      <p className="text-[14px] font-semibold text-ink">{label}</p>
                      <p className="text-[12px] text-muted">{expiry}</p>
                    </div>
                  </div>
                  {url && (
                    <button type="button" onClick={() => openFile(url)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control border border-rule px-3 text-[12px] font-semibold text-action transition-colors duration-100 hover:bg-wash sm:min-h-8">
                      <EyeIcon className="h-3.5 w-3.5" aria-hidden /> {t('common.view', 'View')}
                    </button>
                  )}
                </div>
              ))}
              <p className="flex items-start gap-2 rounded-control border border-accent/30 bg-accent-wash px-3 py-2 text-[12px] text-alert">
                <ExclamationCircleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                {t('pharmacyOwner.documentsNotice', 'Documents are managed by your pharmacy owner.')}
              </p>
            </div>
          </Panel>
        </div>

        <div className="space-y-3">
          <Panel className="overflow-hidden p-0">
            <div className={sectionHead}><h2 className={sectionTitle}>{t('sPos.settings', 'Settings')}</h2></div>
            <div className="space-y-3 p-4">
              <div>
                <p className={labelCls}>{t('sPos.language', 'Language')}</p>
                <div className="flex gap-1.5">
                  {SUPPORTED_LANGUAGES.map((lang) => (
                    <button
                      key={lang.code}
                      type="button"
                      onClick={() => { i18n.changeLanguage(lang.code); localStorage.setItem('i18nextLng', lang.code); }}
                      aria-pressed={i18n.language === lang.code}
                      className={`min-h-[44px] flex-1 rounded-control border px-3 text-[14px] font-semibold transition-colors duration-100 sm:min-h-9 ${i18n.language === lang.code ? 'border-transparent bg-wash text-action' : 'border-rule text-muted hover:bg-canvas hover:text-ink'}`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="border-t border-rule pt-3">
                <p className={labelCls}>{t('sPos.signIn', 'Sign-in')}</p>
                <p className="text-[12px] leading-relaxed text-muted">{t('sPos.changingYourPasswordSignsOut', 'Changing your password signs out your other devices.')}</p>
                <Link href="/staff/change-password" className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-semibold text-action underline-offset-2 hover:underline sm:min-h-0">
                  <LockClosedIcon className="h-3.5 w-3.5" aria-hidden /> {t('common.changePassword', 'Change password')}
                </Link>
              </div>
            </div>
          </Panel>

          <Panel className="overflow-hidden p-0">
            <div className={sectionHead}>
              <h2 className={sectionTitle}>{t('staffMgmt.permissions', 'Permissions')}</h2>
              <span className="text-[12px] tabular-nums text-muted">{permsLoading ? '-' : permissions.length}</span>
            </div>
            <div className="p-4">
              {permsLoading ? (
                <div className="flex justify-center py-4"><LoadingSpinner /></div>
              ) : permissions.length === 0 ? (
                <p className="flex items-center gap-2 text-[12px] text-muted">
                  <LockClosedIcon className="h-4 w-4 shrink-0" aria-hidden />
                  {t('staffMgmt.noPermissionsAssigned', 'No permissions assigned yet. Contact your branch manager.')}
                </p>
              ) : (
                <div className="space-y-3">
                  {Object.entries(groups).map(([groupName, groupPerms]) => {
                    const active = groupPerms.filter(p => permissions.includes(p));
                    if (active.length === 0) return null;
                    return (
                      <div key={groupName}>
                        <p className={labelCls}>{groupName}</p>
                        <div className="flex flex-wrap gap-1.5">
                          {active.map(perm => (
                            <span key={perm} className="rounded-full bg-wash px-2 py-0.5 text-[12px] font-medium text-action">{perm.replace(/_/g, ' ').toLowerCase()}</span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
