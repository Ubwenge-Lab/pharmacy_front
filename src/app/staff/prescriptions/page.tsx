// src/app/staff/prescriptions/page.tsx

'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeftIcon, ArrowPathIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { countLabel } from '@/lib/paging';
import LoadMore from '@/components/shared/LoadMore';
import { usePagedList } from '@/hooks/usePagedList';
import { getErrorMessage } from '@/lib/errorHandler';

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
  PENDING: 'bg-accent-wash text-accent',
  APPROVED: 'bg-wash text-action',
  REJECTED: 'bg-canvas text-muted',
};

const human = (value?: string) => (value ?? '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
const ref = (rx: { id: string }) => `#RX-${rx.id.slice(-4).toUpperCase()}`;

const ageOf = (iso?: string) => {
  if (!iso) return '—';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return mins < 60 ? `${mins}m` : mins < 2880 ? `${Math.round(mins / 60)}h` : `${Math.round(mins / 1440)}d`;
};

function PrescriptionsInner() {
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
    if (!selectedId && visible.length > 0) select(visible[0].id);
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
      toast.success('Verified for dispense');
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
        <p className="text-[13px] font-semibold text-ink">Prescriptions did not load.</p>
        <p className="mt-1 text-[11.5px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[11.5px] font-semibold text-action">
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-[calc(100vh-104px)] min-h-[600px] flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-display text-[24px] tracking-[-0.02em] text-ink">Prescriptions</h1>
          <span className="text-[11px] text-muted">
            {countLabel(prescriptions.filter((rx) => rx.status === 'PENDING').length, hasMore)} pending · {hasMore ? total : prescriptions.length} on file
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search patient or file…"
              className="w-[210px] rounded-control border border-rule bg-tile py-1.5 pl-8 pr-2 text-[11.5px] text-ink placeholder:text-muted/70"
            />
          </label>
          <div className="flex overflow-hidden rounded-control border border-rule">
            {(['open', 'all'] as const).map((value) => (
              <button
                key={value}
                onClick={() => setTab(value)}
                className={`px-2.5 py-1.5 text-[11px] ${tab === value ? 'bg-wash font-semibold text-action' : 'text-muted'}`}
              >
                {value === 'open' ? 'Pending' : 'All'}
              </button>
            ))}
          </div>
          <button onClick={refetch} aria-label="Refresh" className="rounded-control border border-rule p-1.5 text-muted">
            <ArrowPathIcon className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
          </button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[268px_minmax(0,1fr)_248px]">
        <section className={`flex min-h-0 flex-col overflow-hidden rounded-tile border border-rule bg-tile ${selected ? 'hidden lg:flex' : ''}`}>
          <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Queue</span>
            <span className="text-[10px] tabular-nums text-muted">{visible.length}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {!loading && visible.length === 0 && (
              <p className="px-3 py-6 text-[11.5px] leading-relaxed text-muted">
                No prescriptions on this branch{tab === 'open' ? ' are pending' : ''}.
              </p>
            )}
            {visible.map((rx) => {
              const active = rx.id === selectedId;
              return (
                <button
                  key={rx.id}
                  onClick={() => select(rx.id)}
                  className={`relative flex w-full flex-col gap-0.5 border-b border-rule py-2.5 pl-3 pr-3 text-left ${
                    active ? 'bg-wash' : 'hover:bg-canvas'
                  }`}
                >
                  {active && <span className="absolute inset-y-0 left-0 w-[2px] bg-action" aria-hidden />}
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="font-display text-[11.5px] text-ink">{ref(rx)}</span>
                    <span className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${TONE[rx.status] ?? 'bg-canvas text-muted'}`}>
                      {human(rx.status)}
                    </span>
                  </span>
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-[11px] text-ink">
                      {[rx.patient?.firstName, rx.patient?.lastName].filter(Boolean).join(' ') || 'Patient not attached'}
                    </span>
                    <span className="shrink-0 text-[9.5px] tabular-nums text-muted">{ageOf(rx.createdAt)}</span>
                  </span>
                  <span className="truncate text-[10px] text-muted">{rx.fileName ?? 'No file attached'}</span>
                </button>
              );
            })}
            {hasMore && <LoadMore onClick={loadMore} loading={loadingMore} failed={loadMoreFailed} />}
          </div>
        </section>

        <section className={`min-h-0 overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:block'}`}>
          {!selected ? (
            <div className="p-8 text-center">
              <p className="text-[13px] font-semibold text-ink">Pick a prescription.</p>
              <p className="mx-auto mt-1 max-w-[40ch] text-[11.5px] leading-relaxed text-muted">The scan and its transcription open here.</p>
            </div>
          ) : (
            <div className="flex min-h-full flex-col">
              <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-4">
                <div className="min-w-0">
                  <button
                    onClick={() => router.replace('/staff/prescriptions', { scroll: false })}
                    className="mb-1 flex items-center gap-1 text-[10.5px] text-muted lg:hidden"
                  >
                    <ArrowLeftIcon className="h-3 w-3" aria-hidden /> Back to queue
                  </button>
                  <p className="font-display text-[26px] leading-none tracking-[-0.02em] text-ink">{ref(selected)}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    {human(selected.status)} · uploaded {ageOf(selected.createdAt)} ago
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONE[selected.status] ?? 'bg-canvas text-muted'}`}>
                  {human(selected.status)}
                </span>
              </div>

              <div className="mx-5 mb-3 grid grid-cols-1 gap-4 rounded-control border border-rule bg-canvas/40 px-4 py-3 sm:grid-cols-2">
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Patient</p>
                  <p className="mt-1 text-[12px] font-semibold text-ink">
                    {[selected.patient?.firstName, selected.patient?.lastName].filter(Boolean).join(' ') || 'Not attached'}
                  </p>
                  <p className="text-[11px] text-muted">{selected.patient?.mrn ?? selected.patient?.phone ?? 'No identifier'}</p>
                </div>
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Prescriber</p>
                  <p className="mt-1 text-[12px] font-semibold text-ink">
                    {[selected.doctor?.firstName, selected.doctor?.lastName].filter(Boolean).join(' ') || 'Not recorded'}
                  </p>
                  <p className="text-[11px] text-muted">{selected.diagnosis ?? 'No diagnosis recorded'}</p>
                </div>
              </div>

              <div className="mx-5 mb-3 flex-1 overflow-hidden rounded-control border border-rule">
                <div className="flex items-center justify-between border-b border-rule bg-canvas/50 px-3 py-1.5">
                  <span className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Scan</span>
                  {selected.fileUrl && (
                    <a href={selected.fileUrl} target="_blank" rel="noreferrer" className="text-[10.5px] font-semibold text-action underline">
                      Open in new tab
                    </a>
                  )}
                </div>
                {selected.fileUrl && !scanFailed ? (
                  isPdf ? (
                    <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
                      <span className="grid h-10 w-10 place-items-center rounded-control border border-rule text-[10px] font-semibold text-muted">
                        PDF
                      </span>
                      <p className="text-[12px] font-semibold text-ink">{selected.fileName ?? 'Prescription scan'}</p>
                      <p className="max-w-[42ch] text-[11px] leading-relaxed text-muted">
                        PDFs are opened in a new tab: an embedded frame cannot tell you when the file is missing, and a
                        grey box is worse than a link.
                      </p>
                      <a
                        href={selected.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 rounded-control border border-rule px-3 py-1.5 text-[11px] font-semibold text-action"
                      >
                        Open scan
                      </a>
                    </div>
                  ) : (
                    <img
                      src={selected.fileUrl}
                      alt="Prescription scan"
                      onError={() => setScanFailed(true)}
                      className="max-h-[360px] w-full bg-canvas object-contain"
                    />
                  )
                ) : selected.fileUrl && scanFailed ? (
                  <div className="px-3 py-8 text-center">
                    <p className="text-[12px] font-semibold text-ink">The scan could not be loaded.</p>
                    <p className="mx-auto mt-1 max-w-[40ch] text-[11px] leading-relaxed text-muted">
                      The file link does not resolve. Ask the patient or the prescriber to re-upload rather than dispensing
                      from a document you cannot read.
                    </p>
                    <a
                      href={selected.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-block text-[11px] font-semibold text-action underline"
                    >
                      Try opening the file
                    </a>
                  </div>
                ) : (
                  <p className="px-3 py-8 text-center text-[11.5px] text-muted">No scan is attached to this prescription.</p>
                )}
              </div>

              {selected.notes && (
                <div className="mx-5 mb-4 rounded-control border border-rule bg-accent-wash/40 px-3 py-2">
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-accent">Note</p>
                  <p className="mt-0.5 text-[11.5px] text-ink">{selected.notes}</p>
                </div>
              )}
            </div>
          )}
        </section>

        <aside className={`flex min-h-0 flex-col overflow-y-auto rounded-tile border border-rule bg-tile ${selected ? '' : 'hidden lg:flex'}`}>
          <div className="border-b border-rule px-3 py-2">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Inspector</span>
          </div>
          {selected ? (
            <div className="flex min-h-full flex-col gap-3 p-3">
              <div>
                <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">Status</p>
                <p className="mt-1">
                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONE[selected.status] ?? 'bg-canvas text-muted'}`}>
                    {human(selected.status)}
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                <Field label="File" value={selected.fileName ?? '—'} />
                <Field label="Type" value={selected.fileType ?? '—'} />
                <Field label="Uploaded" value={selected.createdAt ? new Date(selected.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '—'} />
                <Field label="Age" value={ageOf(selected.createdAt)} />
              </div>

              <div className="mt-auto flex flex-col gap-2 border-t border-rule pt-3">
                <button
                  onClick={verify}
                  disabled={!canVerify || busy}
                  className="rounded-control bg-action px-3 py-1.5 text-[11.5px] font-semibold text-white disabled:opacity-40"
                >
                  {busy ? 'Verifying…' : canVerify ? 'Verify & dispense' : 'Not approved yet'}
                </button>
                <p className="text-[9.5px] leading-snug text-muted">
                  Only an APPROVED prescription can be verified. Approval happens on the prescriber side.
                </p>
              </div>
            </div>
          ) : (
            <p className="p-3 text-[11.5px] text-muted">Select a prescription to inspect it.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function PrescriptionsPage() {
  return (
    <Suspense fallback={<div className="h-[70vh] animate-pulse rounded-tile bg-canvas" />}>
      <PrescriptionsInner />
    </Suspense>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[8.5px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[11.5px] font-semibold text-ink">{value}</p>
    </div>
  );
}
