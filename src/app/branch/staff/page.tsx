'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { PlusIcon, EyeIcon, ArrowPathIcon, TrashIcon } from '@heroicons/react/24/outline';
import { getErrorMessage } from '@/lib/errorHandler';

const ROLE_COLORS: Record<string, string> = {
  CASHIER: 'bg-wash text-action',
  PHARMACIST: 'bg-canvas text-muted',
  NURSE: 'bg-accent-wash text-accent',
};

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string;
  status: 'ACTIVE' | 'INACTIVE';
  user: { email: string; role: string };
  permissions?: { permissions: string[] };
}

export default function BranchStaffPage() {
  const { t }  = useTranslation();
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchStaff = useCallback(async (signal: AbortSignal) => {
  const res = await api.get('/staff', { signal });
  return Array.isArray(res.data) ? res.data : [];
  }, []);

  const { data: staff, loading, error, refetch } = useFetch<StaffMember[]>(fetchStaff, []);

  useEffect(() => { if (error) toast.error(t('errors.failedToLoadStaff')); }, [error, t]);

  const handleDelete = async (id: string, name: string) => {
  if (!confirm(`Remove ${name} from the branch?`)) return;
  setDeletingId(id);
  try {
  await api.delete(`/staff/${id}`);
  toast.success(`${name} removed`);
  refetch();
  } catch (err: unknown) {
  toast.error(getErrorMessage(err));
  } finally {
  setDeletingId(null);
  }
  };

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;

  const list = staff ?? [];

  return (
  <div className="space-y-5">
  {/* Hero */}
  <div className="rounded-tile p-6 bg-[#EBF4FF] flex items-start justify-between gap-4">
  <div>
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-[var(--color-action-press)]">{t('staffMgmt.staffManagement')}</h1>
  <p className="text-sm font-medium mt-1" style={{ color: 'var(--color-action)' }}>
  {list.length} {t('staffMgmt.membersInBranch')}
  </p>
  </div>
  <button
  onClick={() => router.push('/branch/staff/new')}
  className="flex items-center gap-2 px-4 py-2 rounded-control text-white text-sm font-semibold shadow-sm transition-opacity hover:opacity-90 shrink-0"
  style={{ backgroundColor: 'var(--color-action)' }}
  >
  <PlusIcon className="w-4 h-4" />
  {t('staffMgmt.addStaff')}
  </button>
  </div>

  {/* Table */}
  <div className="bg-tile rounded-tile border border-rule shadow-sm overflow-hidden">
  {list.length === 0 ? (
  <div className="py-16 text-center text-muted text-sm">
  {t('staffMgmt.noStaffFound')}
  </div>
  ) : (
  <div className="overflow-x-auto">
  <table className="w-full text-sm">
  <thead>
  <tr className="border-b border-rule">
  {['NAME', 'ROLE', 'PHONE', 'PERMISSIONS', 'STATUS', 'ACTIONS'].map(h => (
  <th key={h} className="text-left px-6 py-4 text-xs font-bold text-muted tracking-wider">
  {h}
  </th>
  ))}
  </tr>
  </thead>
  <tbody className="divide-y divide-rule">
  {list.map(s => {
  const permCount = s.permissions?.permissions?.length ?? 0;
  return (
  <tr key={s.id} className="hover:bg-canvas/60 transition-colors">
  {/* Name + email */}
  <td className="px-6 py-4">
  <p className="font-bold text-ink">
  {s.firstName} {s.lastName}
  </p>
  <p className="text-xs text-muted mt-0.5">{s.user.email}</p>
  </td>

  {/* Role badge */}
  <td className="px-6 py-4">
  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wide ${ROLE_COLORS[s.user.role] ?? 'bg-canvas text-muted'}`}>
  {s.user.role}
  </span>
  </td>

  {/* Phone */}
  <td className="px-6 py-4 text-muted">
  {s.phone ?? '—'}
  </td>

  {/* Permissions count */}
  <td className="px-6 py-4 text-muted">
  {permCount} {t('staffMgmt.permissions')}
  </td>

  {/* Status */}
  <td className="px-6 py-4">
  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
  s.status === 'ACTIVE'
  ? 'bg-wash text-action'
  : 'bg-canvas text-muted'
  }`}>
  {s.status}
  </span>
  </td>

  {/* Actions */}
  <td className="px-6 py-4">
  <div className="flex items-center gap-2">
  {/* View */}
  <button
  onClick={() => router.push(`/branch/staff/${s.id}`)}
  className="p-1.5 rounded-control border border-rule text-[var(--color-action)] hover:bg-wash transition-colors"
  title={t('common.view')}
  >
  <EyeIcon className="w-4 h-4" />
  </button>

  {/* Reset / reassign (placeholder — navigates to detail) */}
  <button
  onClick={() => router.push(`/branch/staff/${s.id}`)}
  className="p-1.5 rounded-control border border-rule text-muted hover:bg-canvas transition-colors"
  title={t('staffMgmt.resetPassword')}
  >
  <ArrowPathIcon className="w-4 h-4" />
  </button>

  {/* Delete */}
  <button
  onClick={() => handleDelete(s.id, `${s.firstName} ${s.lastName}`)}
  disabled={deletingId === s.id}
  className="p-1.5 rounded-control border border-rule text-accent hover:bg-accent-wash transition-colors disabled:opacity-50"
  title={t('staffMgmt.remove')}
  >
  <TrashIcon className="w-4 h-4" />
  </button>
  </div>
  </td>
  </tr>
  );
  })}
  </tbody>
  </table>
  </div>
  )}
  </div>
  </div>
  );
}
