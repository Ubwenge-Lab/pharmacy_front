// frontend/src/app/branch/staff/new/page.tsx

'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import { Button, StickyActions } from '@/components/ui';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';

const PERM_GROUP_KEY: Record<string, string> = {
 'Orders': 'permGroupOrders',
 'Inventory': 'permGroupInventory',
 'Payments': 'permGroupPayments',
 'Prescriptions': 'permGroupPrescriptions',
 'Analytics': 'permGroupAnalytics',
 'Customers': 'permGroupCustomers',
 'Staff & Settings': 'permGroupStaffSettings',
};

// All permissions grouped by category
// i18n-fallback: English defaults, translated through t() where rendered.
const PERMISSION_GROUPS = [
  {
  label: 'Orders',
  perms: ['VIEW_ORDERS', 'ACCEPT_ORDERS', 'UPDATE_ORDER_STATUS', 'CANCEL_ORDERS'],
  },
  {
  label: 'Inventory',
  perms: ['VIEW_INVENTORY', 'ADD_MEDICATION', 'EDIT_MEDICATION', 'DELETE_MEDICATION', 'MANAGE_STOCK_TRANSFERS'],
  },
  {
  label: 'Payments',
  perms: ['VIEW_PAYMENTS', 'PROCESS_PAYMENTS', 'ISSUE_REFUNDS'],
  },
  {
  label: 'Prescriptions',
  perms: ['VIEW_PRESCRIPTIONS', 'APPROVE_PRESCRIPTIONS', 'REJECT_PRESCRIPTIONS'],
  },
  {
  label: 'Analytics',
  perms: ['VIEW_ANALYTICS', 'VIEW_REPORTS', 'EXPORT_DATA'],
  },
  {
  label: 'Customers',
  perms: ['VIEW_CUSTOMERS', 'MANAGE_CUSTOMER_INFO'],
  },
  {
  label: 'Staff & Settings',
  perms: ['VIEW_STAFF', 'MANAGE_STAFF', 'MANAGE_BRANCH_SETTINGS'],
  },
];

// Default permissions per role
const DEFAULT_PERMISSIONS: Record<string, string[]> = {
  PHARMACIST: ['VIEW_ORDERS', 'ACCEPT_ORDERS', 'UPDATE_ORDER_STATUS', 'VIEW_INVENTORY', 'ADD_MEDICATION', 'EDIT_MEDICATION', 'VIEW_PRESCRIPTIONS', 'APPROVE_PRESCRIPTIONS', 'REJECT_PRESCRIPTIONS', 'VIEW_CUSTOMERS', 'VIEW_ANALYTICS'],
  CASHIER:  ['VIEW_ORDERS', 'VIEW_INVENTORY', 'VIEW_PAYMENTS', 'PROCESS_PAYMENTS', 'VIEW_CUSTOMERS'],
  NURSE:  ['VIEW_ORDERS', 'VIEW_INVENTORY', 'VIEW_PRESCRIPTIONS', 'VIEW_CUSTOMERS', 'MANAGE_CUSTOMER_INFO'],
};

export default function NewStaffPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  role: 'PHARMACIST' as 'PHARMACIST' | 'CASHIER' | 'NURSE',
  nationalId: '',
  gender: '',
  dateOfBirth: '',
  permissions: DEFAULT_PERMISSIONS['PHARMACIST'],
  });

  const handleRoleChange = (role: 'PHARMACIST' | 'CASHIER' | 'NURSE') => {
  setForm(prev => ({ ...prev, role, permissions: DEFAULT_PERMISSIONS[role] }));
  };

  const togglePermission = (perm: string) => {
  setForm(prev => ({
  ...prev,
  permissions: prev.permissions.includes(perm)
  ? prev.permissions.filter(p => p !== perm)
  : [...prev.permissions, perm],
  }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (form.permissions.length === 0) {
  toast.error(t('form.assignPermission'));
  return;
  }
  setLoading(true);
  try {
  // POST /staff
  await api.post('/staff', {
  firstName: form.firstName,
  lastName: form.lastName,
  email: form.email,
  phone: form.phone || undefined,
  role: form.role,
  nationalId: form.nationalId || undefined,
  gender: form.gender || undefined,
  dateOfBirth: form.dateOfBirth || undefined,
  permissions: form.permissions,
  });
  toast.success(t('success.staffCredentialsSent'));
  router.push('/branch/staff');
  } catch (error: unknown) {
  toast.error(getErrorMessage(error));
  } finally {
  setLoading(false);
  }
  };

  return (
  <div className="mx-auto max-w-2xl space-y-3">
  {/* Header */}
  <div className="flex items-center gap-3">
  <button
  onClick={() => router.back()}
  aria-label={t('bPg.back', 'Back')}
  className="flex h-11 w-11 items-center justify-center rounded-control transition-colors hover:bg-canvas"
  >
  <ArrowLeftIcon className="w-5 h-5 text-muted" />
  </button>
  <div>
  <h1 className="font-display text-[26px] leading-[1.15] tracking-[-0.022em] text-ink">{t('staffMgmt.addStaffMember')}</h1>
  <p className="mt-1 text-[14px] text-muted">{t('staffMgmt.receiveCredentials')}</p>
  </div>
  </div>

  <form onSubmit={handleSubmit} className="space-y-3">
  {/* Personal Info */}
  <div className="bg-tile rounded-tile border border-rule p-4">
  <h2 className="mb-3 font-display text-[15px] text-ink">{t('staffMgmt.personalInformation')}</h2>
  <div className="flex flex-col gap-3 sm:grid sm:grid-cols-2">
  <div>
  <label htmlFor="firstName" className="mb-1 block text-[14px] font-semibold text-ink">{t('signup.firstName')} *</label>
  <input id="firstName" required value={form.firstName} onChange={e => setForm(p => ({...p, firstName: e.target.value}))}
  placeholder= {t('bPg.eGJohn', 'e.g. John')}
  className="min-h-[44px] w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] outline-none focus:border-action focus:ring-2 focus:ring-action/30 sm:min-h-9" />
  </div>
  <div>
  <label htmlFor="lastName" className="mb-1 block text-[14px] font-semibold text-ink">{t('signup.lastName')} *</label>
  <input id="lastName" required value={form.lastName} onChange={e => setForm(p => ({...p, lastName: e.target.value}))}
  placeholder= {t('bPg.eGDoe', 'e.g. Doe')}
  className="min-h-[44px] w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] outline-none focus:border-action focus:ring-2 focus:ring-action/30 sm:min-h-9" />
  </div>
  <div>
  <label htmlFor="email" className="mb-1 block text-[14px] font-semibold text-ink">{t('form.email')} *</label>
  <input id="email" required type="email" value={form.email} onChange={e => setForm(p => ({...p, email: e.target.value}))}
  placeholder= {t('bPg.eGJohnDoeExample', 'e.g. john.doe@example.com')}
  className="min-h-[44px] w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] outline-none focus:border-action focus:ring-2 focus:ring-action/30 sm:min-h-9" />
  </div>
  <div>
  <label htmlFor="phone" className="mb-1 block text-[14px] font-semibold text-ink">{t('form.phone')}</label>
  <input id="phone" value={form.phone} onChange={e => setForm(p => ({...p, phone: e.target.value}))}
  placeholder={t('brC.eg', { defaultValue: 'e.g. {{v}}', v: '+250788...' })} className="min-h-[44px] w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] outline-none focus:border-action focus:ring-2 focus:ring-action/30 sm:min-h-9" />
  </div>
  <div>
  <label htmlFor="nationalId" className="mb-1 block text-[14px] font-semibold text-ink">{t('form.nationalId')}</label>
  <input id="nationalId" value={form.nationalId} onChange={e => setForm(p => ({...p, nationalId: e.target.value}))}
  placeholder= {t('bPg.eGPp123456789', 'e.g. PP123456789')} className="min-h-[44px] w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] outline-none focus:border-action focus:ring-2 focus:ring-action/30 sm:min-h-9" />
  </div>
  <div>
  <label htmlFor="gender" className="mb-1 block text-[14px] font-semibold text-ink">{t('form.gender')}</label>
  <select id="gender" value={form.gender} onChange={e => setForm(p => ({...p, gender: e.target.value}))}
  className="min-h-[44px] w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] outline-none focus:border-action focus:ring-2 focus:ring-action/30 sm:min-h-9">
  <option value="">{t('form.select')}</option>
  <option>{t('form.male')}</option>
  <option>{t('form.female')}</option>
  <option>{t('form.other')}</option>
  </select>
  </div>
  <div className="col-span-2">
  <label htmlFor="dateOfBirth" className="mb-1 block text-[14px] font-semibold text-ink">{t('form.dateOfBirth')}</label>
  <input id="dateOfBirth" type="date" value={form.dateOfBirth} max={new Date().toISOString().split('T')[0]} onChange={e => setForm(p => ({...p, dateOfBirth: e.target.value}))}
  className="min-h-[44px] w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-[14px] outline-none focus:border-action focus:ring-2 focus:ring-action/30 sm:min-h-9" />
  </div>
  </div>
  </div>

  {/* Role */}
  <div className="bg-tile rounded-tile border border-rule p-4">
  <h2 className="mb-3 font-display text-[15px] text-ink">{t('form.role')} *</h2>
  <div className="flex flex-col gap-3 sm:grid sm:grid-cols-3">
  {(['PHARMACIST', 'CASHIER', 'NURSE'] as const).map(role => (
  <button
  type="button"
  key={role}
  onClick={() => handleRoleChange(role)}
  className={`py-3 px-4 rounded-control border-2 text-sm font-medium transition-all ${
  form.role === role
  ? 'border-action/30 bg-wash text-action'
  : 'border-rule text-muted hover:border-rule-strong'
  }`}
  >
  {role}
  </button>
  ))}
  </div>
  <p className="text-xs text-muted mt-2">{t('staffMgmt.defaultPermissions')}</p>
  </div>

  {/* Permissions */}
  <div className="bg-tile rounded-tile border border-rule p-4">
  <h2 className="mb-3 font-display text-[15px] text-ink">
  {t('staffMgmt.permissions')}
  <span className="ml-2 text-sm font-normal text-muted">({form.permissions.length} {t('staffMgmt.selected')})</span>
  </h2>
  <div className="space-y-4">
  {PERMISSION_GROUPS.map(group => (
  <div key={group.label}>
  <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">
  {t(`staffMgmt.${PERM_GROUP_KEY[group.label]}`) || group.label}
  </p>
  <div className="flex flex-wrap gap-2">
  {group.perms.map(perm => (
  <button
  type="button"
  key={perm}
  onClick={() => togglePermission(perm)}
  aria-pressed={form.permissions.includes(perm)}
  className={`min-h-11 px-3 py-1.5 rounded-control text-[14px] font-medium transition-colors ${
  form.permissions.includes(perm)
  ? 'bg-wash text-action'
  : 'bg-canvas text-muted'
  }`}
  >
  {perm.replace(/_/g, ' ')}
  </button>
  ))}
  </div>
  </div>
  ))}
  </div>
  </div>

  {/* Submit */}
  <StickyActions>
  <Button type="button" variant="quiet" onClick={() => router.back()}>{t('common.cancel', 'Cancel')}</Button>
  <Button type="submit" loading={loading}>
  {loading ? t('common.loading') : t('staffMgmt.createStaffAndSend')}
  </Button>
  </StickyActions>
  </form>
  </div>
);
}