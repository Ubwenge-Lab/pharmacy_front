'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { PlusIcon } from '@heroicons/react/24/outline';
import { getErrorMessage } from '@/lib/errorHandler';
import PageHeader from '@/components/shell/PageHeader';
import { Button, EmptyState, Panel } from '@/components/ui';

type Tab  = 'outgoing' | 'incoming';
type BackendState = 'loading' | 'unavailable' | 'ready';

const STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-accent-wash text-alert',
  APPROVED: 'bg-wash  text-action',
  REJECTED: 'bg-accent-wash  text-alert',
  SHIPPED: 'bg-accent-wash text-alert',
  COMPLETED: 'bg-wash  text-action',
  CANCELLED: 'bg-canvas  text-muted',
};


export default function BranchTransfersPage() {
  const { t } = useTranslation();
  const [backendState, setBackendState] = useState<BackendState>('loading');
  const [tab, setTab]  = useState<Tab>('outgoing');
  const [transfers, setTransfers]  = useState<any[]>([]);
  const [showForm, setShowForm]  = useState(false);
  const [branches, setBranches]  = useState<any[]>([]);
  const [medications, setMedications]  = useState<any[]>([]);
  const [submitting, setSubmitting]  = useState(false);
  const [myBranchId, setMyBranchId]  = useState<string | null>(null);
  const [updatingId, setUpdatingId]  = useState<string | null>(null);


  const [form, setForm] = useState({
  toBranchId: '',
  notes: '',
  items: [{ medicationId: '', quantity: '' }],
  });

  useEffect(() => {
  api.get('/branches/my-branch-details')
  .then(res => setMyBranchId(res.data?.id || null))
  .catch(() => {});
  fetchTransfers();
  }, []);

  const fetchTransfers = async () => {
  setBackendState('loading');
  try {
  const res = await api.get('/stock-transfers/branch');
  setTransfers(Array.isArray(res.data) ? res.data : res.data?.data ?? []);
  setBackendState('ready');
  } catch (err: any) {
  const status = err?.response?.status;
  setBackendState(status === 404 || status === 403 ? 'unavailable' : 'unavailable');
  }
  };

  const fetchFormData = async () => {
  try {
  const [medsRes, branchRes] = await Promise.allSettled([
  api.get('/medications/pharmacy/my-medications'),
  api.get('/branches/pharmacy-branches'),
  ]);
  if (medsRes.status === 'fulfilled')  setMedications(Array.isArray(medsRes.value.data) ? medsRes.value.data : []);
  if (branchRes.status === 'fulfilled') setBranches(branchRes.value.data?.data ?? branchRes.value.data ?? []);
  } catch { /**/ }
  };

  const handleUpdateStatus = async (transferId: string, status: string) => {
  setUpdatingId(transferId);
  try {
  await api.patch(`/stock-transfers/${transferId}/status`, { status });
  toast.success(t('sTpl.transferStatusUpdatedToStatus', { defaultValue: 'Transfer status updated to {{status}}', status }));
  fetchTransfers();
  } catch (error) {
  toast.error(getErrorMessage(error));
  } finally {
  setUpdatingId(null);
  }
  };

  const handleSubmitTransfer = async (e: React.FormEvent) => {
  e.preventDefault();
  setSubmitting(true);
  try {
  await api.post('/stock-transfers', {
  toBranchId: form.toBranchId,
  notes:  form.notes || undefined,
  items:  form.items.map(i => ({ medicationId: i.medicationId, quantity: parseInt(i.quantity) })),
  });
  toast.success(t('success.transferSubmitted'));
  setShowForm(false);
  setForm({ toBranchId: '', notes: '', items: [{ medicationId: '', quantity: '' }] });
  fetchTransfers();
  } catch (err: any) {
  toast.error(err?.response?.data?.message || t('transfers.failedToSubmit'));
  } finally {
  setSubmitting(false);
  }
  };

  const addItem  = () => setForm(f => ({ ...f, items: [...f.items, { medicationId: '', quantity: '' }] }));
  const removeItem = (i: number) => setForm(f => ({ ...f, items: f.items.filter((_, idx) => idx !== i) }));
  const updateItem = (i: number, field: string, value: string) =>
  setForm(f => ({ ...f, items: f.items.map((item, idx) => idx === i ? { ...item, [field]: value } : item) }));

  const outgoing = transfers.filter(t => t.direction === 'outgoing' || t.isOutgoing || (myBranchId && t.fromBranchId === myBranchId));
  const incoming = transfers.filter(t => t.direction === 'incoming' || t.isIncoming || (myBranchId && t.toBranchId === myBranchId));
  const displayed = tab === 'outgoing' ? outgoing : incoming;

  const formatDate = (d: string) =>
  new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

  const inputCls = 'min-h-[44px] w-full rounded-control border border-rule bg-tile px-3 py-2 text-[14px] text-ink outline-none focus:border-action focus:ring-2 focus:ring-action/30 sm:min-h-9';

  return (
  <div className="space-y-3">
  <PageHeader
  eyebrow={t('bPg.branchStock', 'Branch - stock')}
  title={t('transfers.stockTransfers')}
  lede={t('transfers.requestManage')}
  facts={backendState === 'ready' ? [
  { label: t('bPg.total', 'Total'), value: String(transfers.length) },
  { label: t('bPg.pending', 'Pending'), value: String(transfers.filter(x => x.status === 'PENDING').length) },
  { label: t('bPg.inTransit', 'In transit'), value: String(transfers.filter(x => x.status === 'SHIPPED').length) },
  { label: t('bPg.completed', 'Completed'), value: String(transfers.filter(x => x.status === 'COMPLETED').length) },
  ] : undefined}
  actions={
  <Button size="sm" onClick={() => { setShowForm(true); fetchFormData(); }}>
  <PlusIcon className="h-4 w-4" aria-hidden />
  {t('transfers.requestTransfer')}
  </Button>
  }
  />

  {backendState === 'loading' && <div className="flex justify-center py-16"><LoadingSpinner /></div>}

  {backendState === 'unavailable' && (
  <Panel><EmptyState title={t('bPg.transfersAreNotAvailableYet', 'Transfers are not available yet')} description={t('bPg.stockTransfersBetweenBranchesHave', 'Stock transfers between branches have not been enabled for this workspace.')} /></Panel>
  )}

  {backendState === 'ready' && (
  <>
  {/* Tabs */}
  <div className="flex w-fit gap-1.5" role="tablist">
  {(['outgoing', 'incoming'] as Tab[]).map(item => (
  <button key={item} role="tab" aria-selected={tab === item} onClick={() => setTab(item)}
  className={`min-h-8 rounded-full px-3 text-[12px] font-semibold capitalize transition-colors ${
  tab === item ? 'bg-wash text-action' : 'border border-rule bg-tile text-muted hover:text-ink'
  }`}>
  {item} ({item === 'outgoing' ? outgoing.length : incoming.length})
  </button>
  ))}
  </div>

  {/* Request form */}
  {showForm && (
  <form onSubmit={handleSubmitTransfer} className="space-y-3 rounded-tile border border-rule bg-tile p-4">
  <div className="flex justify-between items-center">
  <h3 className="font-semibold text-ink">{t('transfers.newTransferRequest')}</h3>
  <button type="button" onClick={() => setShowForm(false)} className="text-muted hover:text-muted text-sm">{t('bPg.cancel', 'Cancel')}</button>
  </div>
  <div>
  <label htmlFor="tr-dest" className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('bPg.destinationBranch', 'Destination Branch *')}</label>
  {branches.length > 0
  ? <select id="tr-dest" required value={form.toBranchId} onChange={e => setForm(f => ({ ...f, toBranchId: e.target.value }))} className={inputCls}>
  <option value="">{t('bPg.selectBranch', 'Select branch...')}</option>
  {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
  </select>
  : <input id="tr-dest" required value={form.toBranchId} onChange={e => setForm(f => ({ ...f, toBranchId: e.target.value }))} placeholder={t('bPg.branchId', 'Branch ID')} className={inputCls} />
  }
  </div>
  <div>
  <div className="flex justify-between items-center mb-1">
  <label className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('bPg.items', 'Items *')}</label>
  <button type="button" onClick={addItem} className="text-xs text-[var(--color-action)] hover:underline">{t('bPg.addItem', '+ Add Item')}</button>
  </div>
  {form.items.map((item, i) => (
  <div key={i} className="flex gap-2 mb-2">
  {medications.length > 0
  ? <select aria-label={t('sTpl.medicationV', { defaultValue: 'Medication {{v}}', v: i + 1 })} required value={item.medicationId} onChange={e => updateItem(i, 'medicationId', e.target.value)} className={`${inputCls} flex-1`}>
  <option value="">{t('bPg.selectMedication', 'Select medication...')}</option>
  {medications.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
  </select>
  : <input aria-label={t('sTpl.medicationIdV', { defaultValue: 'Medication ID {{v}}', v: i + 1 })} required value={item.medicationId} onChange={e => updateItem(i, 'medicationId', e.target.value)} placeholder={t('bPg.medicationId', 'Medication ID')} className={`${inputCls} flex-1`} />
  }
  <input aria-label={t('sTpl.quantityV', { defaultValue: 'Quantity {{v}}', v: i + 1 })} type="number" required min="1" value={item.quantity} onChange={e => updateItem(i, 'quantity', e.target.value)} placeholder={t('bPg.qty', 'Qty')} className={`${inputCls} w-20`} />
  {form.items.length > 1 && <button type="button" aria-label={t('sTpl.removeItemV', { defaultValue: 'Remove item {{v}}', v: i + 1 })} onClick={() => removeItem(i)} className="min-h-11 min-w-11 text-alert hover:text-alert px-1">✕</button>}
  </div>
  ))}
  </div>
  <div>
  <label htmlFor="tr-notes" className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('bPg.notes', 'Notes')}</label>
  <textarea id="tr-notes" rows={2} value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))} className={`${inputCls} resize-none`} />
  </div>
  <div className="flex gap-3 pt-1">
  <button type="button" onClick={() => setShowForm(false)} className="min-h-10 flex-1 rounded-control border border-rule text-[14px] font-semibold text-muted hover:bg-canvas">{t('bPg.cancel', 'Cancel')}</button>
  <button type="submit" disabled={submitting} className="min-h-10 flex-1 rounded-control bg-action text-[14px] font-semibold text-white hover:bg-action-press disabled:opacity-50">
  {submitting ? t('bPg.submitting', 'Submitting...') : t('bPg.submitRequest', 'Submit Request')}
  </button>
  </div>
  </form>
  )}

  {/* List */}
  <div>
  {displayed.length === 0 ? (
  <div className="bg-tile rounded-tile border border-rule py-20 text-center">
  <div className="flex justify-center mb-4 opacity-20">
  <svg width="48" height="48" viewBox="0 0 48 48" fill="none"><path d="M8 24 L38 24 M28 14 L38 24 L28 34" stroke="var(--color-action-press)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><path d="M40 24 L10 24 M20 14 L10 24 L20 34" stroke="var(--color-action-press)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" transform="translate(0, 4)"/></svg>
  </div>
  <p className="font-semibold text-muted mb-1">{t('bPg.noTransfersFound', 'No transfers found')}</p>
  <p className="text-sm text-muted">{t('bPg.useTheButtonAboveTo', 'Use the button above to request stock from another branch.')}</p>
  </div>
  ) : (
  <div className="space-y-3">
  {displayed.map(item => (
  <div key={item.id} className="bg-tile rounded-tile border border-rule p-5">
  <div className="flex items-start justify-between gap-4 flex-wrap">
  <div className="flex-1 space-y-1.5">
  <div className="flex items-center gap-3 flex-wrap">
  <p className="text-[14px] font-semibold text-ink">
  {tab === 'outgoing'
  ? `To: ${item.toBranch?.name ?? item.toBranchId}`
  : t('sTpl.fromV', { defaultValue: 'From: {{v}}', v: item.fromBranch?.name ?? item.fromBranchId })}
  </p>
  <span className={`px-2 py-0.5 rounded-full text-[12px] font-semibold ${STATUS_STYLES[item.status] ?? 'bg-canvas text-muted'}`}>
  {item.status}
  </span>
  </div>
  <p className="text-[12px] text-muted">{t('bPg.requestedFormatdate', { defaultValue: 'Requested: {{formatDate}}', formatDate: formatDate(item.createdAt) })}</p>
  {item.notes && <p className="text-xs text-muted italic">{item.notes}</p>}
  {item.items?.length > 0 && (
  <div className="flex flex-wrap gap-1.5 mt-1">
  {item.items.map((med: any, i: number) => (
  <span key={i} className="rounded-full bg-wash px-2 py-0.5 text-[12px] text-action">
  {med.medication?.name ?? med.medicationId} x{med.quantity}
  </span>
  ))}
  </div>
  )}
  </div>

  {/* Actions */}
  <div className="flex flex-col sm:flex-row gap-2 shrink-0 self-center">
  {/* If current branch is B (toBranchId, receiver of the request, sender of the stock) */}
  {item.toBranchId === myBranchId && item.status === 'PENDING' && (
  <>
  <button
  type="button"
  onClick={() => handleUpdateStatus(item.id, 'APPROVED')}
  disabled={updatingId === item.id}
  className="min-h-8 px-3 bg-action hover:bg-action-press text-white text-[12px] font-semibold rounded-control disabled:opacity-50 transition"
  >
  {t('bPg.approve', 'Approve')}
  </button>
  <button
  type="button"
  onClick={() => handleUpdateStatus(item.id, 'REJECTED')}
  disabled={updatingId === item.id}
  className="min-h-8 px-3 bg-accent hover:bg-alert text-white text-[12px] font-semibold rounded-control disabled:opacity-50 transition"
  >
  {t('bPg.reject', 'Reject')}
  </button>
  </>
  )}

  {/* If current branch is A (fromBranchId — the SENDER) and status is APPROVED: ship it */}
  {item.fromBranchId === myBranchId && item.status === 'APPROVED' && (
  <button
  type="button"
  onClick={() => handleUpdateStatus(item.id, 'SHIPPED')}
  disabled={updatingId === item.id}
  className="min-h-8 px-3 bg-accent hover:bg-alert text-white text-[12px] font-semibold rounded-control disabled:opacity-50 transition"
  >
  {t('bPg.shipTransfer', 'Ship Transfer')}
  </button>
  )}

  {/* If current branch is B (toBranchId — the RECEIVER) and status is SHIPPED: receive it */}
  {item.toBranchId === myBranchId && item.status === 'SHIPPED' && (
  <button
  type="button"
  onClick={() => handleUpdateStatus(item.id, 'COMPLETED')}
  disabled={updatingId === item.id}
  className="min-h-8 px-3 bg-action hover:bg-action-press text-white text-[12px] font-semibold rounded-control disabled:opacity-50 transition"
  >
  {t('bPg.completeReceive', 'Complete / Receive')}
  </button>
  )}

  {/* If current branch is A (fromBranchId — the SENDER) and status is PENDING: cancel it */}
  {item.fromBranchId === myBranchId && item.status === 'PENDING' && (
  <button
  type="button"
  onClick={() => handleUpdateStatus(item.id, 'CANCELLED')}
  disabled={updatingId === item.id}
  className="min-h-8 px-3 border border-accent/30 text-alert hover:bg-accent-wash text-[12px] font-semibold rounded-control disabled:opacity-50 transition"
  >
  {t('bPg.cancelRequest', 'Cancel Request')}
  </button>
  )}
  </div>
  </div>
  </div>
  ))}
  </div>
  )}
  </div>
  </>
  )}
  </div>
  );
}
