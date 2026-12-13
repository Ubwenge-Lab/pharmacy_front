'use client';

/**
 * /branch/prescriptions — Pharmacist Review & Transcription Queue (Uganda)
 * Lists prescriptions uploaded at this branch (walk-in + patient uploads),
 * lets the pharmacist review/correct the AI extraction, then confirms:
 *  - "Confirm only" — marks APPROVED (available for the POS cart / patient)
 *  - "Confirm + Order" — creates a structured order on behalf of the patient
 */

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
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

// ─── Types ──────────────────────────────────────────────────────────────────

interface QueueItem {
  id: string;
  status: string;
  aiProcessingStatus: string;
  aiProcessingError?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  fileUrl?: string | null;
  notes?: string | null;
  createdAt: string;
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
  PENDING: 'bg-accent-wash text-accent',
  APPROVED: 'bg-wash text-action',
  REJECTED: 'bg-accent-wash text-accent',
  DISPENSED: 'bg-wash text-action',
};

const AI_COLORS: Record<string, string> = {
  PENDING: 'bg-canvas text-muted',
  PROCESSING: 'bg-wash text-action',
  COMPLETED: 'bg-wash text-action',
  FAILED: 'bg-accent-wash text-accent',
};

// ─── Component ───────────────────────────────────────────────────────────────

export default function PrescriptionQueuePage() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<QueueItem | null>(null);
  const [editable, setEditable] = useState<EditableItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);

  const load = useCallback(async (status = statusFilter) => {
  setLoading(true);
  try {
  const res = await api.get('/prescriptions/branch', {
  params: status ? { status } : {},
  });
  setItems(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
  } catch (e) {
  toast.error(getErrorMessage(e));
  } finally {
  setLoading(false);
  }
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  const openDetail = (item: QueueItem) => {
  setSelected(item);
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
  if (editable.length === 0) { toast.error('Add at least one medication'); return; }
  if (editable.some((it) => !it.name.trim())) { toast.error('Every line needs a medication name'); return; }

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
  ? `Prescription approved — order ${res.data.order?.orderNumber ?? ''} created`
  : 'Prescription approved',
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

  // ── Detail view ───────────────────────────────────────────────────────────

  if (selected) {
  return (
  <div className="max-w-3xl mx-auto py-6 px-4">
  <button onClick={() => setSelected(null)} className="text-sm text-action mb-4 hover:underline">
  ← Back to queue
  </button>
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-ink mb-4 flex items-center gap-2">
  <ClipboardDocumentCheckIcon className="w-7 h-7 text-action" />
  Review Prescription
  </h1>

  <div className="bg-tile rounded-tile border border-rule p-5 mb-4">
  <div className="flex flex-wrap items-center gap-3 text-sm">
  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[selected.status] ?? 'bg-canvas'}`}>
  {selected.status}
  </span>
  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${AI_COLORS[selected.aiProcessingStatus] ?? 'bg-canvas'}`}>
  AI: {selected.aiProcessingStatus}
  </span>
  <span className="text-muted">
  {selected.patient.firstName} {selected.patient.lastName} · {selected.patient.phone}
  </span>
  <span className="text-muted text-xs">
  {new Date(selected.createdAt).toLocaleString()}
  </span>
  </div>
  {selected.aiProcessingError && (
  <p className="text-xs text-accent mt-2">AI error: {selected.aiProcessingError}</p>
  )}
  {selected.notes && (
  <p className="text-sm text-muted mt-2 italic">"{selected.notes}"</p>
  )}
  </div>

  {selected.fileUrl && (
  <div className="bg-tile rounded-tile border border-rule p-5 mb-4">
  <h2 className="font-semibold text-ink mb-3 flex items-center gap-2">
  <DocumentTextIcon className="w-5 h-5 text-action" /> Original prescription
  </h2>
  {selected.fileType === 'application/pdf' ? (
  <iframe src={selected.fileUrl} title="Prescription PDF" className="w-full h-72 rounded-control border border-rule" />
  ) : (
  <img src={selected.fileUrl} alt="Prescription" className="w-full max-h-72 object-contain rounded-control border border-rule" />
  )}
  </div>
  )}

  <div className="bg-tile rounded-tile border border-rule p-5">
  <div className="flex items-center justify-between mb-3">
  <h2 className="font-semibold text-ink">
  Medications {selected.aiProcessingStatus === 'FAILED' && <span className="text-xs text-accent font-normal">(AI failed — enter manually)</span>}
  </h2>
  <button onClick={addRow} className="text-xs font-medium text-action flex items-center gap-1">
  <PlusIcon className="w-4 h-4" /> Add line
  </button>
  </div>

  <div className="space-y-3">
  {editable.map((it, idx) => (
  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
  <input
  placeholder="Medication name *"
  value={it.name}
  onChange={(e) => updateEditable(idx, { name: e.target.value })}
  className="col-span-4 px-3 py-2 rounded-control border border-rule bg-canvas text-sm focus:outline-none focus:ring-2 focus:ring-action"
  />
  <input
  placeholder="Dosage"
  value={it.dosage ?? ''}
  onChange={(e) => updateEditable(idx, { dosage: e.target.value })}
  className="col-span-2 px-3 py-2 rounded-control border border-rule bg-canvas text-sm"
  />
  <input
  placeholder="Frequency"
  value={it.frequency ?? ''}
  onChange={(e) => updateEditable(idx, { frequency: e.target.value })}
  className="col-span-2 px-3 py-2 rounded-control border border-rule bg-canvas text-sm"
  />
  <input
  placeholder="Duration"
  value={it.duration ?? ''}
  onChange={(e) => updateEditable(idx, { duration: e.target.value })}
  className="col-span-2 px-3 py-2 rounded-control border border-rule bg-canvas text-sm"
  />
  <input
  type="number"
  min={1}
  value={it.quantity}
  onChange={(e) => updateEditable(idx, { quantity: Math.max(1, parseInt(e.target.value) || 1) })}
  className="col-span-1 px-2 py-2 rounded-control border border-rule bg-canvas text-sm text-center"
  />
  <button onClick={() => removeRow(idx)} className="col-span-1 text-accent hover:text-accent p-1">
  <TrashIcon className="w-4 h-4" />
  </button>
  </div>
  ))}
  {editable.length === 0 && (
  <p className="text-sm text-muted text-center py-6">
  No medications yet — AI extraction may still be running, or add them manually.
  </p>
  )}
  </div>

  <div className="flex flex-col sm:flex-row gap-3 mt-5">
  <button
  onClick={() => confirm(false)}
  disabled={saving}
  className="flex-1 py-3 rounded-control bg-action hover:bg-action/90 text-white font-semibold text-sm disabled:opacity-50 flex items-center justify-center gap-2"
  >
  {saving && !creatingOrder ? <ArrowPathIcon className="w-5 h-5 animate-spin" /> : <CheckCircleIcon className="w-5 h-5" />}
  Approve (ready for POS / patient)
  </button>
  <button
  onClick={() => confirm(true)}
  disabled={saving}
  className="flex-1 py-3 rounded-control bg-action-press hover:bg-action-press/90 text-white font-semibold text-sm disabled:opacity-50 flex items-center justify-center gap-2"
  >
  {creatingOrder ? <ArrowPathIcon className="w-5 h-5 animate-spin" /> : <PlusIcon className="w-5 h-5" />}
  Approve + Create Order
  </button>
  </div>
  </div>
  </div>
  );
  }

  // ── Queue list ────────────────────────────────────────────────────────────

  return (
  <div className="max-w-5xl mx-auto py-6 px-4">
  <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
  <div>
  <h1 className="font-display text-[19px] tracking-[-0.01em] text-ink flex items-center gap-2">
  <ClipboardDocumentCheckIcon className="w-7 h-7 text-action" />
  Prescription Review Queue
  </h1>
  <p className="text-sm text-muted mt-1">
  Review AI-extracted prescriptions, correct them, and confirm for fulfillment.
  </p>
  </div>
  <div className="flex gap-2">
  {['', 'PENDING', 'APPROVED'].map((s) => (
  <button
  key={s || 'all'}
  onClick={() => { setStatusFilter(s); load(s); }}
  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${statusFilter === s ? 'bg-action text-white border-action' : 'text-muted border-rule-strong hover:border-action'}`}
  >
  {s || 'All'}
  </button>
  ))}
  </div>
  </div>

  {loading ? (
  <div className="flex justify-center py-16"><LoadingSpinner /></div>
  ) : items.length === 0 ? (
  <div className="text-center text-muted py-16">
  <XCircleIcon className="w-10 h-10 mx-auto mb-3" />
  <p>No prescriptions in the queue.</p>
  <Link href="/branch/prescription-upload" className="text-action text-sm hover:underline inline-block mt-2">
  Upload a prescription →
  </Link>
  </div>
  ) : (
  <div className="space-y-3">
  {items.map((item) => (
  <button
  key={item.id}
  onClick={() => openDetail(item)}
  className="w-full text-left bg-tile rounded-tile border border-rule p-4 hover:border-action hover:shadow-sm transition-all"
  >
  <div className="flex flex-wrap items-center gap-3">
  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[item.status] ?? 'bg-canvas'}`}>
  {item.status}
  </span>
  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${AI_COLORS[item.aiProcessingStatus] ?? 'bg-canvas'}`}>
  AI: {item.aiProcessingStatus}
  </span>
  <span className="text-sm font-medium text-ink">
  {item.patient.firstName} {item.patient.lastName}
  </span>
  <span className="text-xs text-muted">{item.patient.phone}</span>
  <span className="ml-auto text-xs text-muted">
  {new Date(item.createdAt).toLocaleString()}
  </span>
  </div>
  <div className="mt-2 flex items-center gap-2">
  <DocumentTextIcon className="w-4 h-4 text-muted/60" />
  <span className="text-xs text-muted truncate">{item.fileName}</span>
  {item.prescriptionMedications.length > 0 && (
  <span className="text-xs text-action ml-auto">
  {item.prescriptionMedications.length} medication(s) extracted
  </span>
  )}
  </div>
  </button>
  ))}
  </div>
  )}
  </div>
  );
}
