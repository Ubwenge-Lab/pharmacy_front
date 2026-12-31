// frontend/src/app/staff/leave/page.tsx

'use client';

import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import LeaveRequestForm from '@/components/shared/LeaveRequestForm';
import LeaveHistoryList from '@/components/shared/LeaveHistoryList';
import LeaveBalanceSummary from '@/components/shared/LeaveBalanceSummary';
import { LeaveBalanceEntry, LeaveRequest } from '@/types/leave';
import PageHeader from '@/components/shell/PageHeader';
import { Tabs } from '@/components/ui';

type Tab = 'request' | 'history';

export default function StaffLeavePage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('request');

  const fetchRequests = useCallback(async (signal: AbortSignal) => {
    const res = await api.get('/leave/my-requests', { signal });
    return res.data as LeaveRequest[];
  }, []);
  const { data: requests, loading: loadingRequests, error: requestsError, refetch: refetchRequests } =
    useFetch<LeaveRequest[]>(fetchRequests, []);

  const fetchBalances = useCallback(async (signal: AbortSignal) => {
    const res = await api.get('/leave/my-balances', { signal });
    return res.data as LeaveBalanceEntry[];
  }, []);
  const { data: balances, loading: loadingBalances, refetch: refetchBalances } =
    useFetch<LeaveBalanceEntry[]>(fetchBalances, []);

  useState(() => {
    if (requestsError) toast.error(t('leave.failedToLoad'));
  });

  const refreshAll = () => {
    refetchRequests();
    refetchBalances();
  };

  const list = requests ?? [];
  const count = (status: string) => list.filter((r) => r.status === status).length;
  const annual = (balances ?? []).find((b) => b.leaveType === 'ANNUAL');

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PageHeader
        eyebrow={t('sPos.staffLeave', 'Staff - leave')}
        title={t('leave.pageTitle', 'Leave')}
        lede={t('leave.pageSubtitle', 'Request time off and follow your requests.')}
        facts={[
          { label: t('sPos.annualLeft', 'Annual left'), value: annual ? `${annual.remainingDays} of ${annual.allocatedDays} days` : t('sPos.notRecorded', 'Not recorded') },
          { label: t('sPos.pending', 'Pending'), value: loadingRequests ? '-' : String(count('PENDING')) },
          { label: t('sPos.approved', 'Approved'), value: loadingRequests ? '-' : String(count('APPROVED')) },
          { label: t('sPos.rejected', 'Rejected'), value: loadingRequests ? '-' : String(count('REJECTED')) },
        ]}
      />

      {loadingBalances ? (
        <div className="flex justify-center py-8"><LoadingSpinner /></div>
      ) : (
        <LeaveBalanceSummary balances={balances ?? []} />
      )}

      <Tabs
        items={[
          { id: 'request', label: t('leave.tabRequest', 'Request leave') },
          { id: 'history', label: `${t('leave.tabHistory', 'History')} (${list.length})` },
        ]}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
      />

      {tab === 'request' ? (
        <LeaveRequestForm onSubmitted={refreshAll} />
      ) : loadingRequests ? (
        <div className="flex justify-center py-12"><LoadingSpinner /></div>
      ) : (
        <LeaveHistoryList requests={list} onChanged={refreshAll} />
      )}
    </div>
  );
}
