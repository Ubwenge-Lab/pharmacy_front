'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';

interface AttendanceRecord {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'CLOCKED_OUT' | 'COMPLETED' | 'REJECTED';
  clockInTime: string; clockOutTime?: string;
  totalHours?: number; notes?: string; rejectionReason?: string;
  staff: { firstName: string; lastName: string; user: { email: string; role: string } };
  clockInApprover?: { firstName: string; lastName: string };
  clockOutApprover?: { firstName: string; lastName: string };
}

const STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-accent-wash text-accent',
  APPROVED: 'bg-wash  text-action',
  CLOCKED_OUT: 'bg-accent-wash text-accent',
  COMPLETED: 'bg-wash text-action',
  REJECTED: 'bg-accent-wash  text-accent',
};

export default function BranchAttendancePage() {
  const { t } = useTranslation();
  const [actionId, setActionId] = useState<string | null>(null);
  const [filter, setFilter]  = useState<string>('all');

  const fetchAttendanceData = useCallback(async (signal: AbortSignal) => {
  const res = await api.get('/attendance/branch', { signal });
  return res.data;
  }, []);

  const { data, loading, error, refetch } = useFetch<AttendanceRecord[]>(fetchAttendanceData, []);
  const records = data ?? [];

  useEffect(() => { if (error) toast.error(t('errors.failedToLoadAttendance')); }, [error, t]);

  const handleAction = async (
  id: string,
  action: 'approve-clock-in' | 'reject-clock-in' | 'approve-clock-out' | 'reject-clock-out',
  ) => {
  const isReject = action.includes('reject');
  const reason  = isReject ? prompt('Reason for rejection (optional):') ?? '' : '';
  setActionId(id + '-' + action);
  try {
  await api.put(`/attendance/${id}/${action}`, isReject ? { reason } : {});
  toast.success(isReject ? t('attendance.rejected') : t('attendance.approved'));
  await refetch();
  } catch (e: unknown) { toast.error(getErrorMessage(e)); }
  finally { setActionId(null); }
  };

  const formatTime = (d?: string) =>
  d ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
  const formatDate = (d: string) =>
  new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

  const filtered = filter === 'all' ? records : records.filter(r => r.status === filter);
  const statuses = ['all', 'PENDING', 'APPROVED', 'CLOCKED_OUT', 'COMPLETED', 'REJECTED'];

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;

  return (
  <div className="space-y-5">
  {/* Hero */}
  <div className="rounded-tile p-6 bg-[#EBF4FF]">
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-[var(--color-action-press)]">{t('attendance.attendance')}</h1>
  <p className="text-sm font-medium text-[var(--color-action)] mt-1">{records.length} {t('staffMgmt.records')}</p>
  </div>

  {/* Filter pills */}
  <div className="flex flex-wrap gap-2">
  {statuses.map(s => (
  <button key={s} onClick={() => setFilter(s)}
  className={`px-3 py-1.5 rounded-control text-xs font-semibold transition-all ${
  filter === s ? 'text-white' : 'bg-tile border border-rule text-muted hover:bg-canvas'
  }`}
  style={filter === s ? { backgroundColor: 'var(--color-action)' } : {}}>
  {s === 'all' ? t('attendance.all') : s.replace(/_/g, ' ')}
  </button>
  ))}
  </div>

  {/* Table */}
  {filtered.length === 0 ? (
  <div className="bg-tile rounded-tile border border-rule py-16 text-center text-muted text-sm">
  {t('attendance.noRecordsFound')}
  </div>
  ) : (
  <div className="bg-tile rounded-tile border border-rule shadow-sm overflow-hidden">
  <div className="overflow-x-auto">
  <table className="w-full text-sm">
  <thead className="bg-canvas/60 border-b border-rule">
  <tr>
  {['Staff', 'Date', 'Clock In', 'Clock Out', 'Hours', 'Status', 'Actions'].map(h => (
  <th key={h} className="text-left px-5 py-3.5 text-xs font-bold text-muted uppercase tracking-wider">{h}</th>
  ))}
  </tr>
  </thead>
  <tbody className="divide-y divide-rule">
  {filtered.map(r => (
  <tr key={r.id} className="hover:bg-canvas/60 transition-colors">
  <td className="px-5 py-3.5">
  <p className="font-semibold text-ink">{r.staff.firstName} {r.staff.lastName}</p>
  <p className="text-xs text-muted">{r.staff.user.role}</p>
  </td>
  <td className="px-5 py-3.5 text-muted text-xs">{formatDate(r.clockInTime)}</td>
  <td className="px-5 py-3.5 text-muted">{formatTime(r.clockInTime)}</td>
  <td className="px-5 py-3.5 text-muted">{formatTime(r.clockOutTime)}</td>
  <td className="px-5 py-3.5 text-muted">{r.totalHours ? `${r.totalHours.toFixed(1)}h` : '—'}</td>
  <td className="px-5 py-3.5">
  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLES[r.status]}`}>
  {r.status.replace(/_/g, ' ')}
  </span>
  </td>
  <td className="px-5 py-3.5">
  <div className="flex gap-1.5">
  {r.status === 'PENDING' && <>
  <button onClick={() => handleAction(r.id, 'approve-clock-in')} disabled={!!actionId}
  className="p-1.5 rounded-control border border-action/30 text-action hover:bg-wash disabled:opacity-50">
  <CheckCircleIcon className="w-4 h-4" />
  </button>
  <button onClick={() => handleAction(r.id, 'reject-clock-in')} disabled={!!actionId}
  className="p-1.5 rounded-control border border-accent/30 text-accent hover:bg-accent-wash disabled:opacity-50">
  <XCircleIcon className="w-4 h-4" />
  </button>
  </>}
  {r.status === 'CLOCKED_OUT' && <>
  <button onClick={() => handleAction(r.id, 'approve-clock-out')} disabled={!!actionId}
  className="p-1.5 rounded-control border border-action/30 text-action hover:bg-wash disabled:opacity-50">
  <CheckCircleIcon className="w-4 h-4" />
  </button>
  <button onClick={() => handleAction(r.id, 'reject-clock-out')} disabled={!!actionId}
  className="p-1.5 rounded-control border border-accent/30 text-accent hover:bg-accent-wash disabled:opacity-50">
  <XCircleIcon className="w-4 h-4" />
  </button>
  </>}
  {['APPROVED', 'COMPLETED', 'REJECTED'].includes(r.status) && (
  <span className="text-xs text-muted/60">—</span>
  )}
  </div>
  </td>
  </tr>
  ))}
  </tbody>
  </table>
  </div>
  </div>
  )}
  </div>
  );
}
