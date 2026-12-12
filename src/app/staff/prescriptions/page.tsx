'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api, { unwrapData } from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { useStaffPermissions } from '@/hooks/useStaffPermissions';
import PermissionGate from '@/components/shared/PermissionGate';
import StatusBadge from '@/components/shared/StatusBadge';
import {
  ClipboardDocumentListIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import { CheckCircleIcon as CheckCircleSolid } from '@heroicons/react/24/solid';

type Tab = 'queue' | 'history';

export default function StaffPrescriptionsPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('queue');
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => { fetchPrescriptions(); }, []);

  const fetchPrescriptions = async () => {
    setLoading(true);
    try {
      const res = await api.get('/prescriptions/branch');
      setPrescriptions(unwrapData(res.data));
    } catch {
      toast.error(t('errors.failedToLoadPrescriptions'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (id: string) => {
    setActionId(id);
    try {
      await api.put(`/prescriptions/${id}/status`, { status: 'APPROVED' });
      toast.success(t('success.prescriptionVerified'));
      setPrescriptions(prev => prev.map(p => p.id === id ? { ...p, status: 'APPROVED' } : p));
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (id: string) => {
    if (!rejectReason.trim()) { toast.error(t('form.provideRejectionReason')); return; }
    setActionId(id);
    try {
      await api.put(`/prescriptions/${id}/status`, { status: 'REJECTED', rejectionReason: rejectReason });
      toast.success(t('success.prescriptionRejected'));
      setPrescriptions(prev =>
        prev.map(p => p.id === id ? { ...p, status: 'REJECTED', rejectionReason: rejectReason } : p)
      );
      setRejectingId(null);
      setRejectReason('');
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionId(null);
    }
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

  const queue    = prescriptions.filter(p => p.status === 'PENDING');
  const history  = prescriptions.filter(p => p.status !== 'PENDING');
  const displayed = tab === 'queue' ? queue : history;

  return (
    <div className="max-w-6xl mx-auto space-y-5 p-4 lg:p-6">

      {/* ── Hero ── */}
      <div
        className="rounded-tile px-8 py-10 border border-rule bg-wash"
      >
        <h1 className="text-3xl font-extrabold text-ink">{t('prescriptions.prescriptionsTitle')}</h1>
        <p className="mt-1 font-semibold text-action">
          {t('prescriptions.prescriptionsSubtitle')}
        </p>
        <button
          onClick={() => setTab('history')}
          className="inline-flex items-center gap-2 mt-5 text-white text-sm font-semibold transition-opacity hover:opacity-90"
          style={{
            height: 44,
            paddingLeft: 20,
            paddingRight: 20,
            borderRadius: 10,
            background: 'var(--color-action)',
          }}
        >
          <ClipboardDocumentListIcon className="w-4 h-4" />
          {t('staffPages.patientAgenda')}
        </button>
      </div>

      {/* ── 3 Stat Cards ── */}
      <div className="grid grid-cols-3 gap-4">
        {/* Pending Review */}
        <div className="bg-tile rounded-tile border border-rule shadow-sm p-6 flex flex-col items-center text-center">
          <div className="w-10 h-10 rounded-control flex items-center justify-center bg-wash mb-3">
            <ClipboardDocumentListIcon className="w-5 h-5 text-action" />
          </div>
          <p className="text-4xl font-bold text-ink">{queue.length}</p>
          <p className="text-muted text-sm mt-2">{t('prescriptions.pendingReview')}</p>
        </div>

        {/* Verified */}
        <div className="bg-tile rounded-tile border border-rule shadow-sm p-6 flex flex-col items-center text-center">
          <div className="w-10 h-10 rounded-control flex items-center justify-center bg-wash mb-3">
            <CheckCircleSolid className="w-5 h-5 text-action" />
          </div>
          <p className="text-4xl font-bold text-ink">
            {prescriptions.filter(p => p.status === 'APPROVED').length}
          </p>
          <p className="text-muted text-sm mt-2">{t('prescriptions.verified')}</p>
        </div>

        {/* Rejected */}
        <div className="bg-tile rounded-tile border border-rule shadow-sm p-6 flex flex-col items-center text-center">
          <div className="w-10 h-10 rounded-control flex items-center justify-center bg-accent-wash mb-3">
            <XCircleIcon className="w-5 h-5 text-accent" />
          </div>
          <p className="text-4xl font-bold text-ink">
            {prescriptions.filter(p => p.status === 'REJECTED').length}
          </p>
          <p className="text-muted text-sm mt-2">{t('prescriptions.rejected')}</p>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="flex bg-canvas rounded-control p-1 w-fit">
        {([
          { key: 'queue',   label: `${t('prescriptions.pendingQueue')} (${queue.length})` },
          { key: 'history', label: `${t('prescriptions.history')} (${history.length})` },
        ] as { key: Tab; label: string }[]).map(tabItem => (
          <button
            key={tabItem.key}
            onClick={() => setTab(tabItem.key)}
            className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
              tab === tabItem.key ? 'bg-tile text-ink shadow-sm' : 'text-muted hover:text-ink'
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {/* ── List / Empty state ── */}
      {loading ? (
        <div className="flex justify-center py-16"><LoadingSpinner /></div>
      ) : displayed.length === 0 ? (
        <div className="bg-tile rounded-tile p-16 text-center border border-rule">
          <ClockIcon className="w-12 h-12 text-muted/60 mx-auto mb-4" />
          <p className="text-muted font-medium">
            {tab === 'queue' ? t('prescriptions.noPendingReview') : t('prescriptions.noHistory')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {displayed.map(p => (
            <div key={p.id} className="bg-tile rounded-tile border border-rule p-5">
              <div className="flex items-start justify-between gap-4 flex-wrap">

                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-3 flex-wrap">
                    <p className="font-semibold text-ink text-sm">
                      {p.patient
                        ? `${p.patient.firstName} ${p.patient.lastName}`
                        : `Prescription #${p.id.slice(0, 8)}`}
                    </p>
                    <StatusBadge status={p.status} />
                  </div>

                  <div className="flex flex-wrap gap-4 text-xs text-muted">
                    <span>{t('prescriptions.submitted')} {formatDate(p.createdAt)}</span>
                    {p.reviewedAt && <span>{t('prescriptions.reviewed')} {formatDate(p.reviewedAt)}</span>}
                    {p.fileName  && <span>{t('prescriptions.file')} {p.fileName}</span>}
                  </div>

                  {p.extractedMedications && Array.isArray(p.extractedMedications) && p.extractedMedications.length > 0 && (
                    <div className="mt-2">
                      <p className="text-xs font-semibold text-muted mb-1">{t('prescriptions.extractedMedications')}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {p.extractedMedications.map((m: any, i: number) => (
                          <span key={i} className="px-2 py-0.5 bg-wash text-action text-xs rounded-full">
                            {m.medicationName}{m.dosage ? ` — ${m.dosage}` : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {p.status === 'REJECTED' && p.rejectionReason && (
                    <p className="text-xs text-accent mt-1">{t('prescriptions.reason')} {p.rejectionReason}</p>
                  )}

                  {p.fileUrl && (
                    <a href={p.fileUrl} target="_blank" rel="noopener noreferrer"
                      className="inline-flex text-xs font-medium underline mt-1 text-action">
                      {t('prescriptions.viewFile')}
                    </a>
                  )}
                </div>

                {tab === 'queue' && p.status === 'PENDING' && (
                  <div className="flex flex-col gap-2 shrink-0">
                    {rejectingId === p.id ? (
                      <div className="space-y-2 w-64">
                        <textarea
                          rows={2}
                          value={rejectReason}
                          onChange={e => setRejectReason(e.target.value)}
                          placeholder={t('prescriptions.rejectionReasonPlaceholder')}
                          className="w-full px-3 py-2 border border-rule rounded-lg text-xs outline-none focus:border-accent/30 resize-none"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => { setRejectingId(null); setRejectReason(''); }}
                            className="flex-1 py-1.5 text-xs font-medium border border-rule rounded-lg text-muted hover:bg-canvas"
                          >
                            {t('common.cancel')}
                          </button>
                          <PermissionGate permission="REJECT_PRESCRIPTIONS" showLocked lockedMessage="No reject access">
                            <button
                              onClick={() => handleReject(p.id)}
                              disabled={!!actionId}
                              className="flex-1 py-1.5 text-xs font-medium text-white rounded-lg disabled:opacity-50 bg-accent-wash hover:bg-accent-wash"
                            >
                              {actionId === p.id ? t('prescriptions.rejecting') : t('prescriptions.confirmReject')}
                            </button>
                          </PermissionGate>
                        </div>
                      </div>
                    ) : (
                      <>
                        <PermissionGate permission="APPROVE_PRESCRIPTIONS" showLocked lockedMessage="No approve access">
                          <button
                            onClick={() => handleVerify(p.id)}
                            disabled={!!actionId}
                            className="flex items-center gap-2 px-4 py-2 rounded-control text-sm font-medium text-white disabled:opacity-50 bg-action"
                            aria-label={`Verify prescription for ${p.patient ? `${p.patient.firstName} ${p.patient.lastName}` : `#${p.id.slice(0, 8)}`}`}
                          >
                            <CheckCircleIcon className="w-4 h-4" />
                            {actionId === p.id ? t('prescriptions.verifying') : t('staff.verify')}
                          </button>
                        </PermissionGate>
                        <PermissionGate permission="REJECT_PRESCRIPTIONS" showLocked lockedMessage="No reject access">
                          <button
                            onClick={() => { setRejectingId(p.id); setRejectReason(''); }}
                            disabled={!!actionId}
                            className="flex items-center gap-2 px-4 py-2 rounded-control text-sm font-medium text-accent border border-accent/30 hover:bg-accent-wash disabled:opacity-50"
                            aria-label={`Reject prescription for ${p.patient ? `${p.patient.firstName} ${p.patient.lastName}` : `#${p.id.slice(0, 8)}`}`}
                          >
                            <XCircleIcon className="w-4 h-4" />
                            {t('staff.reject')}
                          </button>
                        </PermissionGate>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
