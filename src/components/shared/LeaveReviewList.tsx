// frontend/src/components/shared/LeaveReviewList.tsx
//
// Used by both the branch manager portal and the pharmacy owner portal.
// Authorization is enforced server-side; this component renders whatever the
// backend returns for the caller.

'use client';

import { uiLang } from '@/lib/tr';
import { formatKigaliDate } from '@/lib/time';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { CheckIcon, XMarkIcon, ClockIcon } from '@heroicons/react/24/outline';
import { LeaveRequest, requesterDisplayName } from '@/types/leave';
import { Button, EmptyState, Panel, Tag } from '@/components/ui';

interface LeaveReviewListProps {
  requests: LeaveRequest[];
  onChanged?: () => void;
  showBranch?: boolean;
}

function formatDate(d: string) {
  return formatKigaliDate(d, uiLang());
}

export default function LeaveReviewList({ requests, onChanged, showBranch }: LeaveReviewListProps) {
  const { t } = useTranslation();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const handleApprove = async (id: string) => {
    setBusyId(id);
    try {
      await api.put(`/leave/${id}/approve`, {});
      toast.success(t('leave.approved', 'Request approved'));
      onChanged?.();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  const submitReject = async () => {
    if (!rejectingId) return;
    if (!rejectReason.trim()) {
      toast.error(t('form.provideReason', 'Give a reason - the requester sees it.'));
      return;
    }
    setBusyId(rejectingId);
    try {
      await api.put(`/leave/${rejectingId}/reject`, { rejectionReason: rejectReason.trim() });
      toast.success(t('leave.rejected', 'Request rejected'));
      setRejectingId(null);
      setRejectReason('');
      onChanged?.();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyId(null);
    }
  };

  if (requests.length === 0) {
    return (
      <EmptyState
        icon={<ClockIcon className="h-7 w-7" aria-hidden />}
        title={t('leave.noRequests', 'No leave requests here')}
        description={t('leave.noRequestsHint', 'Requests appear as soon as someone asks for time off.')}
      />
    );
  }

  return (
    <div className="space-y-2">
      {requests.map((req) => {
        const pending = req.status === 'PENDING';
        const busy = busyId === req.id;
        return (
          <Panel key={req.id} className="px-3.5 py-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[14px] font-semibold text-ink">{requesterDisplayName(req)}</span>
                  <span className="text-[12px] text-muted">{req.requesterRole.replace(/_/g, ' ').toLowerCase()}</span>
                  {showBranch && req.branch && <Tag>{req.branch.name}</Tag>}
                  <Tag
                    tone={
                      req.status === 'APPROVED'
                        ? 'positive'
                        : req.status === 'PENDING'
                          ? 'action'
                          : req.status === 'REJECTED'
                            ? 'alert'
                            : 'neutral'
                    }
                  >
                    {req.status.toLowerCase()}
                  </Tag>
                </div>

                <p className="text-[14px] text-muted">
                  {req.leaveType.replace(/_/g, ' ').toLowerCase()} · {formatDate(req.startDate)} →{' '}
                  {formatDate(req.endDate)} ·{' '}
                  <span className="font-semibold text-ink">
                    {req.totalDays} {t('leave.days', 'days')}
                  </span>
                </p>

                {req.reason && <p className="text-[14px] leading-relaxed text-ink/90">{req.reason}</p>}

                {req.status === 'REJECTED' && req.rejectionReason && (
                  <p className="text-[12px] text-alert">
                    {t('leave.rejectionReason', 'Reason given')}: {req.rejectionReason}
                  </p>
                )}
              </div>

              {pending && (
                <div className="flex shrink-0 items-center gap-1.5">
                  <Button size="sm" onClick={() => handleApprove(req.id)} loading={busy && rejectingId !== req.id}>
                    <CheckIcon className="h-3.5 w-3.5" aria-hidden />
                    {t('leave.approve', 'Approve')}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => {
                      setRejectingId(req.id);
                      setRejectReason('');
                    }}
                  >
                    <XMarkIcon className="h-3.5 w-3.5" aria-hidden />
                    {t('leave.reject', 'Reject')}
                  </Button>
                </div>
              )}
            </div>

            {rejectingId === req.id && (
              <div className="mt-2.5 border-t border-rule pt-2.5">
                <label htmlFor={`reject-${req.id}`} className="text-[12px] font-semibold text-ink">
                  {t('leave.rejectionReason', 'Reason for rejection')}
                </label>
                <textarea
                  id={`reject-${req.id}`}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  rows={2}
                  placeholder={t('checkout2.rejectReasonPlaceholder', 'Explain why, so the requester understands.')}
                  className="mt-1 w-full resize-none rounded-control border border-rule-strong bg-tile px-2.5 py-2 text-[14px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
                />
                <div className="mt-1.5 flex justify-end gap-1.5">
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={() => {
                      setRejectingId(null);
                      setRejectReason('');
                    }}
                  >
                    {t('common.cancel', 'Cancel')}
                  </Button>
                  <Button size="sm" variant="danger" onClick={submitReject} loading={busy}>
                    {t('staffPages.confirmRejection', 'Confirm rejection')}
                  </Button>
                </div>
              </div>
            )}
          </Panel>
        );
      })}
    </div>
  );
}
