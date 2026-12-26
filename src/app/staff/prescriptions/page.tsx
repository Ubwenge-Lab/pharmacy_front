// src/app/staff/prescriptions/page.tsx

'use client';

import { uiLang } from '@/lib/tr';
import { formatKigaliDate } from '@/lib/time';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeftIcon, ArrowPathIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { countLabel } from '@/lib/paging';
import { Button, Skeleton } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import LoadMore from '@/components/shared/LoadMore';
import { usePagedList } from '@/hooks/usePagedList';
import { getErrorMessage } from '@/lib/errorHandler';
import { statusLabel } from '@/lib/statusLabels';
import { useTranslation } from 'react-i18next';

/**
 * Prescriptions — family C, second screen.
 *
 * Same shape as orders: queue · record · inspector, selection in ?rx=<id>.
 * The record is the scan; the inspector is the decision.
 *
 * The only real action is POST /prescriptions/verify, which dispenses an
 * APPROVED script. There is no approve/reject endpoint, so the screen says that
 * instead of offering buttons that would fail.
 */

interface Prescription {
  id: string;
  status: string;
  fileUrl?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  notes?: string | null;
  diagnosis?: string | null;
  createdAt?: string;
  branchId?: string | null;
  patient?: { firstName?: string; lastName?: string; phone?: string; mrn?: string } | null;
  doctor?: { firstName?: string; lastName?: string } | null;
}

const TONE: Record<string, string> = {
  PENDING: 'bg-accent-wash text-alert',
  APPROVED: 'bg-wash text-action',
  REJECTED: 'bg-canvas text-muted',
};

const ref = (rx: { id: string }) => `#RX-${rx.id.slice(-4).toUpperCase()}`;

const ageOf = (iso?: string) => {
  if (!iso) return '—';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return mins < 60 ? `${mins}m` : mins < 2880 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;
};

function PrescriptionsInner() {
  const { t } = useTranslation();
  const human = (value?: string | null) => statusLabel(t, value);
  const router = useRouter();
  const params = useSearchParams();
  const selectedId = params.get('rx');

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'open' | 'all'>('open');
  const [detail, setDetail] = useState<Prescription | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanFailed, setScanFailed] = useState(false);

  // newest 200 per page; "Load more" follows X-Next-Cursor
  const {
    items: prescriptions, total, hasMore, loading, error, loadingMore, loadMoreFailed, loadMore, refetch,
  } = usePagedList<Prescription>('/prescriptions/branch');

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return prescriptions
      .filter((rx) => (tab === 'open' ? rx.status === 'PENDING' : true))
      .filter((rx) => {
        if (!query) return true;
        const name = [rx.patient?.firstName, rx.patient?.lastName].filter(Boolean).join(' ');
        return [rx.id, name, rx.fileName].filter(Boolean).some((v) => String(v).toLowerCase().includes(query));
      })
      .sort((a, b) => new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime());
  }, [prescriptions, tab, search]);

  const select = useCallback(
    (id: string) => {
      const next = new URLSearchParams(Array.from(params.entries()));
      next.set('rx', id);
      router.replace(`/staff/prescriptions?${next.toString()}`, { scroll: false });
    },
    [params, router],
  );

  useEffect(() => {
    // wide screens open the first record; on a phone the queue stays first (no swap after load)
    if (selectedId || visible.length === 0) return;
    if (typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(min-width: 1024px)').matches) select(visible[0].id);
  }, [selectedId, visible, select]);

  useEffect(() => {
    setScanFailed(false);
    if (!selectedId) {
      setDetail(null);
      return;
    }
    setDetail(prescriptions.find((rx) => rx.id === selectedId) ?? null);
    let alive = true;
    api
      .get<Prescription>(`/prescriptions/${selectedId}`)
      .then((res) => {
        if (alive) setDetail(res.data);
      })
      .catch(() => {
        /* list row stands in if the record call fails */
      });
    return () => {
      alive = false;
    };
  }, [selectedId, prescriptions]);

  const selected = detail ?? prescriptions.find((rx) => rx.id === selectedId) ?? null;

  const verify = async () => {
    if (!selected) return;
    setBusy(true);
    try {
      await api.post('/prescriptions/verify', { id: selected.id });
      toast.success(t('sPos.verifiedForDispense', 'Verified for dispense'));
      refetch();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const canVerify = selected?.status === 'APPROVED';
  const isPdf = (selected?.fileType ?? '').includes('pdf') || (selected?.fileUrl ?? '').toLowerCase().endsWith('.pdf');

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('sPos.prescriptionsDidNotLoad', 'Prescriptions did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <Button variant="secondary" className="mt-3" onClick={refetch}>{t('sPos.tryAgain', 'Try again')}</Button>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-104px)] min-h-[600px] flex-col">
      <div className="pb-3">
        <PageHeader
          eyebrow={t('sPos.staffCounter', 'Staff · counter')}
          title={t('sPos.prescriptions', 'Prescriptions')}
          lede={t('sTpl.countlabelPendingVOnFile', { defaultValue: '{{countLabel}} pending · {{v}} on file', countLabel: countLabel(prescriptions.filter((rx) => rx.status === 'PENDING').length, hasMore), v: hasMore ? total : prescriptions.length })}
          actions={
            <>
              <label className="relative block w-full sm:w-auto">
                <span className="sr-only">{t('sPos.searchPrescriptions', 'Search prescriptions')}</span>
                <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t('sPos.searchPatientOrFile', 'Search patient or file…')}
                  className="min-h-11 w-full rounded-control border border-rule-strong bg-tile py-2 pl-9 pr-3 text-[14px] text-ink placeholder:text-muted focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)] sm:w-[230px]"
                />
              </label>
              <div role="group" aria-label={t('sPos.show', 'Show')} className="flex overflow-hidden rounded-control border border-rule-strong">
                {(['open', 'all'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={tab === value}
                    onClick={() => setTab(value)}
                    className={`min-h-11 min-w-16 px-3 text-[14px] transition-colors duration-150 ${tab === value ? 'bg-wash font-semibold text-action' : 'bg-tile text-muted hover:text-ink'}`}
                  >
                    {value === 'open' ? t('sPos.pending', 'Pending') : t('sPos.all', 'All')}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={refetch}
                aria-label={t('sPos.refresh', 'Refresh')}
                className="inline-flex h-11 w-11 items-center justify-center rounded-control border border-rule-strong bg-tile text-muted transition-colors hover:border-action hover:text-action"
              >
                <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
              </button>
            </>
          }
        />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[268px_minmax(0,1fr)_248px]">
        <section className={`flex min-h-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile ${selected ? 'hidden lg:flex' : ''}`}>
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.queue', 'Queue')}</span>
            <span className="text-[12px] tabular-nums text-muted">{visible.length}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading && prescriptions.length === 0 &&
              [0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex h-[76px] flex-col justify-center gap-2 border-b border-rule px-3">
                  <div className="flex justify-between"><Skeleton className="h-4 w-16" /><Skeleton className="h-4 w-20" /></div>
                  <Skeleton className="h-3 w-3/5" />
                </div>
              ))}
            {!loading && visible.length === 0 && (
              <div className="px-4 py-8 text-center">
                <p className="text-[14px] font-semibold text-ink">
                  {tab === 'open' ? t('sPos.noRxPending', 'No prescriptions are pending on this branch.') : t('sPos.noRxOnBranch', 'No prescriptions on this branch.')}
                </p>
                {tab === 'open' && (
                  <Button variant="secondary" size="sm" className="mt-3" onClick={() => { setSearch(''); setTab('all'); }}>
                    {t('sPos.showAllPrescriptions', 'Show all prescriptions')}
                  </Button>
                )}
              </div>
            )}
            {visible.map((rx) => {
              const active = rx.id === selectedId;
              return (
                <button
                  key={rx.id}
                  onClick={() => select(rx.id)}
                  aria-current={active ? 'true' : undefined}
                  className={`relative flex min-h-[76px] w-full flex-col justify-center gap-0.5 border-b border-rule py-2.5 pl-4 pr-3 text-left transition-colors duration-150 before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:content-[''] ${
                    rx.status === 'PENDING' ? 'before:bg-alert' : 'before:bg-transparent'
                  } ${active ? 'bg-wash' : 'hover:bg-canvas'}`}
                >
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-[14px] text-ink">{ref(rx)}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[12px] font-semibold ${TONE[rx.status] ?? 'bg-canvas text-muted'}`}>
                      {human(rx.status)}
                    </span>
                  </span>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[12px] text-ink">
                      {[rx.patient?.firstName, rx.patient?.lastName].filter(Boolean).join(' ') || t('sPos.patientNotAttached', 'Patient not attached')}
                    </span>
                    <span className="shrink-0 text-[12px] tabular-nums text-muted">{ageOf(rx.createdAt)}</span>
                  </span>
                  <span className="truncate text-[12px] text-muted">{rx.fileName ?? t('sPos.noFileAttached', 'No file attached')}</span>
                </button>
              );
            })}
            {hasMore && <LoadMore onClick={loadMore} loading={loadingMore} failed={loadMoreFailed} />}
          </div>
        </section>

        <section className={`min-h-0 overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:block'}`}>
          {!selected ? (
            <div className="p-8 text-center">
              <p className="text-[14px] font-semibold text-ink">{t('sPos.pickAPrescription', 'Pick a prescription.')}</p>
              <p className="mx-auto mt-1 max-w-[40ch] text-[14px] leading-relaxed text-muted">{t('sPos.theScanAndItsTranscription', 'The scan and its transcription open here.')}</p>
            </div>
          ) : (
            <div className="flex min-h-full flex-col">
              <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-4">
                <div className="min-w-0">
                  <button
                    onClick={() => router.replace('/staff/prescriptions', { scroll: false })}
                    className="mb-1 -ml-2 flex min-h-11 items-center gap-1.5 px-2 text-[14px] font-semibold text-action lg:hidden"
                  >
                    <ArrowLeftIcon className="h-4 w-4" aria-hidden /> {t('sPos.backToQueue', 'Back to queue')}
                  </button>
                  <p className="font-display text-[26px] leading-none tracking-[-0.02em] text-ink">{ref(selected)}</p>
                  <p className="mt-1 text-[12px] text-muted">
                    {t('sPos.humanUploadedAgeofAgo', { defaultValue: '{{human}} · uploaded {{ageOf}} ago', human: human(selected.status), ageOf: ageOf(selected.createdAt) })}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[12px] font-semibold ${TONE[selected.status] ?? 'bg-canvas text-muted'}`}>
                  {human(selected.status)}
                </span>
              </div>

              <div className="mx-5 mb-3 grid grid-cols-1 gap-4 rounded-control border border-rule bg-canvas/40 px-4 py-3 sm:grid-cols-2">
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.patient', 'Patient')}</p>
                  <p className="mt-1 text-[14px] font-semibold text-ink">
                    {[selected.patient?.firstName, selected.patient?.lastName].filter(Boolean).join(' ') || t('sPos.notAttached', 'Not attached')}
                  </p>
                  <p className="text-[12px] text-muted">{selected.patient?.mrn ?? selected.patient?.phone ?? t('sPos.noIdentifier', 'No identifier')}</p>
                </div>
                <div>
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.prescriber', 'Prescriber')}</p>
                  <p className="mt-1 text-[14px] font-semibold text-ink">
                    {[selected.doctor?.firstName, selected.doctor?.lastName].filter(Boolean).join(' ') || t('sPos.notRecorded', 'Not recorded')}
                  </p>
                  <p className="text-[12px] text-muted">{selected.diagnosis ?? t('sPos.noDiagnosisRecorded', 'No diagnosis recorded')}</p>
                </div>
              </div>

              <div className="mx-5 mb-3 flex-1 overflow-hidden rounded-control border border-rule">
                <div className="flex items-center justify-between border-b border-rule bg-canvas/50 px-3 py-1.5">
                  <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.scan', 'Scan')}</span>
                  {selected.fileUrl && (
                    <a href={selected.fileUrl} target="_blank" rel="noreferrer" className="text-[12px] font-semibold text-action underline">
                      {t('sPos.openInNewTab', 'Open in new tab')}
                    </a>
                  )}
                </div>
                {selected.fileUrl && !scanFailed ? (
                  isPdf ? (
                    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                      <span className="grid h-10 w-10 place-items-center rounded-control border border-rule text-[12px] font-semibold text-muted">
                        PDF
                      </span>
                      <p className="text-[14px] font-semibold text-ink">{selected.fileName ?? t('sPos.prescriptionScan', 'Prescription scan')}</p>
                      <p className="max-w-[42ch] text-[12px] leading-relaxed text-muted">
                        {t('sPos.pdfsAreOpenedInA', 'PDFs are opened in a new tab: an embedded frame cannot tell you when the file is missing, and a grey box is worse than a link.')}
                      </p>
                      <a
                        href={selected.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex min-h-11 items-center rounded-control border border-rule-strong px-4 text-[14px] font-semibold text-action hover:border-action hover:bg-wash"
                      >
                        {t('sPos.openScan', 'Open scan')}
                      </a>
                    </div>
                  ) : (
                    <img
                      src={selected.fileUrl}
                      alt={t('sPos.prescriptionScan', 'Prescription scan')}
                      onError={() => setScanFailed(true)}
                      className="max-h-[360px] w-full bg-canvas object-contain"
                    />
                  )
                ) : selected.fileUrl && scanFailed ? (
                  <div className="px-3 py-8 text-center">
                    <p className="text-[14px] font-semibold text-ink">{t('sPos.theScanCouldNotBe', 'The scan could not be loaded.')}</p>
                    <p className="mx-auto mt-1 max-w-[40ch] text-[12px] leading-relaxed text-muted">
                      {t('sPos.theFileLinkDoesNot', 'The file link does not resolve. Ask the patient or the prescriber to re-upload rather than dispensing from a document you cannot read.')}
                    </p>
                    <a
                      href={selected.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-[12px] font-semibold text-action underline"
                    >
                      {t('sPos.tryOpeningTheFile', 'Try opening the file')}
                    </a>
                  </div>
                ) : (
                  <p className="px-3 py-8 text-center text-[14px] text-muted">{t('sPos.noScanIsAttachedTo', 'No scan is attached to this prescription.')}</p>
                )}
              </div>

              {selected.notes && (
                <div className="mx-5 mb-4 rounded-control border border-rule bg-accent-wash/40 px-3 py-2">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-alert">{t('sPos.note', 'Note')}</p>
                  <p className="mt-0.5 text-[14px] text-ink">{selected.notes}</p>
                </div>
              )}
            </div>
          )}
        </section>

        <aside className={`flex min-h-0 flex-col overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:flex'}`}>
          <div className="border-b border-rule px-3 py-2">
            <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.inspector', 'Inspector')}</span>
          </div>
          {selected ? (
            <div className="flex min-h-full flex-col gap-3 p-3">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('sPos.status', 'Status')}</p>
                <p className="mt-1">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[12px] font-semibold ${TONE[selected.status] ?? 'bg-canvas text-muted'}`}>
                    {human(selected.status)}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                <Field label={t('sPos.file', 'File')} value={selected.fileName ?? '—'} />
                <Field label={t('sPos.type', 'Type')} value={selected.fileType ?? '—'} />
                <Field label={t('sPos.uploaded', 'Uploaded')} value={selected.createdAt ? formatKigaliDate(selected.createdAt, uiLang(), { year: false }) : '—'} />
                <Field label={t('sPos.age', 'Age')} value={ageOf(selected.createdAt)} />
              </div>

              <div className="mt-auto flex flex-col gap-2 border-t border-rule pt-3">
                <Button variant={canVerify ? 'primary' : 'secondary'} loading={busy} disabled={!canVerify || busy} onClick={verify}>
                  {busy ? t('sMore.verifying', 'Verifying…') : canVerify ? t('sPos.verifyDispense', 'Verify & dispense') : t('sPos.notApprovedYet', 'Not approved yet')}
                </Button>
                <p className="text-[12px] leading-snug text-muted">
                  {t('sPos.onlyAnApprovedPrescriptionCan', 'Only an APPROVED prescription can be verified. Approval happens on the prescriber side.')}
                </p>
              </div>
            </div>
          ) : (
            <p className="p-3 text-[14px] text-muted">{t('sPos.selectAPrescriptionToInspect', 'Select a prescription to inspect it.')}</p>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function PrescriptionsPage() {
  return (
    <Suspense fallback={<div className="ev-skel h-[70vh] rounded-tile" aria-hidden />}>
      <PrescriptionsInner />
    </Suspense>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">{value}</p>
    </div>
  );
}
