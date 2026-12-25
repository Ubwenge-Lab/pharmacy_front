'use client';
// src/app/pharmacy/branches/[id]/page.tsx

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter, useParams } from 'next/navigation';
import { ArrowLeftIcon, UsersIcon, EnvelopeIcon } from '@heroicons/react/24/outline';
import api, { unwrapItem } from '@/lib/api';
import type { BranchDetail } from '@/types';
import { getErrorMessage } from '@/lib/errorHandler';
import { formatCurrency } from '@/lib/currency';
import { Button, EmptyState, Kpi, Panel, Skeleton, SuccessCheck, Tag } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';

/**
 * One branch: what it earns, who works there, and whether its manager can log in.
 *
 * The manager account is the part that goes wrong silently - a branch can look
 * active while nobody is able to sign in - so it is its own panel with the two
 * steps (create, then resend) separated and explained.
 *
 * "Disable branch" and "Reassign manager" were drawn as buttons with no handler
 * at all. Reassign is gone until there is an endpoint; disable is left to the
 * backend, because the only mutation available today is DELETE, which is not
 * the same thing as deactivating.
 */

const statusLabel = (s: string) => {
  if (s === 'APPROVED') return 'active';
  if (s === 'INVITED') return 'pending setup';
  if (s === 'PENDING') return 'pending approval';
  return (s ?? '—').toLowerCase();
};

export default function BranchDetailPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { id } = useParams();
  const [branch, setBranch] = useState<BranchDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [sendingCreds, setSendingCreds] = useState(false);
  const [resendingCreds, setResendingCreds] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      const r = await api.get(`/branches/${id}`, { signal });
      return unwrapItem<BranchDetail>(r.data);
    },
    [id],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then(setBranch)
      .catch((err) => {
        if (err?.code === 'ERR_CANCELED') return;
        const status = err?.response?.status;
        if (status === 404) setFetchError(t('pharmacyOwner.branchNotFound', 'Branch not found.'));
        else if (status === 401 || status === 403)
          setFetchError(t('errors.sessionExpired', 'Session expired. Please log in again.'));
        else setFetchError(t('errors.failedToLoadBranch', 'Could not load branch details. Try again shortly.'));
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [load, t]);

  const showMsg = (text: string, ok: boolean) => {
    setActionMsg({ text, ok });
    setTimeout(() => setActionMsg(null), 4000);
  };

  const handleSendCredentials = async () => {
    setSendingCreds(true);
    try {
      await api.post(`/branches/${id}/send-credentials`);
      showMsg(t('pharmacyOwner.credentialsSent', 'Credentials sent'), true);
      setBranch(await load());
    } catch (error: unknown) {
      showMsg(getErrorMessage(error), false);
    } finally {
      setSendingCreds(false);
    }
  };

  const handleResend = async () => {
    setResendingCreds(true);
    try {
      await api.post(`/branches/${id}/resend`);
      showMsg(t('pharmacyOwner.credentialsResent', 'Credentials resent'), true);
    } catch (error: unknown) {
      showMsg(getErrorMessage(error), false);
    } finally {
      setResendingCreds(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-busy="true" aria-live="polite">
        <span className="sr-only">{t('pOwn.loadingBranch', 'Loading branch')}</span>
        <div className="space-y-2"><Skeleton className="h-3 w-32" /><Skeleton className="h-8 w-64" /></div>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[92px] rounded-tile" />)}
        </div>
        <Skeleton className="h-[240px] rounded-tile" />
      </div>
    );
  }

  if (fetchError || !branch) {
    return (
      <div className="space-y-2.5">
        <button
          onClick={() => router.push('/pharmacy/branches')}
          className="flex items-center gap-1.5 text-[14px] text-muted transition-colors hover:text-ink"
        >
          <ArrowLeftIcon className="h-3.5 w-3.5" aria-hidden />
          {t('pharmacyOwner.backToBranches', 'Back to branches')}
        </button>
        <Panel>
          <EmptyState
            title={fetchError ?? t('common.noData', 'Nothing to show')}
            action={
              <Button variant="secondary" onClick={() => router.push('/pharmacy/branches')}>
                {t('pharmacyOwner.backToBranches', 'Back to branches')}
              </Button>
            }
          />
        </Panel>
      </div>
    );
  }

  const managerEmail = branch.manager?.email ?? null;
  const hasManager = !!branch.manager;
  const staffList = branch.staff ?? [];

  return (
    <div className="space-y-3">
      <button
        onClick={() => router.push('/pharmacy/branches')}
        className="-ml-1 flex min-h-11 items-center gap-1.5 px-1 text-[14px] font-semibold text-action transition-colors hover:text-action-press"
      >
        <ArrowLeftIcon className="h-4 w-4" aria-hidden />
        {t('pharmacyOwner.backToBranches', 'Back to branches')}
      </button>

      <PageHeader
        eyebrow={t('pOwn.pharmacyBranch', 'Pharmacy · branch')}
        title={branch.name}
        lede={[branch.address, branch.phone].filter(Boolean).join(' · ') || t('pOwn.noAddressRecorded', 'No address recorded')}
        actions={
          <Tag tone={branch.branchStatus === 'APPROVED' ? 'positive' : branch.branchStatus === 'PENDING' || branch.branchStatus === 'INVITED' ? 'caution' : 'neutral'}>
            {statusLabel(branch.branchStatus)}
          </Tag>
        }
      />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Kpi
          label={t('common.monthly_revenue', 'Revenue, this month')}
          value={formatCurrency(branch.monthlyRevenue ?? 0)}
          context="this month"
        />
        <Kpi
          label={t('pharmacyOwner.staffMembers', 'Staff')}
          value={String(staffList.length)}
          context={staffList.length === 1 ? 'person' : 'people'}
        />
        <Kpi label={t('pOwn.medications', 'Medications')} value={String(branch.medicationCount ?? 0)} context="SKUs recorded" />
        <Kpi
          label={t('pharmacyOwner.manager', 'Manager')}
          value={hasManager ? 'set' : 'none'}
          context={managerEmail ?? t('common.unassigned', 'not assigned')}
          tone={hasManager ? 'default' : 'alert'}
        />
      </div>

      <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <Panel className="overflow-hidden">
          <div className="flex items-center gap-1.5 border-b border-rule px-3.5 py-2.5">
            <UsersIcon className="h-3.5 w-3.5 text-muted" aria-hidden />
            <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
              {t('pharmacyOwner.staffMembers', 'Staff')}
            </h2>
          </div>
          {staffList.length === 0 ? (
            <EmptyState
              title={t('pharmacyOwner.noStaff', 'Nobody works here yet')}
              description={t('pharmacyOwner.noStaffHint', 'Staff assigned to this branch appear here.')}
            />
          ) : (
            <ul className="divide-y divide-rule">
              {staffList.map((s: any) => (
                <li key={s.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-[14px] text-ink">
                      {[s.firstName, s.lastName].filter(Boolean).join(' ') || t('pOwn.unnamed', 'Unnamed')}
                    </p>
                    <p className="truncate text-[12px] text-muted">{s.user?.email ?? 'no email on file'}</p>
                  </div>
                  <Tag tone={s.status === 'ACTIVE' ? 'positive' : 'neutral'}>
                    {(s.status ?? 'unknown').toLowerCase()}
                  </Tag>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <div className="space-y-2.5">
          {actionMsg && (
            <p
              role="status"
              className={
                'rounded-control px-3 py-2 text-[14px] ' +
                (actionMsg.ok ? 'bg-wash text-action-press' : 'bg-accent-wash text-alert')
              }
            >
              <span className="flex items-center gap-2">
                {actionMsg.ok && <SuccessCheck size={18} />}
                {actionMsg.text}
              </span>
            </p>
          )}

          <Panel className="p-3.5">
            <div className="flex items-center gap-1.5">
              <EnvelopeIcon className="h-3.5 w-3.5 text-muted" aria-hidden />
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('superAdminPages.managerAccount', 'Manager account')}
              </h2>
            </div>

            <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
              {hasManager
                ? t('pharmacyOwner.managerExists', 'An account exists for') + ' ' + managerEmail + '.'
                : `${t('pharmacyOwner.managerMissing', 'No account yet for')} ${
                    branch.branchManagerEmail ?? 'this branch'
                  }.`}
            </p>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Button size="sm" onClick={handleSendCredentials} loading={sendingCreds} disabled={hasManager}>
                {t('pharmacyOwner.sendCredentials', 'Send credentials')}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={handleResend}
                loading={resendingCreds}
                disabled={!hasManager || branch.branchStatus === 'APPROVED'}
              >
                {t('pharmacyOwner.resendCredentials', 'Resend')}
              </Button>
            </div>

            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
              {hasManager
                ? t(
                    'pharmacyOwner.resendHint',
                    'Resend sends a new password. It is unavailable once the branch is approved.',
                  )
                : t('pharmacyOwner.sendHint', 'Send once to create the manager login.')}
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
