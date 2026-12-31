'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import StatusBadge from '@/components/shared/StatusBadge';
import { ClockIcon } from '@heroicons/react/24/outline';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import { reportFailure } from '@/lib/reportFailure';


interface AttendanceRecord {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'CLOCKED_OUT' | 'COMPLETED' | 'REJECTED';
  clockInTime: string;
  clockOutTime?: string;
  totalHours?: number;
  notes?: string;
  rejectionReason?: string;
  clockInApprover?: { firstName: string; lastName: string };
  clockOutApprover?: { firstName: string; lastName: string };
}

const STATUS_KEYS: Record<string, string> = {
  PENDING: 'attendance.statusPending',
  APPROVED: 'attendance.statusApproved',
  CLOCKED_OUT: 'attendance.statusClockedOut',
  COMPLETED: 'attendance.statusCompleted',
  REJECTED: 'attendance.statusRejected',
};

export default function StaffAttendancePage() {
  const { t, i18n } = useTranslation();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalHours, setTotalHours] = useState(0);

  useEffect(() => { fetchAttendance(); }, []);

  const fetchAttendance = async () => {
    try {
      const res = await api.get('/attendance/my-attendance');
      setRecords(res.data);
      const hours = res.data.reduce((sum: number, r: AttendanceRecord) => sum + (r.totalHours || 0), 0);
      setTotalHours(hours);
    } catch (e) {
      // Records stay empty on failure (the failure is reported, deduped)
      reportFailure('dashboard', 'staff-attendance', e);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (dateStr?: string) =>
    dateStr ? new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';

  const formatDate = (dateStr: string) =>
    new Date(dateStr).toLocaleDateString(i18n.language || 'en', { weekday: 'short', month: 'short', day: 'numeric' });

  const completedCount = records.filter(r => r.status === 'COMPLETED').length;

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;

  return (
    <div className="mx-auto max-w-3xl space-y-3">
      <PageHeader
        eyebrow={t('sPos.staffAttendance', 'Staff - attendance')}
        title={t('attendance.myAttendance', 'My attendance')}
        lede={t('attendance.yourShiftHistory', 'Your shift history')}
        facts={[
          { label: t('staffMgmt.totalRecords', 'Records'), value: String(records.length) },
          { label: t('staffMgmt.completedShifts', 'Completed shifts'), value: String(completedCount) },
          { label: t('staffMgmt.totalHours', 'Total hours'), value: `${totalHours.toFixed(1)}h` },
        ]}
      />

      {records.length === 0 ? (
        <Panel className="p-8 text-center">
          <ClockIcon className="mx-auto mb-3 h-8 w-8 text-muted" aria-hidden />
          <p className="text-[14px] font-semibold text-ink">{t('attendance.noRecordsYet', 'No attendance records yet')}</p>
          <p className="mt-1 text-[12px] text-muted">{t('attendance.firstShiftMessage', 'Your records will appear here after your first shift.')}</p>
        </Panel>
      ) : (
        <Panel className="overflow-hidden p-0">
          <div className="divide-y divide-rule">
            {records.map((record) => (
              <div key={record.id} className="px-4 py-3">
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <p className="text-[14px] font-semibold text-ink">{formatDate(record.clockInTime)}</p>
                  <StatusBadge status={record.status} label={t(STATUS_KEYS[record.status] || 'attendance.statusPending')} />
                </div>
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-[14px] text-muted">
                  <div>
                    <span className="text-[12px] uppercase tracking-[0.1em]">{t('attendance.in', 'In')}</span>{' '}
                    <span className="tabular-nums text-ink">{formatTime(record.clockInTime)}</span>
                    {record.clockInApprover && <span className="ml-1 text-[12px] text-action">{record.clockInApprover.firstName}</span>}
                  </div>
                  {record.clockOutTime && (
                    <div>
                      <span className="text-[12px] uppercase tracking-[0.1em]">{t('attendance.out', 'Out')}</span>{' '}
                      <span className="tabular-nums text-ink">{formatTime(record.clockOutTime)}</span>
                      {record.clockOutApprover && <span className="ml-1 text-[12px] text-action">{record.clockOutApprover.firstName}</span>}
                    </div>
                  )}
                  {record.totalHours ? <div className="font-semibold tabular-nums text-ink">{record.totalHours.toFixed(1)}h</div> : null}
                </div>
                {record.rejectionReason && (
                  <p className="mt-1 text-[12px] text-alert">{t('attendance.rejectionLabel', 'Reason:')} {record.rejectionReason}</p>
                )}
              </div>
            ))}
          </div>
          <p className="border-t border-rule px-4 py-2 text-[12px] tabular-nums text-muted">{t('sPos.endOfRecordsLengthOf', { defaultValue: 'End of records - {{length}} of {{length2}}', length: records.length, length2: records.length })}</p>
        </Panel>
      )}
    </div>
  );
}
