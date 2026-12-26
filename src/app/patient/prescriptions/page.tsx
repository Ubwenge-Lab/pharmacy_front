'use client';

import { formatKigaliDate } from '@/lib/time';
import { uiLang } from '@/lib/tr';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { PageHeading } from '@/components/patient/PatientShell';
import { Button, EmptyState, Panel, Skeleton, Tag, type TagTone } from '@/components/ui';
import { DocumentTextIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import {
  buildOrderPayload,
  cannotOrderReason,
  fetchPrescriptionRequests,
  isDoctorRx,
  lineState,
  orderErrorKey,
  orderTarget,
  type LineState,
  type PrescriptionRequest,
} from '@/lib/prescriptionRequests';

const fmtDate = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : formatKigaliDate(d, uiLang());
};

const LINE: Record<LineState, { key: string; def: string; tone: TagTone }> = {
  ready: { key: 'lineReady', def: 'Ready to order', tone: 'positive' },
  hospital: { key: 'lineHospital', def: 'Collect at the hospital', tone: 'neutral' },
  sent: { key: 'lineSent', def: 'Sent to pharmacy', tone: 'neutral' },
  fulfilled: { key: 'lineFulfilled', def: 'Fulfilled', tone: 'neutral' },
  unavailable: { key: 'lineUnavailable', def: 'Not available now', tone: 'alert' },
};

const STATUS_DEF: Record<string, string> = { PENDING: 'Waiting for the pharmacist', APPROVED: 'Approved', REJECTED: 'Rejected' };

const NOTE: Record<string, { key: string; def: string }> = {
  expired: { key: 'noteExpired', def: 'This prescription has expired, so it cannot be ordered. Ask your doctor for a new one.' },
  used: { key: 'noteUsed', def: 'You already ordered this prescription.' },
  hospital: { key: 'noteHospital', def: 'The hospital gives you these medicines. There is nothing to order from a pharmacy.' },
  unavailable: { key: 'noteUnavailable', def: 'No pharmacy can supply these medicines right now. Try again later.' },
  pending: { key: 'notePending', def: 'A pharmacist is still checking this prescription.' },
  rejected: { key: 'noteRejected', def: 'This request was not accepted. You can send a new photo.' },
};

export default function PatientPrescriptionsPage() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<PrescriptionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  // One key per prescription per attempt: a retry after a lost response reuses it, so it cannot double-order.
  const keys = useRef<Record<string, string>>({});

  const tr = (k: string, def: string, o?: Record<string, unknown>) => t(`rxPatient.${k}`, { defaultValue: def, ...o }) as string;

  const load = useCallback(async () => {
    try {
      setRows(await fetchPrescriptionRequests(api));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setFocusId(new URLSearchParams(window.location.search).get('id'));
    load();
  }, [load]);

  useEffect(() => {
    if (!focusId || loading) return;
    document.getElementById(`rx-${focusId}`)?.scrollIntoView?.({ block: 'start' });
  }, [focusId, loading, rows.length]);

  const place = async (rx: PrescriptionRequest) => {
    const payload = buildOrderPayload(rx);
    if (!payload || busyId) return;
    const key = (keys.current[rx.id] ??= (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`));
    setBusyId(rx.id);
    try {
      await api.post('/orders', payload, { headers: { 'Idempotency-Key': key } });
      delete keys.current[rx.id];
      toast.success(tr('placed', 'Order placed. You pay cash when you collect it.'));
    } catch (e) {
      const k = orderErrorKey(e);
      if (k) delete keys.current[rx.id];
      toast.error(
        k === 'expired'
          ? tr('errExpired', 'This prescription has expired. Ask your doctor for a new one.')
          : k === 'used'
            ? tr('errUsed', 'This prescription was already used for an order.')
            : k === 'notOnRx'
              ? tr('errNotOnRx', 'Some medicines cannot be ordered with this prescription. Refresh and try again.')
              : tr('errGeneric', 'We could not place the order. Please try again.'),
      );
    } finally {
      setBusyId(null);
      await load();
    }
  };

  if (loading) {
    return (
      <div className="space-y-3" role="status" aria-busy="true">
        <span className="sr-only">{tr('loading', 'Loading your prescriptions')}</span>
        <PageHeading
          eyebrow={tr('eyebrow', 'Patient - Care')}
          title={tr('title', 'Prescriptions')}
          lede={tr('lede', 'Prescriptions from your doctor and the ones you sent in.')}
        />
        {[0, 1, 2].map((i) => (
          <Panel key={i} className="space-y-3 p-3.5">
            <div className="flex justify-between gap-3">
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3.5 w-1/4" />
              </div>
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-11 w-36" />
          </Panel>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <PageHeading
        eyebrow={tr('eyebrow', 'Patient - Care')}
        title={tr('title', 'Prescriptions')}
        lede={tr('lede', 'Prescriptions from your doctor and the ones you sent in.')}
      />

      {failed && (
        <Panel className="flex flex-wrap items-center justify-between gap-2 p-3" >
          <p role="alert" className="text-[14px] text-alert">{tr('loadFailed', 'Could not load your prescriptions. Please try again.')}</p>
          <Button size="sm" variant="secondary" onClick={() => { setLoading(true); load(); }}>{tr('retry', 'Try again')}</Button>
        </Panel>
      )}

      {!failed && rows.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<DocumentTextIcon className="h-7 w-7" aria-hidden />}
            title={tr('empty', 'No prescriptions yet')}
            description={tr('emptyHint', 'When a doctor sends you a prescription it appears here.')}
            action={
              <Link href="/patient/appointments">
                <Button variant="secondary">{tr('emptyAction', 'Book an appointment')}</Button>
              </Link>
            }
          />
        </Panel>
      ) : (
        <ul aria-label={tr('list', 'Your prescriptions')} className="ev-stagger space-y-3">
          {rows.map((rx) => (
            <li key={rx.id}>
              <RxCard rx={rx} tr={tr} focused={focusId === rx.id} busy={busyId === rx.id} onOrder={() => place(rx)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type Tr = (k: string, def: string, o?: Record<string, unknown>) => string;

export function RxCard({ rx, tr, focused, busy, onOrder }: { rx: PrescriptionRequest; tr: Tr; focused?: boolean; busy?: boolean; onOrder: () => void }) {
  const doctor = isDoctorRx(rx);
  const items = rx.items ?? [];
  const reason = cannotOrderReason(rx);
  const target = orderTarget(rx);
  const canOrder = reason === null && buildOrderPayload(rx) !== null;
  const heading = doctor
    ? rx.doctor?.name && rx.hospital?.name
      ? tr('doctorAt', 'Dr {{doctor}} · {{hospital}}', { doctor: rx.doctor.name, hospital: rx.hospital.name })
      : rx.doctor?.name
        ? tr('doctorOnly', 'Dr {{doctor}}', { doctor: rx.doctor.name })
        : rx.hospital?.name
          ? tr('hospitalOnly', '{{hospital}}', { hospital: rx.hospital.name })
          : tr('fromDoctor', 'From your doctor')
    : tr('sentByYou', 'Sent by you');
  const refillsShown = doctor && typeof rx.refillsAllowed === 'number' && rx.refillsAllowed > 0 && typeof rx.refillsRemaining === 'number';
  const status = rx.status ?? '';

  return (
    <Panel id={`rx-${rx.id}`} className={focused ? 'ring-2 ring-action' : ''}>
      <article aria-labelledby={`rx-h-${rx.id}`} className="space-y-3 p-3.5">
        <header className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 id={`rx-h-${rx.id}`} className="text-[14px] font-semibold text-ink break-words">{heading}</h2>
            <p className="mt-0.5 text-[14px] text-muted">
              {rx.createdAt && fmtDate(rx.createdAt) ? tr('issued', 'Issued {{date}}', { date: fmtDate(rx.createdAt) }) : ''}
              {doctor && rx.expiresAt && !rx.expired && fmtDate(rx.expiresAt) ? ` · ${tr('validUntil', 'Valid until {{date}}', { date: fmtDate(rx.expiresAt) })}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {doctor && rx.expired && (
              <Tag tone="alert">
                <ExclamationTriangleIcon className="h-3.5 w-3.5" aria-hidden />
                {tr('expired', 'Expired')}
              </Tag>
            )}
            {!doctor && status && <Tag tone={status === 'APPROVED' ? 'positive' : status === 'REJECTED' ? 'alert' : 'neutral'}>{tr(`status_${status}`, STATUS_DEF[status] ?? status)}</Tag>}
          </div>
        </header>

        {doctor && rx.diagnosis && (
          <p className="text-[14px] text-ink">
            <span className="font-semibold">{tr('diagnosis', 'Diagnosis')}: </span>
            {rx.diagnosis}
          </p>
        )}
        {refillsShown && (
          <p className="text-[14px] text-muted">{tr('refills', '{{remaining}} of {{total}} refills remaining', { remaining: rx.refillsRemaining, total: rx.refillsAllowed })}</p>
        )}
        {!doctor && status === 'REJECTED' && rx.rejectionReason && (
          <p className="text-[14px] text-alert">{tr('rejectedReason', 'Reason: {{reason}}', { reason: rx.rejectionReason })}</p>
        )}

        {items.length > 0 && (
          <ul aria-label={tr('medicines', 'Medicines')} className="divide-y divide-rule rounded-control border border-rule bg-canvas">
            {items.map((it, i) => {
              const st = lineState(it, rx);
              const meta = LINE[st];
              const how = (it.instructions ?? '').trim();
              return (
                <li key={it.id ?? i} className="flex flex-col gap-1.5 px-3 py-2.5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-ink break-words">
                      {it.medicationName || '—'}
                      {typeof it.quantity === 'number' && (
                        <span className="ml-1.5 font-normal text-muted">{tr('quantity', 'Quantity {{count}}', { count: it.quantity })}</span>
                      )}
                    </p>
                    {how && (
                      <p className="mt-0.5 text-[14px] leading-relaxed text-muted break-words">
                        <span className="sr-only">{tr('instructions', 'How to take it')}: </span>
                        {how}
                      </p>
                    )}
                  </div>
                  <Tag tone={meta.tone} className="shrink-0 self-start">{tr(meta.key, meta.def)}</Tag>
                </li>
              );
            })}
          </ul>
        )}

        {reason && NOTE[reason] && (
          <p role="note" className={'text-[14px] leading-relaxed ' + (reason === 'expired' ? 'text-alert' : 'text-muted')}>
            {tr(NOTE[reason].key, NOTE[reason].def)}
          </p>
        )}

        {rx.order?.id && (
          <Link href={`/patient/orders/${rx.order.id}`} className="inline-block text-[14px] font-semibold text-action underline-offset-2 hover:underline">
            {rx.order.orderNumber
              ? tr('viewOrder', 'View order {{number}}', { number: rx.order.orderNumber })
              : tr('viewOrderPlain', 'View order')}
          </Link>
        )}

        {canOrder && target && (
          <div className="space-y-1.5">
            <Button onClick={onOrder} disabled={busy} className="w-full sm:w-auto">
              {busy ? tr('ordering', 'Placing your order…') : tr('orderFrom', 'Order from {{name}}', { name: target.name })}
            </Button>
            <p className="text-[12px] text-muted">{tr('orderHint', 'Pickup, pay cash at the pharmacy. Only the medicines marked Ready to order are included.')}</p>
          </div>
        )}
      </article>
    </Panel>
  );
}
