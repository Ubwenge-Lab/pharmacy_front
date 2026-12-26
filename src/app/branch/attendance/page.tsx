'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';
import PageHeader from '@/components/shell/PageHeader';
import { EmptyState, Panel, Table, Td, Th, Tr } from '@/components/ui';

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
  PENDING: 'bg-accent-wash text-alert',
  APPROVED: 'bg-wash  text-action',
  CLOCKED_OUT: 'bg-accent-wash text-alert',
  COMPLETED: 'bg-wash text-action',
  REJECTED: 'bg-accent-wash  text-alert',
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

  useEffect(() => { if (error) toast.error(t('errors.failedToLoadAttendance', 'Could not load attendance.')); }, [error, t]);

  const handleAction = async (
  id: string,
  action: 'approve-clock-in' | 'reject-clock-in' | 'approve-clock-out' | 'reject-clock-out',
  ) => {
  const isReject = action.includes('reject');
  const reason  = isReject ? prompt(t('brC.rejectReasonPrompt', 'Reason for rejection (optional):')) ?? '' : '';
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

  const pendingCount = records.filter((r) => r.status === 'PENDING' || r.status === 'CLOCKED_OUT').length;
  const totalHours = records.reduce((sum, r) => sum + (r.totalHours || 0), 0);

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow={t('bPg.branchAttendance', 'Branch - attendance')}
        title={t('attendance.attendance', 'Attendance')}
        lede={t('bPg.approveClockInsAndClock', 'Approve clock-ins and clock-outs for your branch team.')}
        facts={[
          { label: t('staffMgmt.totalRecords', 'Records'), value: String(records.length) },
          { label: t('bPg.awaitingReview', 'Awaiting review'), value: String(pendingCount) },
          { label: t('staffMgmt.totalHours', 'Total hours'), value: `${totalHours.toFixed(1)}h` },
        ]}
      />

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={t('bPg.filterByStatus', 'Filter by status')}>
        {statuses.map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={filter === s}
            onClick={() => setFilter(s)}
            className={`min-h-8 rounded-full px-3 text-[12px] font-semibold transition-colors ${
              filter === s ? 'bg-wash text-action' : 'border border-rule bg-tile text-muted hover:text-ink'
            }`}
          >
            {s === 'all' ? t('attendance.all', 'All') : s.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <Panel>
          <EmptyState title={t('attendance.noRecordsFound', 'No attendance records found')} description={t('bPg.recordsAppearWhenYourTeam', 'Records appear when your team clocks in.')} />
        </Panel>
      ) : (
        <Panel className="overflow-hidden">
          <Table>
            <thead>
              <tr>
                {[t('analytics.staff', 'Staff'), t('common.date', 'Date'), t('brC.colIn', 'In'), t('brC.colOut', 'Out'), t('attendance.hours', 'Hours'), t('common.status', 'Status'), ''].map((h, i) => (
                  <Th key={i}>{h}</Th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <Tr key={r.id}>
                  <Td>
                    <p className="text-[14px] font-semibold text-ink">{r.staff.firstName} {r.staff.lastName}</p>
                    <p className="text-[12px] text-muted">{r.staff.user.role.replace(/_/g, ' ').toLowerCase()}</p>
                  </Td>
                  <Td className="text-[14px] text-muted">{formatDate(r.clockInTime)}</Td>
                  <Td className="text-[14px] tabular-nums text-ink">{formatTime(r.clockInTime)}</Td>
                  <Td className="text-[14px] tabular-nums text-ink">{formatTime(r.clockOutTime)}</Td>
                  <Td className="text-[14px] tabular-nums text-ink">{r.totalHours ? `${r.totalHours.toFixed(1)}h` : '—'}</Td>
                  <Td>
                    <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${STATUS_STYLES[r.status]}`}>
                      {r.status.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())}
                    </span>
                  </Td>
                  <Td>
                    {(r.status === 'PENDING' || r.status === 'CLOCKED_OUT') && (
                      <div className="flex gap-1.5">
                        <button
                          onClick={() => handleAction(r.id, r.status === 'PENDING' ? 'approve-clock-in' : 'approve-clock-out')}
                          disabled={!!actionId}
                          aria-label={t('sTpl.approveFirstnameLastname', { defaultValue: 'Approve {{firstName}} {{lastName}}', firstName: r.staff.firstName, lastName: r.staff.lastName })}
                          title={t('bPg.approve', 'Approve')}
                          className="grid h-8 w-8 place-items-center rounded-control border border-action/30 text-action hover:bg-wash disabled:opacity-50"
                        >
                          <CheckCircleIcon className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleAction(r.id, r.status === 'PENDING' ? 'reject-clock-in' : 'reject-clock-out')}
                          disabled={!!actionId}
                          aria-label={t('sTpl.rejectFirstnameLastname', { defaultValue: 'Reject {{firstName}} {{lastName}}', firstName: r.staff.firstName, lastName: r.staff.lastName })}
                          title={t('bPg.reject', 'Reject')}
                          className="grid h-8 w-8 place-items-center rounded-control border border-accent/30 text-alert hover:bg-accent-wash disabled:opacity-50"
                        >
                          <XCircleIcon className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
          <p className="border-t border-rule px-4 py-2 text-[12px] tabular-nums text-muted">{t('bPg.endOfRecordsLengthOf', { defaultValue: 'End of records - {{length}} of {{length2}}', length: filtered.length, length2: records.length })}</p>
        </Panel>
      )}
    </div>
  );
}
