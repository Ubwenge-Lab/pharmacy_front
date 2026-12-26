'use client';

import PageHeader from '@/components/shell/PageHeader';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { roleLabel } from '@/lib/statusLabels';
import { useParams, useRouter } from 'next/navigation';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { getErrorMessage } from '@/lib/errorHandler';
import {
  ArrowLeftIcon,
  UserCircleIcon,
  PhoneIcon,
  EnvelopeIcon,
  IdentificationIcon,
  ClockIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

const NAVY = 'var(--color-action)';
const TEAL = 'var(--color-action)';

const ROLE_COLORS: Record<string, string> = {
  PHARMACIST: 'bg-canvas text-muted',
  CASHIER: 'bg-wash text-action',
  NURSE: 'bg-accent-wash text-alert',
};

const STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-accent-wash text-alert',
  APPROVED: 'bg-wash text-action',
  CLOCKED_OUT: 'bg-accent-wash text-alert',
  COMPLETED: 'bg-wash text-action',
  REJECTED: 'bg-accent-wash text-alert',
};

const PERM_GROUP_KEY: Record<string, string> = {
 'Orders': 'permGroupOrders',
 'Inventory': 'permGroupInventory',
 'Payments': 'permGroupPayments',
 'Prescriptions': 'permGroupPrescriptions',
 'Analytics': 'permGroupAnalytics',
 'Customers': 'permGroupCustomers',
 'Staff & Settings': 'permGroupStaffSettings',
};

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

interface StaffDetail {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string;
  nationalId?: string;
  gender?: string;
  dateOfBirth?: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  user: { email: string; role: string };
  permissions?: { permissions: string[] };
  branch: { name: string };
}

interface AttendanceRecord {
  id: string;
  status: string;
  clockInTime: string;
  clockOutTime?: string;
  totalHours?: number;
  rejectionReason?: string;
  clockInApprover?: { firstName: string; lastName: string };
  clockOutApprover?: { firstName: string; lastName: string };
}

export default function StaffDetailPage() {
  const { t } = useTranslation();
  const params = useParams();
  const router = useRouter();
  const staffId = params.id as string;

  const [staff, setStaff] = useState<StaffDetail | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deactivating, setDeactivating] = useState(false);
  const [isEditingPermissions, setIsEditingPermissions] = useState(false);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);
  const [savingPermissions, setSavingPermissions] = useState(false);

  const togglePermission = (perm: string) => {
  setSelectedPermissions(prev =>
  prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]
  );
  };

  const handleSavePermissions = async () => {
  setSavingPermissions(true);
  try {
  await api.put(`/staff/${staffId}`, {
  permissions: selectedPermissions,
  });
  toast.success(t('success.permissionsUpdated', 'Permissions updated successfully'));
  setStaff(prev => prev ? {
  ...prev,
  permissions: { permissions: selectedPermissions }
  } : null);
  setIsEditingPermissions(false);
  } catch (err: unknown) {
  toast.error(getErrorMessage(err));
  } finally {
  setSavingPermissions(false);
  }
  };

  useEffect(() => {
  const controller = new AbortController();
  Promise.all([
  api.get(`/staff/${staffId}`, { signal: controller.signal }),
  api.get(`/attendance/branch?staffId=${staffId}`, { signal: controller.signal }),
  ])
  .then(([staffRes, attendanceRes]) => {
  setStaff(staffRes.data);
  setAttendance(Array.isArray(attendanceRes.data) ? attendanceRes.data : []);
  })
  .catch(err => {
  if (err?.code === 'ERR_CANCELED') return;
  toast.error(t('errors.failedToLoad'));
  })
  .finally(() => setLoading(false));
  return () => controller.abort();
  }, [staffId]);

  const handleDeactivate = async () => {
  if (!staff) return;
  const name = `${staff.firstName} ${staff.lastName}`;
  if (!confirm(t('brC.removeConfirmFinal', { defaultValue: 'Remove {{name}} from the branch? This cannot be undone.', name }))) return;
  setDeactivating(true);
  try {
  await api.delete(`/staff/${staffId}`);
  toast.success(t('sTpl.nameHasBeenRemoved', { defaultValue: '{{name}} has been removed', name }));
  router.push('/branch/staff');
  } catch (error: unknown) {
  toast.error(getErrorMessage(error));
  } finally { setDeactivating(false); }
  };

  const formatTime = (d?: string) =>
  d ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

  const formatDate = (d: string) =>
  new Date(d).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

  const totalHours = attendance.reduce((sum, r) => sum + (r.totalHours ?? 0), 0);
  const completedShifts = attendance.filter(r => r.status === 'COMPLETED').length;

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;

  if (!staff) return (
  <div className="space-y-4">
  <button onClick={() => router.push('/branch/staff')}
  className="flex items-center gap-1.5 text-[14px] font-medium hover:underline"
  style={{ color: NAVY }}>
  <ArrowLeftIcon className="w-4 h-4" /> {t('staffMgmt.backToStaff')}
  </button>
  <div className="flex items-center justify-center h-48 text-muted text-sm">
  {t('staffMgmt.staffNotFound')}
  </div>
  </div>
  );

  return (
  <div className="space-y-3">
  {/* Back */}
  <button onClick={() => router.push('/branch/staff')}
  className="flex items-center gap-1.5 text-[14px] font-medium hover:underline"
  style={{ color: NAVY }}>
  <ArrowLeftIcon className="w-4 h-4" /> {t('staffMgmt.backToStaff')}
  </button>

  <PageHeader
  eyebrow={t('sTpl.branchTeamV', { defaultValue: 'Branch - team - {{v}}', v: roleLabel(t, staff.user.role) })}
  title={`${staff.firstName} ${staff.lastName}`}
  lede={staff.status === 'ACTIVE' ? t('bPg.activeMemberOfThisBranch', 'Active member of this branch.') : t('bPg.thisMemberIsInactive', 'This member is inactive.')}
  facts={[
  { label: t('staffMgmt.totalShifts'), value: String(attendance.length) },
  { label: t('staffMgmt.completedShifts'), value: String(completedShifts) },
  { label: t('staffMgmt.totalHours'), value: `${totalHours.toFixed(1)}h` },
  ]}
  actions={
  <button
  onClick={handleDeactivate}
  disabled={deactivating}
  className="min-h-8 rounded-control border border-accent/30 px-3 text-[12px] font-semibold text-alert transition-colors hover:bg-accent-wash disabled:opacity-50"
  >
  {deactivating ? t('staffMgmt.removing') : t('staffMgmt.removeFromBranch')}
  </button>
  }
  />

  {/* Profile details */}
  <div className="bg-tile rounded-tile p-4 border border-rule">
  <h2 className="mb-3 font-display text-[15px] text-ink">{t('staffMgmt.profileInformation')}</h2>
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
  {[
  { icon: EnvelopeIcon,  label: t('form.email'),  value: staff.user.email },
  { icon: PhoneIcon,  label: t('form.phone'),  value: staff.phone || '—' },
  { icon: IdentificationIcon,label: t('form.nationalId'),  value: staff.nationalId || '—' },
  { icon: UserCircleIcon,  label: t('form.gender'),  value: staff.gender || '—' },
  { icon: ClockIcon,  label: t('form.dateOfBirth'), value: staff.dateOfBirth ? new Date(staff.dateOfBirth).toLocaleDateString() : '—' },
  { icon: ClockIcon,  label: t('staffMgmt.memberSince'), value: formatDate(staff.createdAt) },
  ].map(({ icon: Icon, label, value }) => (
  <div key={label} className="flex items-start gap-3">
  <div className="w-8 h-8 rounded-control flex items-center justify-center shrink-0 mt-0.5"
  style={{ backgroundColor: '#F0F7F6' }}>
  <Icon className="w-4 h-4" style={{ color: TEAL }} />
  </div>
  <div>
  <p className="text-xs text-muted">{label}</p>
  <p className="text-sm font-medium text-ink">{value}</p>
  </div>
  </div>
  ))}
  </div>

  {/* Permissions */}
  <div className="mt-5 pt-5 border-t border-rule">
  <div className="flex items-center justify-between mb-3">
  <p className="text-xs text-muted">{t('staffMgmt.permissions')}</p>
  <button
  onClick={() => {
  setSelectedPermissions(staff.permissions?.permissions ?? []);
  setIsEditingPermissions(true);
  }}
  className="text-xs font-semibold text-[var(--color-action)] hover:underline"
  >
  {t('staffMgmt.editPermissions') || t('bPg.editPermissions', 'Edit Permissions')}
  </button>
  </div>
  {staff.permissions && staff.permissions.permissions.length > 0 ? (
  <div className="flex flex-wrap gap-2">
  {staff.permissions.permissions.map(p => (
  <span key={p} className="px-2.5 py-1 rounded-full text-xs font-medium bg-canvas text-ink">
  {p.replace(/_/g, ' ')}
  </span>
  ))}
  </div>
  ) : (
  <p className="text-xs text-muted italic">{t('bPg.noPermissionsAssigned', 'No permissions assigned.')}</p>
  )}
  </div>
  </div>

  {/* Attendance history */}
  <div className="bg-tile rounded-tile border border-rule overflow-hidden">
  <div className="p-5 border-b border-rule">
  <h2 className="font-semibold text-ink">{t('staffMgmt.attendanceHistory')}</h2>
  <p className="text-xs text-muted mt-0.5">{attendance.length} {t('staffMgmt.records')}</p>
  </div>

  {attendance.length === 0 ? (
  <div className="p-10 text-center text-muted text-sm">
  <ClockIcon className="w-10 h-10 mx-auto mb-3 text-muted" />
  {t('staffMgmt.noAttendanceRecords')}
  </div>
  ) : (
  <div className="overflow-x-auto">
  <table className="ev-table w-full text-sm">
  <thead className="bg-canvas border-b border-rule">
  <tr>
  {[
  t('attendance.date'),
  t('attendance.clockIn'),
  t('attendance.clockOut'),
  t('attendance.hours'),
  t('attendance.status'),
  ].map(h => (
  <th key={h} className="text-left px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wide">
  {h}
  </th>
  ))}
  </tr>
  </thead>
  <tbody className="divide-y divide-rule">
  {attendance.map(record => (
  <tr key={record.id} className="hover:bg-canvas transition-colors">
  <td data-label={t('attendance.date')} className="px-5 py-3 text-ink whitespace-nowrap">
  {formatDate(record.clockInTime)}
  </td>
  <td data-label={t('attendance.clockIn')} className="px-5 py-3 text-muted whitespace-nowrap">
  {formatTime(record.clockInTime)}
  {record.clockInApprover && (
  <span className="text-xs text-muted ml-1">
  · {record.clockInApprover.firstName}
  </span>
  )}
  </td>
  <td data-label={t('attendance.clockOut')} className="px-5 py-3 text-muted whitespace-nowrap">
  {formatTime(record.clockOutTime)}
  {record.clockOutApprover && (
  <span className="text-xs text-muted ml-1">
  · {record.clockOutApprover.firstName}
  </span>
  )}
  </td>
  <td data-label={t('attendance.hours')} className="px-5 py-3 text-muted">
  {record.totalHours ? `${record.totalHours.toFixed(1)}h` : '—'}
  </td>
  <td data-label={t('attendance.status')} className="px-5 py-3">
  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_STYLES[record.status] || 'bg-canvas text-muted'}`}>
  {record.status.replace(/_/g, ' ')}
  </span>
  {record.rejectionReason && (
  <p className="text-xs text-alert mt-0.5">{record.rejectionReason}</p>
  )}
  </td>
  </tr>
  ))}
  </tbody>
  </table>
  </div>
  )}
  </div>

  {/* Edit Permissions Modal */}
  {isEditingPermissions && (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
  <div className="bg-tile rounded-tile shadow-sm w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-200">
  {/* Modal Header */}
  <div className="p-6 border-b border-rule flex items-center justify-between">
  <div>
  <h3 className="text-lg font-bold text-ink">{t('staffMgmt.editPermissions') || t('bPg.editPermissions', 'Edit Permissions')}</h3>
  <p className="text-xs text-muted mt-1">
  {t('bPg.assignOrRemovePermissionsFor', { defaultValue: 'Assign or remove permissions for {{firstName}} {{lastName}} ({{role}})', firstName: staff.firstName, lastName: staff.lastName, role: staff.user.role })}
  </p>
  </div>
  <button
  onClick={() => setIsEditingPermissions(false)}
  className="p-1 rounded-control text-muted hover:bg-canvas hover:text-muted transition-all"
  aria-label={t('bPg.closeModal', 'Close modal')}
  >
  <XMarkIcon className="w-5 h-5" />
  </button>
  </div>

  {/* Modal Body */}
  <div className="flex-1 p-6 overflow-y-auto space-y-6">
  {PERMISSION_GROUPS.map(group => (
  <div key={group.label} className="space-y-2">
  <h4 className="text-xs font-semibold text-muted uppercase tracking-wider">
  {t(`staffMgmt.${PERM_GROUP_KEY[group.label]}`) || group.label}
  </h4>
  <div className="flex flex-wrap gap-2">
  {group.perms.map(perm => {
  const isSelected = selectedPermissions.includes(perm);
  return (
  <button
  type="button"
  key={perm}
  onClick={() => togglePermission(perm)}
  className={`px-3 py-1.5 rounded-control text-xs font-medium transition-all ${
  isSelected
  ? 'bg-wash text-action border border-action/30'
  : 'bg-canvas text-muted hover:bg-rule border border-transparent'
  }`}
  >
  {perm.replace(/_/g, ' ')}
  </button>
  );
  })}
  </div>
  </div>
  ))}
  </div>

  {/* Modal Footer */}
  <div className="p-6 bg-canvas border-t border-rule flex items-center justify-end gap-3 shrink-0">
  <button
  onClick={() => setIsEditingPermissions(false)}
  disabled={savingPermissions}
  className="px-4 py-2 border border-rule rounded-control text-sm font-medium text-muted hover:bg-canvas transition-all"
  >
  {t('common.cancel')}
  </button>
  <button
  onClick={handleSavePermissions}
  disabled={savingPermissions}
  className="px-4 py-2 rounded-control text-sm font-medium text-white shadow-sm hover:opacity-90 transition-all flex items-center gap-2 bg-action"
  >
  {savingPermissions ? (
  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> {t('common.saving') || t('bPg.saving', 'Saving...')}</>
  ) : (
  t('common.save')
  )}
  </button>
  </div>
  </div>
  </div>
  )}
  </div>
  );
}
