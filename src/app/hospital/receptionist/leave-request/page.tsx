// src/app/hospital/receptionist/leave-request/page.tsx

'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { api, unwrapData } from '@/lib/api';
import { notifyError, notifySuccess } from '@/lib/notify';
import PageHeader from '@/components/shell/PageHeader';
import { Panel, Tabs } from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Pill, type PillTone, btnGhost, btnPrimary, field, label, ListFooter } from '@/components/hospital/portalKit';

type LeaveStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'CANCELLED';

interface LeaveRow {
  id: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason?: string | null;
  status: LeaveStatus;
  createdAt?: string;
}

const LEAVE_TYPES = ['Annual Leave', 'Sick Leave', 'Unpaid Leave'];

const STATUS: Record<string, { text: string; tone: PillTone }> = {
  APPROVED: { text: 'Approved', tone: 'action' },
  PENDING: { text: 'Pending', tone: 'amber' },
  REJECTED: { text: 'Rejected', tone: 'accent' },
  CANCELLED: { text: 'Cancelled', tone: 'muted' },
};

const fmt = (iso?: string) => {
  if (!iso) return 'Not recorded';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? 'Not recorded' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};

const daysBetween = (s: string, e: string) => {
  if (!s || !e) return 0;
  const diff = Math.round((new Date(e).getTime() - new Date(s).getTime()) / 86_400_000) + 1;
  return diff > 0 ? diff : 0;
};

type TabId = 'request' | 'history';

export default function HospitalReceptionistLeaveRequestPage() {
  const { user } = useAuth();
  const hospitalId = (user as { hospitalId?: string } | null)?.hospitalId || '';

  const [tab, setTab] = useState<TabId>('request');
  const [history, setHistory] = useState<LeaveRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [leaveType, setLeaveType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!hospitalId) {
      setLoading(false);
      setError('No hospital session found. Sign in again to manage leave.');
      return;
    }
    setLoading(true);
    setError('');
    api
      .get(`/hospitals/${hospitalId}/receptionist/leaves`)
      .then((res) => setHistory(unwrapData<LeaveRow>(res.data)))
      .catch(() => setError('Your leave requests did not load.'))
      .finally(() => setLoading(false));
  }, [hospitalId]);

  useEffect(() => { load(); }, [load]);

  const count = (s: LeaveStatus) => history.filter((h) => h.status === s).length;
  const duration = daysBetween(startDate, endDate);

  const submit = async () => {
    if (!leaveType) return notifyError(null, 'Choose a leave type first.');
    if (!startDate || !endDate) return notifyError(null, 'Choose a start and end date.');
    if (duration <= 0) return notifyError(null, 'The end date must be on or after the start date.');
    setSubmitting(true);
    try {
      await api.post(`/hospitals/${hospitalId}/receptionist/leaves`, {
        leaveType,
        startDate,
        endDate,
        reason: reason.trim() || undefined,
      });
      notifySuccess('Leave request submitted');
      setLeaveType('');
      setStartDate('');
      setEndDate('');
      setReason('');
      load();
      setTab('history');
    } catch (err) {
      notifyError(err, 'Leave request could not be submitted');
    } finally {
      setSubmitting(false);
    }
  };

  const cancel = async (id: string) => {
    setCancelling(id);
    try {
      await api.patch(`/hospitals/${hospitalId}/receptionist/leaves/${id}`);
      setHistory((prev) => prev.map((h) => (h.id === id ? { ...h, status: 'CANCELLED' } : h)));
      notifySuccess('Leave request cancelled');
    } catch (err) {
      notifyError(err, 'Leave request could not be cancelled');
    } finally {
      setCancelling(null);
    }
  };

  const columns: Column<LeaveRow>[] = [
    {
      key: 'type',
      header: 'Leave',
      sortValue: (h) => h.leaveType,
      cell: (h) => (
        <>
          <span className="block text-[12px] font-semibold text-ink">{h.leaveType}</span>
          <span className="block max-w-[28ch] truncate text-[10px] text-muted">{h.reason || 'No reason given'}</span>
        </>
      ),
    },
    {
      key: 'dates',
      header: 'Dates',
      sortValue: (h) => h.startDate,
      cell: (h) => (
        <span className="whitespace-nowrap text-ink">
          {fmt(h.startDate)} - {fmt(h.endDate)}
          <span className="block text-[10px] text-muted">{daysBetween(h.startDate, h.endDate)} days</span>
        </span>
      ),
    },
    { key: 'requested', header: 'Requested', cell: (h) => <span className="whitespace-nowrap text-muted">{fmt(h.createdAt)}</span> },
    { key: 'status', header: 'Status', cell: (h) => { const s = STATUS[h.status] ?? STATUS.PENDING; return <Pill tone={s.tone}>{s.text}</Pill>; } },
    {
      key: 'action',
      header: '',
      cell: (h) =>
        h.status === 'PENDING' ? (
          <div className="flex justify-end">
            <button onClick={() => cancel(h.id)} disabled={cancelling === h.id} className={btnGhost}>
              {cancelling === h.id ? 'Cancelling...' : 'Cancel'}
            </button>
          </div>
        ) : null,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PageHeader
        eyebrow="Reception - leave"
        title="Leave"
        lede="Request time off and follow the decision on each request."
        facts={[
          { label: 'Pending', value: loading ? '-' : String(count('PENDING')) },
          { label: 'Approved', value: loading ? '-' : String(count('APPROVED')) },
          { label: 'Rejected', value: loading ? '-' : String(count('REJECTED')) },
          { label: 'Leave balance', value: 'Not recorded' },
        ]}
      />

      <Tabs
        items={[
          { id: 'request', label: 'Request leave' },
          { id: 'history', label: `History (${history.length})` },
        ]}
        value={tab}
        onChange={(id) => setTab(id as TabId)}
      />

      {tab === 'request' ? (
        <Panel className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="lv-type" className={label}>Leave type</label>
              <select id="lv-type" value={leaveType} onChange={(e) => setLeaveType(e.target.value)} className={field}>
                <option value="">Select a type</option>
                {LEAVE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="lv-start" className={label}>Start date</label>
              <input id="lv-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className={field} />
            </div>
            <div>
              <label htmlFor="lv-end" className={label}>End date</label>
              <input id="lv-end" type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)} className={field} />
            </div>
          </div>
          <div className="mt-3">
            <label htmlFor="lv-reason" className={label}>Reason (optional)</label>
            <textarea id="lv-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Anything your manager should know" className={`${field} resize-none`} />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
            <p className="text-[10.5px] text-muted">{duration > 0 ? `${duration} ${duration === 1 ? 'day' : 'days'} requested` : 'Choose dates to see the length of the request.'}</p>
            <button onClick={submit} disabled={submitting} className={btnPrimary}>{submitting ? 'Submitting...' : 'Submit request'}</button>
          </div>
        </Panel>
      ) : (
        <Panel className="overflow-hidden p-0">
          {error ? (
            <div className="px-3 py-8 text-center">
              <p className="text-[11.5px] text-ink">{error}</p>
              <button onClick={load} className={`${btnGhost} mt-2`}>Try again</button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <DataTable
                columns={columns}
                rows={history}
                rowKey={(h) => h.id}
                loading={loading}
                emptyTitle="No leave requests yet."
                emptyBody="Requests you submit appear here with their status."
              />
            </div>
          )}
          <div className="border-t border-rule px-3 py-2">
            <ListFooter noun="leave requests" shown={history.length} total={history.length} />
          </div>
        </Panel>
      )}
    </div>
  );
}
