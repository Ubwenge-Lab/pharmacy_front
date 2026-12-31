'use client';

import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import LeaveReviewList from '@/components/shared/LeaveReviewList';
import LeaveBalanceEditor from '@/components/shared/LeaveBalanceEditor';
import { EmployeeLeaveBalances, LeaveRequest, LeaveStatus } from '@/types/leave';
import { EmptyState, Panel, Tabs } from '@/components/ui';

/**
 * Leave, for the owner.
 *
 * Two jobs share this page - deciding on requests, and setting how many days
 * someone gets - so they are two tabs rather than two scroll positions. The
 * old navy hero restated the page title the topbar already carries, and the
 * status filters were hand-rolled buttons.
 */

type Tab = 'requests' | 'set-days';

const CURRENT_YEAR = new Date().getFullYear();
const STATUS_FILTERS: (LeaveStatus | 'all')[] = ['all', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'];

export default function PharmacyLeavePage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('requests');
  const [statusFilter, setStatusFilter] = useState<LeaveStatus | 'all'>('PENDING');

  const fetchRequests = useCallback(
    async (signal: AbortSignal) => {
      const query = statusFilter === 'all' ? '' : `?status=${statusFilter}`;
      const res = await api.get(`/leave/pharmacy/requests${query}`, { signal });
      return res.data as LeaveRequest[];
    },
    [statusFilter],
  );
  const { data: requests, loading: loadingRequests, refetch: refetchRequests } =
    useFetch<LeaveRequest[]>(fetchRequests, [statusFilter]);

  const fetchBalances = useCallback(async (signal: AbortSignal) => {
    const res = await api.get(`/leave/pharmacy/balances?year=${CURRENT_YEAR}`, { signal });
    return res.data as EmployeeLeaveBalances[];
  }, []);
  const { data: balances, loading: loadingBalances, refetch: refetchBalances } =
    useFetch<EmployeeLeaveBalances[]>(fetchBalances, []);

  const statusTabs = useMemo(
    () =>
      STATUS_FILTERS.map((s) => ({
        id: s,
        label: s === 'all' ? t('leave.statusAll', 'All') : s.charAt(0) + s.slice(1).toLowerCase(),
      })),
    [t],
  );

  return (
    <div className="space-y-3">
      <Tabs
        items={[
          { id: 'requests', label: t('leave.tabAllRequests', 'Requests') },
          { id: 'set-days', label: t('leave.tabSetDays', 'Set leave days') },
        ]}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
      />

      {tab === 'requests' && (
        <div className="space-y-2.5">
          <Tabs
            items={statusTabs}
            value={statusFilter}
            onChange={(id) => setStatusFilter(id as LeaveStatus | 'all')}
          />

          {loadingRequests ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner />
            </div>
          ) : (
            <LeaveReviewList requests={requests ?? []} onChanged={refetchRequests} showBranch />
          )}
        </div>
      )}

      {tab === 'set-days' &&
        (loadingBalances ? (
          <div className="flex justify-center py-12">
            <LoadingSpinner />
          </div>
        ) : (balances ?? []).length === 0 ? (
          <Panel>
            <EmptyState
              title={t('leave.noStaffYet', 'No staff yet')}
              description={t(
                'leave.noStaffYetHint',
                'Add staff to a branch and their leave balances appear here.',
              )}
            />
          </Panel>
        ) : (
          <LeaveBalanceEditor employees={balances ?? []} scope="pharmacy" year={CURRENT_YEAR} onChanged={refetchBalances} />
        ))}
    </div>
  );
}
