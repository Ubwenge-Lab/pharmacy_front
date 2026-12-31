// frontend/src/app/branch/leave/page.tsx

'use client';

import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import LeaveRequestForm from '@/components/shared/LeaveRequestForm';
import LeaveHistoryList from '@/components/shared/LeaveHistoryList';
import LeaveBalanceSummary from '@/components/shared/LeaveBalanceSummary';
import LeaveReviewList from '@/components/shared/LeaveReviewList';
import LeaveBalanceEditor from '@/components/shared/LeaveBalanceEditor';
import PageHeader from '@/components/shell/PageHeader';
import { EmptyState, Panel, Tabs } from '@/components/ui';
import { EmployeeLeaveBalances, LeaveBalanceEntry, LeaveRequest } from '@/types/leave';

type Tab = 'my-leave' | 'team-requests' | 'set-days';

const CURRENT_YEAR = new Date().getFullYear();

export default function BranchLeavePage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('team-requests');
  const [myLeaveTab, setMyLeaveTab] = useState<'request' | 'history'>('request');

  // My own leave (as the branch manager — reviewed by the pharmacy owner)
  const fetchMyRequests = useCallback(async (signal: AbortSignal) => {
  const res = await api.get('/leave/my-requests', { signal });
  return res.data as LeaveRequest[];
  }, []);
  const { data: myRequests, loading: loadingMyRequests, refetch: refetchMyRequests } =
  useFetch<LeaveRequest[]>(fetchMyRequests, []);

  const fetchMyBalances = useCallback(async (signal: AbortSignal) => {
  const res = await api.get('/leave/my-balances', { signal });
  return res.data as LeaveBalanceEntry[];
  }, []);
  const { data: myBalances, loading: loadingMyBalances, refetch: refetchMyBalances } =
  useFetch<LeaveBalanceEntry[]>(fetchMyBalances, []);

  // My branch's staff leave requests (I approve/reject these)
  const fetchTeamRequests = useCallback(async (signal: AbortSignal) => {
  const res = await api.get('/leave/branch/requests', { signal });
  return res.data as LeaveRequest[];
  }, []);
  const { data: teamRequests, loading: loadingTeamRequests, refetch: refetchTeamRequests } =
  useFetch<LeaveRequest[]>(fetchTeamRequests, []);

  // My branch's staff leave balances (I configure these)
  const fetchTeamBalances = useCallback(async (signal: AbortSignal) => {
  const res = await api.get(`/leave/branch/balances?year=${CURRENT_YEAR}`, { signal });
  return res.data as EmployeeLeaveBalances[];
  }, []);
  const { data: teamBalances, loading: loadingTeamBalances, refetch: refetchTeamBalances } =
  useFetch<EmployeeLeaveBalances[]>(fetchTeamBalances, []);

  const refreshMyLeave = () => { refetchMyRequests(); refetchMyBalances(); };
  const refreshTeam = () => { refetchTeamRequests(); refetchTeamBalances(); };

  const pendingCount = (teamRequests ?? []).filter((r) => r.status === 'PENDING').length;

  return (
  <div className="mx-auto max-w-5xl space-y-3">
  <PageHeader
  eyebrow={t('bPg.branchLeave', 'Branch - leave')}
  title={t('leave.managerPageTitle', 'Leave management')}
  lede={t('leave.managerPageSubtitle')}
  facts={[
  { label: t('bPg.awaitingReview', 'Awaiting review'), value: String(pendingCount) },
  { label: t('bPg.teamRequests', 'Team requests'), value: String((teamRequests ?? []).length) },
  { label: t('bPg.staffWithBalances', 'Staff with balances'), value: String((teamBalances ?? []).length) },
  ]}
  />

  <Tabs
  items={[
  { id: 'team-requests', label: `${t('leave.tabTeamRequests')}${pendingCount > 0 ? ` (${pendingCount})` : ''}` },
  { id: 'set-days', label: t('leave.tabSetDays') },
  { id: 'my-leave', label: t('leave.tabMyLeave') },
  ]}
  value={tab}
  onChange={(id) => setTab(id as Tab)}
  />

  {/* Team requests (approve/reject own branch staff) */}
  {tab === 'team-requests' && (
  loadingTeamRequests ? (
  <div className="flex justify-center py-12"><LoadingSpinner /></div>
  ) : (
  <LeaveReviewList requests={teamRequests ?? []} onChanged={refreshTeam} />
  )
  )}

  {/* Set annual/other leave day allocations for own branch staff */}
  {tab === 'set-days' && (
  loadingTeamBalances ? (
  <div className="flex justify-center py-12"><LoadingSpinner /></div>
  ) : (teamBalances ?? []).length === 0 ? (
  <Panel><EmptyState title={t('leave.noStaffYet')} /></Panel>
  ) : (
  <LeaveBalanceEditor
  employees={teamBalances ?? []}
  scope="branch"
  year={CURRENT_YEAR}
  onChanged={refreshTeam}
  />
  )
  )}

  {/* My own leave — reviewed by the pharmacy owner */}
  {tab === 'my-leave' && (
  <div className="space-y-3">
  {loadingMyBalances ? (
  <div className="flex justify-center py-8"><LoadingSpinner /></div>
  ) : (
  <LeaveBalanceSummary balances={myBalances ?? []} />
  )}

  <Tabs
  items={[{ id: 'request', label: t('leave.tabRequest') }, { id: 'history', label: t('leave.tabHistory') }]}
  value={myLeaveTab}
  onChange={(id) => setMyLeaveTab(id as 'request' | 'history')}
  />

  {myLeaveTab === 'request' ? (
  <LeaveRequestForm onSubmitted={refreshMyLeave} />
  ) : loadingMyRequests ? (
  <div className="flex justify-center py-12"><LoadingSpinner /></div>
  ) : (
  <LeaveHistoryList requests={myRequests ?? []} onChanged={refreshMyLeave} />
  )}
  </div>
  )}
  </div>
  );
}
