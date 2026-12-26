'use client';

/**
 * /branch/prescriptions — Pharmacist Review & Transcription Queue (Uganda)
 * Lists prescriptions uploaded at this branch (walk-in + patient uploads),
 * lets the pharmacist review/correct the AI extraction, then confirms:
 *  - "Confirm only" — marks APPROVED (available for the POS cart / patient)
 *  - "Confirm + Order" — creates a structured order on behalf of the patient
 */

import PageHeader from '@/components/shell/PageHeader';
import { useEffect, useState } from 'react';
import { usePagedList } from '@/hooks/usePagedList';
import LoadMore from '@/components/shared/LoadMore';
import Link from 'next/link';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { statusLabel } from '@/lib/statusLabels';
import { getErrorMessage } from '@/lib/errorHandler';
import { Button, EmptyState, SkeletonRows } from '@/components/ui';
import {
  ClipboardDocumentCheckIcon,
  MagnifyingGlassIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowPathIcon,
  DocumentTextIcon,
  PlusIcon,
  TrashIcon,
} from '@heroicons/react/24/outline';

/** Branch name and linked-scan chips; each renders only when the server sent it. */
function RequestMeta({ item }: { item: { branch?: { name?: string } | null; scans?: { createdAt: string }[] | null } }) {
  const { t } = useTranslation();
  const branchName = item.branch?.name?.trim();
  const scanCount = Array.isArray(item.scans) ? item.scans.length : 0;
  if (!branchName && scanCount === 0) return null;
  return (
    <>
      {branchName && (
        <span data-testid="rx-branch" className="px-2.5 py-1 rounded-full text-xs font-medium bg-canvas text-ink border border-rule">
          {branchName}
        </span>
      )}
      {scanCount > 0 && (
        <span data-testid="rx-scan" className="px-2.5 py-1 rounded-full text-xs font-medium bg-wash text-action">
          {scanCount > 1 ? t('sTpl.scansAttachedScancount', { defaultValue: 'Scans attached ({{scanCount}})', scanCount }) : t('bPg.scanAttached', 'Scan attached')}
        </span>
      )}
    </>
  );
}

// ─── Types ──────────────────────────────────────────────────────────────────

interface QueueItem {
  id: string;
  status: string;
  aiProcessingStatus?: string | null;
  rejectionReason?: string | null;
  reviewedAt?: string | null;
  aiProcessingError?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  fileUrl?: string | null;
  notes?: string | null;
  createdAt: string;
  /** from GET /prescriptions/branch: absent on older back-ends, null when the Rx has no branch */
  branch?: { id: string; name: string } | null;
  /** live scans linked to the prescription, newest first */
  scans?: { id: string; createdAt: string }[] | null;
  patient: { id: string; firstName: string; lastName: string; phone: string };
  prescriptionMedications: {
  id: string;
  medicationName: string;
  dosage?: string | null;
  frequency?: string | null;
  duration?: string | null;
  quantity: number;
  matchedMedication?: {
  id: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string | null;
  } | null;
  }[];
}

interface EditableItem {
  medicationId?: string;
  name: string;
  dosage?: string;
  frequency?: string;
  duration?: string;
  quantity: number;
}

const STATUS_COLORS: Record<string, string> = {
  PENDING: 'bg-accent-wash text-alert',
  APPROVED: 'bg-wash text-action',
  REJECTED: 'bg-accent-wash text-alert',
  DISPENSED: 'bg-wash text-action',
};

const AI_COLORS: Record<string, string> = {
  PENDING: 'bg-canvas text-muted',
  PROCESSING: 'bg-wash text-action',
  COMPLETED: 'bg-wash text-action',
  FAILED: 'bg-accent-wash text-alert',
};

// ─── Component ───────────────────────────────────────────────────────────────

const REASON_MAX = 500;

export default function PrescriptionQueuePage() {
  const { t } = useTranslation();
  const [rejectStep, setRejectStep] = useState<'closed' | 'reason' | 'confirm'>('closed');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<QueueItem | null>(null);
  const [editable, setEditable] = useState<EditableItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);

  // newest 200 per page; "Load more" follows X-Next-Cursor. X-Total-Count respects the status filter.
  const {
    items, total, hasMore, loading, error: listError, loadingMore, loadMoreFailed, loadMore, refetch: load,
  } = usePagedList<QueueItem>('/prescriptions/branch', { params: statusFilter ? { status: statusFilter } : {} });
  useEffect(() => { if (listError) toast.error(listError); }, [listError]);

  const openDetail = (item: QueueItem) => {
  setSelected(item);
  setRejectStep('closed');
  setReason('');
  setReasonError('');
  setRejectError('');
  // Pre-fill from AI extraction (or matched meds), falling back to manual entry
  setEditable(
  item.prescriptionMedications.length > 0
  ? item.prescriptionMedications.map((m) => ({
  medicationId: m.matchedMedication?.id,
  name: m.matchedMedication?.name ?? m.medicationName,
  dosage: m.dosage ?? '',
  frequency: m.frequency ?? '',
  duration: m.duration ?? '',
  quantity: m.quantity || 1,
  }))
  : [],
  );
  };

  const updateEditable = (idx: number, patch: Partial<EditableItem>) => {
  setEditable((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const addRow = () =>
  setEditable((prev) => [...prev, { name: '', quantity: 1 }]);

  const removeRow = (idx: number) =>
  setEditable((prev) => prev.filter((_, i) => i !== idx));

  const confirm = async (createOrder: boolean) => {
  if (!selected) return;
  if (editable.length === 0) { toast.error(t('bPg.addAtLeastOneMedication', 'Add at least one medication')); return; }
  if (editable.some((it) => !it.name.trim())) { toast.error(t('bPg.everyLineNeedsAMedication', 'Every line needs a medication name')); return; }

  setSaving(true);
  if (createOrder) setCreatingOrder(true);
  try {
  const res = await api.post(`/prescriptions/${selected.id}/confirm-transcription`, {
  items: editable.map((it) => ({
  medicationId: it.medicationId || undefined,
  name: it.name.trim(),
  dosage: it.dosage || undefined,
  frequency: it.frequency || undefined,
  duration: it.duration || undefined,
  quantity: it.quantity,
  })),
  createOrder,
  type: 'PICKUP',
  paymentMethod: 'CASH',
  });
  toast.success(
  createOrder
  ? t('brC.rxApprovedOrder', { defaultValue: 'Prescription approved - order {{n}} created', n: res.data.order?.orderNumber ?? '' })
  : t('bPg.prescriptionApproved', 'Prescription approved'),
  );
  setSelected(null);
  load();
  } catch (e) {
  toast.error(getErrorMessage(e));
  } finally {
  setSaving(false);
  setCreatingOrder(false);
  }
  };

  const startReject = () => {
  setRejectError('');
  setReasonError('');
  setRejectStep('reason');
  };

  const continueReject = () => {
  if (!reason.trim()) { setReasonError(t('rxReview.reasonRequired')); return; }
  setReasonError('');
  setRejectStep('confirm');
  };

  const submitReject = async () => {
  if (!selected || rejecting) return;
  const trimmed = reason.trim();
  if (!trimmed) { setRejectStep('reason'); setReasonError(t('rxReview.reasonRequired')); return; }
  setRejecting(true);
  setRejectError('');
  try {
  await api.put(`/prescriptions/${selected.id}/status`, {
  status: 'REJECTED',
  rejectionReason: trimmed,
  });
  toast.success(t('rxReview.success'));
  setSelected(null);
  setRejectStep('closed');
  setReason('');
  load();
  } catch (e) {
  if (axios.isAxiosError(e) && e.response?.status === 403) {
  setRejectError(t('rxReview.forbidden'));
  } else if (axios.isAxiosError(e) && !e.response) {
  setRejectError(t('rxReview.network'));
  } else {
  setRejectError(axios.isAxiosError(e) ? (e.response?.data?.message && typeof e.response.data.message === 'string' ? e.response.data.message : t('rxReview.failed')) : t('rxReview.failed'));
  }
  setRejectStep('reason');
  } finally {
  setRejecting(false);
  }
  };

  // ── Detail view ───────────────────────────────────────────────────────────

  if (selected) {
  return (
  <div className="mx-auto max-w-3xl space-y-3">
  <button onClick={() => setSelected(null)} className="-ml-1 flex min-h-11 items-center px-1 text-[14px] font-semibold text-action hover:text-action-press">
  {t('bPg.backToQueue', '← Back to queue')}
  </button>
  <PageHeader eyebrow={t('bPg.branchPrescriptions', 'Branch - prescriptions')} title={t('bPg.reviewPrescription', 'Review prescription')} />

  <div className="bg-tile rounded-tile border border-rule p-4">
  <div className="flex flex-wrap items-center gap-3 text-sm">
  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[selected.status] ?? 'bg-canvas'}`}>
  {selected.status}
  </span>
  {selected.aiProcessingStatus?.trim() && (
  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${AI_COLORS[selected.aiProcessingStatus] ?? 'bg-canvas'}`}>
  {t('bPg.aiAiprocessingstatus', { defaultValue: 'AI: {{aiProcessingStatus}}', aiProcessingStatus: selected.aiProcessingStatus })}
  </span>
  )}
  <RequestMeta item={selected} />
  <span className="text-muted">
  {selected.patient.firstName} {selected.patient.lastName} · {selected.patient.phone}
  </span>
  <span className="text-muted text-xs">
  {new Date(selected.createdAt).toLocaleString()}
  </span>
  </div>
  {selected.aiProcessingError && (
  <p className="text-xs text-alert mt-2">{t('bPg.aiErrorAiprocessingerror', { defaultValue: 'AI error: {{aiProcessingError}}', aiProcessingError: selected.aiProcessingError })}</p>
  )}
  {selected.notes && (
  <p className="text-sm text-muted mt-2 italic">"{selected.notes}"</p>
  )}
  {selected.status === 'REJECTED' && (
  <div className="mt-3 rounded-control border border-rule bg-accent-wash p-3" data-testid="rejection-banner">
  <p className="text-xs font-semibold text-alert">{t('rxReview.rejectedReason')}</p>
  <p className="mt-1 text-sm text-ink">{selected.rejectionReason?.trim() || t('rxReview.noReason')}</p>
  {selected.reviewedAt && (
  <p className="mt-1 text-xs text-muted">{t('rxReview.rejectedOn', { date: new Date(selected.reviewedAt).toLocaleString() })}</p>
  )}
  </div>
  )}
  </div>

  {selected.fileUrl && (
  <div className="bg-tile rounded-tile border border-rule p-4">
  <h2 className="font-semibold text-ink mb-3 flex items-center gap-2">
  <DocumentTextIcon className="w-5 h-5 text-action" /> {t('bPg.originalPrescription', 'Original prescription')}
  </h2>
  {selected.fileType === 'application/pdf' ? (
  <iframe src={selected.fileUrl} title={t('bPg.prescriptionPdf', 'Prescription PDF')} className="w-full h-72 rounded-control border border-rule" />
  ) : (
  <img src={selected.fileUrl} alt={t('bPg.prescription', 'Prescription')} className="w-full max-h-72 object-contain rounded-control border border-rule" />
  )}
  </div>
  )}

  <div className="bg-tile rounded-tile border border-rule p-5">
  <div className="flex items-center justify-between mb-3">
  <h2 className="font-semibold text-ink">
  {t('bPg.medications', 'Medications')} {selected.aiProcessingStatus === 'FAILED' && <span className="text-xs text-alert font-normal">{t('bPg.aiFailedEnterManually', '(AI failed - enter manually)')}</span>}
  </h2>
  <Button variant="secondary" size="sm" onClick={addRow}>
  <PlusIcon className="w-4 h-4" /> {t('bPg.addLine', 'Add line')}
  </Button>
  </div>

  <div className="space-y-3">
  {editable.map((it, idx) => (
  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
  <input
  placeholder={t('bPg.medicationName2', 'Medication name *')}
  value={it.name}
  onChange={(e) => updateEditable(idx, { name: e.target.value })}
  className="col-span-4 px-3 py-2 rounded-control border border-rule bg-canvas text-sm focus:outline-none focus:ring-2 focus:ring-action"
  />
  <input
  placeholder={t('bPg.dosage', 'Dosage')}
  value={it.dosage ?? ''}
  onChange={(e) => updateEditable(idx, { dosage: e.target.value })}
  className="col-span-2 px-3 py-2 rounded-control border border-rule bg-canvas text-sm"
  />
  <input
  placeholder={t('bPg.frequency', 'Frequency')}
  value={it.frequency ?? ''}
  onChange={(e) => updateEditable(idx, { frequency: e.target.value })}
  className="col-span-2 px-3 py-2 rounded-control border border-rule bg-canvas text-sm"
  />
  <input
  placeholder={t('bPg.duration', 'Duration')}
  value={it.duration ?? ''}
  onChange={(e) => updateEditable(idx, { duration: e.target.value })}
  className="col-span-2 px-3 py-2 rounded-control border border-rule bg-canvas text-sm"
  />
  <input
  type="number"
  min={1}
  value={it.quantity}
  onChange={(e) => updateEditable(idx, { quantity: Math.max(1, parseInt(e.target.value) || 1) })}
  className="col-span-1 min-h-11 px-2 py-2 rounded-control border border-rule-strong bg-canvas text-sm text-center focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]"
  />
  <button onClick={() => removeRow(idx)} aria-label={t('bPg.removeLine', 'Remove line')} className="col-span-1 flex min-h-11 items-center justify-center rounded-control text-alert hover:bg-accent-wash">
  <TrashIcon className="w-4 h-4" />
  </button>
  </div>
  ))}
  {editable.length === 0 && (
  <p className="text-sm text-muted text-center py-6">
  {t('bPg.noMedicationsYetAiExtraction', 'No medications yet - AI extraction may still be running, or add them manually.')}
  </p>
  )}
  </div>

  <div className="flex flex-col sm:flex-row gap-3 mt-5">
  <button
  onClick={() => confirm(false)}
  disabled={saving}
  className="ev-fill flex min-h-12 flex-1 items-center justify-center gap-2 rounded-control border border-transparent bg-action py-3 text-sm font-semibold text-white disabled:opacity-50"
  >
  {saving && !creatingOrder ? <ArrowPathIcon className="w-5 h-5 animate-spin" /> : <CheckCircleIcon className="w-5 h-5" />}
  {t('bPg.approveReadyForPosPatient', 'Approve (ready for POS / patient)')}
  </button>
  <button
  onClick={() => confirm(true)}
  disabled={saving}
  className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-control border border-action-press bg-action-press py-3 text-sm font-semibold text-white transition-colors hover:bg-forest disabled:opacity-50"
  >
  {creatingOrder ? <ArrowPathIcon className="w-5 h-5 animate-spin" /> : <PlusIcon className="w-5 h-5" />}
  {t('bPg.approveCreateOrder', 'Approve + Create Order')}
  </button>
  </div>
  </div>

  {selected.status === 'PENDING' && (
  <div className="bg-tile rounded-tile border border-rule p-5">
  {rejectStep === 'closed' && (
  <button
  onClick={startReject}
  disabled={saving}
  className="min-h-11 rounded-control border border-accent px-4 text-sm font-semibold text-alert hover:bg-accent-wash disabled:opacity-50"
  >
  {t('rxReview.reject')}
  </button>
  )}
  {rejectStep === 'reason' && (
  <div className="space-y-2">
  <h2 className="font-semibold text-ink">{t('rxReview.rejectTitle')}</h2>
  <label htmlFor="reject-reason" className="block text-sm font-medium text-ink">{t('rxReview.reasonLabel')} *</label>
  <textarea
  id="reject-reason"
  value={reason}
  maxLength={REASON_MAX}
  rows={3}
  onChange={(e) => { setReason(e.target.value); if (reasonError) setReasonError(''); }}
  placeholder={t('rxReview.reasonPlaceholder')}
  aria-invalid={!!reasonError}
  className="w-full rounded-control border border-rule bg-canvas px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-action"
  />
  <div className="flex justify-between text-xs text-muted">
  <span>{t('rxReview.reasonHint')}</span>
  <span>{reason.length}/{REASON_MAX}</span>
  </div>
  {reasonError && <p role="alert" className="text-xs text-alert">{reasonError}</p>}
  {rejectError && <p role="alert" className="text-sm text-alert">{rejectError}</p>}
  <div className="flex gap-2 pt-1">
  <button onClick={continueReject} className="min-h-11 rounded-control bg-accent px-4 text-sm font-semibold text-white hover:opacity-90">
  {t('rxReview.continue')}
  </button>
  <button onClick={() => { setRejectStep('closed'); setReasonError(''); setRejectError(''); }} className="min-h-11 rounded-control border border-rule px-4 text-sm text-muted hover:text-ink">
  {t('rxReview.cancel')}
  </button>
  </div>
  </div>
  )}
  {rejectStep === 'confirm' && (
  <div className="space-y-2" role="alertdialog" aria-labelledby="reject-confirm-title">
  <h2 id="reject-confirm-title" className="font-semibold text-ink">{t('rxReview.confirmTitle')}</h2>
  <p className="text-sm text-muted">{t('rxReview.confirmBody')}</p>
  <p className="rounded-control bg-canvas p-2 text-sm text-ink">{reason.trim()}</p>
  <div className="flex gap-2 pt-1">
  <button onClick={submitReject} disabled={rejecting} className="min-h-11 rounded-control bg-accent px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50">
  {rejecting ? t('rxReview.rejecting') : t('rxReview.confirmAction')}
  </button>
  <button onClick={() => setRejectStep('reason')} disabled={rejecting} className="min-h-11 rounded-control border border-rule px-4 text-sm text-muted hover:text-ink disabled:opacity-50">
  {t('rxReview.back')}
  </button>
  </div>
  </div>
  )}
  </div>
  )}
  </div>
  );
  }

  // ── Queue list ────────────────────────────────────────────────────────────

  return (
  <div className="mx-auto max-w-5xl space-y-3">
  <PageHeader
  eyebrow={t('bPg.branchPrescriptions', 'Branch - prescriptions')}
  title={t('bPg.prescriptionReviewQueue', 'Prescription review queue')}
  lede={t('bPg.reviewAiExtractedPrescriptionsCorrect', 'Review AI-extracted prescriptions, correct them and confirm for fulfilment.')}
  facts={[
  { label: t('bPg.inThisView', 'In this view'), value: String(hasMore ? total : items.length) },
  { label: t('bPg.filter', 'Filter'), value: statusFilter || t('bPg.all', 'All') },
  ]}
  actions={
  <div className="flex flex-wrap gap-1.5" role="tablist" aria-label={t('bPg.status2', 'Status')}>
  {['', 'PENDING', 'APPROVED', 'REJECTED'].map((s) => (
  <button
  key={s || 'all'}
  role="tab"
  aria-selected={statusFilter === s}
  onClick={() => setStatusFilter(s)}
  className={`min-h-11 rounded-full px-4 text-[14px] font-semibold transition-colors ${statusFilter === s ? 'bg-wash text-action' : 'border border-rule bg-tile text-muted hover:text-ink'}`}
  >
  {s ? statusLabel(t, s) : t('bPg.all', 'All')}
  </button>
  ))}
  </div>
  }
  />

  {loading ? (
  <SkeletonRows rows={5} />
  ) : items.length === 0 ? (
  <div className="rounded-tile border border-rule bg-tile">
  <EmptyState
  icon={<XCircleIcon className="h-5 w-5" />}
  title={t('bPg.noPrescriptionsInTheQueue', 'No prescriptions in the queue.')}
  description={statusFilter ? t('bPg.nothingMatchesThisFilterTry', 'Nothing matches this filter. Try All.') : t('bPg.prescriptionsUploadedByPatientsOr', 'Prescriptions uploaded by patients or at the counter appear here for review.')}
  action={<Link href="/branch/prescription-upload" className="inline-flex min-h-11 items-center rounded-control border border-rule-strong bg-tile px-4 text-[14px] font-semibold text-action hover:border-action hover:bg-wash">{t('bPg.uploadAPrescription', 'Upload a prescription')}</Link>}
  />
  </div>
  ) : (
  <div className="space-y-2">
  {items.map((item) => (
  <button
  key={item.id}
  onClick={() => openDetail(item)}
  className="ev-card ev-card--link min-h-[64px] w-full p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
  >
  <div className="flex flex-wrap items-center gap-3">
  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[item.status] ?? 'bg-canvas'}`}>
  {item.status}
  </span>
  {item.aiProcessingStatus?.trim() && (
  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${AI_COLORS[item.aiProcessingStatus] ?? 'bg-canvas'}`}>
  {t('bPg.aiAiprocessingstatus', { defaultValue: 'AI: {{aiProcessingStatus}}', aiProcessingStatus: item.aiProcessingStatus })}
  </span>
  )}
  <RequestMeta item={item} />
  <span className="text-sm font-medium text-ink">
  {item.patient.firstName} {item.patient.lastName}
  </span>
  <span className="text-xs text-muted">{item.patient.phone}</span>
  <span className="ml-auto text-xs text-muted">
  {new Date(item.createdAt).toLocaleString()}
  </span>
  </div>
  <div className="mt-2 flex items-center gap-2">
  <DocumentTextIcon className="w-4 h-4 text-muted" />
  <span className="text-xs text-muted truncate">{item.fileName}</span>
  {item.status === 'REJECTED' && item.rejectionReason && (
  <span className="text-xs text-alert truncate">{item.rejectionReason}</span>
  )}
  {item.prescriptionMedications.length > 0 && (
  <span className="text-xs text-action ml-auto">
  {t('bPg.lengthMedicationSExtracted', { defaultValue: '{{length}} medication(s) extracted', length: item.prescriptionMedications.length })}
  </span>
  )}
  </div>
  </button>
  ))}
  {hasMore && (
  <LoadMore onClick={loadMore} loading={loadingMore} failed={loadMoreFailed} />
  )}
  </div>
  )}
  </div>
  );
}
