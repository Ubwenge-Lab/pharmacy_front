'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import api, { unwrapData } from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import { notifyError, notifySuccess } from '@/lib/notify';
import PageHeader from '@/components/shell/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Pill, btnGhost, btnPrimary, ListFooter, type PillTone } from '@/components/hospital/portalKit';
import { normalizeAppointment } from '../appointment-list/normalizeAppointment';
import { useTranslation } from 'react-i18next';

interface QueueItem {
  id: string;
  appointmentId?: string;
  name: string;
  doctor: string;
  department: string;
  waitTime: string;
  status: string;
}

const TONE: Record<string, PillTone> = { WAITING: 'amber', CALLED: 'action', 'IN CONSULTATION': 'action' };
const RANK: Record<string, number> = { WAITING: 0, CALLED: 1, 'IN CONSULTATION': 2 };
const LABEL: Record<string, string> = { WAITING: 'Waiting', CALLED: 'Called', 'IN CONSULTATION': 'With nurse' };

export default function CheckInQueuePage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [expected, setExpected] = useState<ReturnType<typeof normalizeAppointment>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(() => {
    if (!hospitalId) return;
    setLoading(true);
    Promise.all([
      api.get(`/hospitals/${hospitalId}/receptionist/queue`),
      api.get(`/hospitals/${hospitalId}/receptionist/appointments`),
    ])
      .then(([q, a]) => {
        const list: QueueItem[] = Array.isArray(unwrapData(q.data)) ? unwrapData(q.data) : [];
        // Waiting first, then called, then with the nurse (stable within a group)
        setQueue(list.map((item, i) => ({ item, i })).sort((a, b) => (RANK[a.item.status] ?? 9) - (RANK[b.item.status] ?? 9) || a.i - b.i).map((x) => x.item));
        setExpected((unwrapData(a.data) || []).map(normalizeAppointment).filter((r: { status: string }) => r.status === 'SCHEDULED'));
        setError('');
      })
      .catch(() => setError(t('hosB.theQueueDidNotLoad', 'The queue did not load.')))
      .finally(() => setLoading(false));
  }, [hospitalId]);

  useEffect(() => { load(); }, [load]);

  async function checkIn(id: string, name: string) {
    setBusyId(id);
    try {
      await api.put(`/appointments/${id}/check-in`);
      notifySuccess(t('hosC.checkedInTriage', { defaultValue: '{{name}} checked in - sent to triage', name }));
      load();
    } catch (err) {
      notifyError(err, t('hosC.checkInFailed', 'Check-in failed'));
    } finally {
      setBusyId('');
    }
  }

  const queueColumns: Column<QueueItem>[] = [
    { key: 'id', header: t('hosB.no', 'No.'), width: '64px', cell: (r) => <span className="font-semibold tabular-nums text-ink">{r.id}</span> },
    { key: 'name', header: t('hosB.patient', 'Patient'), sortValue: (r) => r.name, cell: (r) => <span className="font-semibold text-ink">{r.name}</span> },
    {
      key: 'doctor',
      header: t('hosB.doctor', 'Doctor'),
      cell: (r) => (
        <span className="block min-w-0">
          <span className="block truncate text-ink">{r.doctor}</span>
          <span className="block truncate text-[12px] text-muted">{r.department}</span>
        </span>
      ),
    },
    { key: 'wait', header: t('hosB.wait', 'Wait'), width: '84px', cell: (r) => <span className="tabular-nums text-muted">{r.waitTime}</span> },
    { key: 'status', header: t('hosB.status', 'Status'), width: '104px', cell: (r) => <Pill tone={TONE[r.status] ?? 'muted'}>{LABEL[r.status] ?? r.status}</Pill> },
  ];

  const expectedColumns: Column<(typeof expected)[number]>[] = [
    { key: 'time', header: t('hosB.timeKigali', 'Time (Kigali)'), width: '96px', cell: (r) => <span className="font-semibold tabular-nums text-ink">{r.appointmentTime}</span> },
    {
      key: 'patient',
      header: t('hosB.patient', 'Patient'),
      cell: (r) => (
        <span className="block min-w-0">
          <span className="block truncate font-semibold text-ink">{r.name}</span>
          <span className="block truncate text-[12px] text-muted">{r.doctor}</span>
        </span>
      ),
    },
    {
      key: 'action',
      header: '',
      width: '96px',
      numeric: true,
      cell: (r) => (
        <button onClick={() => checkIn(r.id, r.name)} disabled={busyId === r.id} className={`${btnPrimary} !min-h-[44px] !px-2.5 sm:!min-h-7`}>
          {busyId === r.id ? '...' : t('hosB.checkIn', 'Check in')}
        </button>
      ),
    },
  ];

  const waiting = queue.filter((q) => q.status === 'WAITING').length;

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.receptionQueue', 'Reception - queue')}
        title={t('hosB.checkInAndQueue', 'Check-in and queue')}
        lede={t('hosB.whoIsInTheBuilding', 'Who is in the building, and who is still on the way.')}
        facts={[
          { label: t('hosB.inTodaySQueue', 'In today\'s queue'), value: loading ? '-' : String(queue.length) },
          { label: t('hosB.waiting', 'Waiting'), value: loading ? '-' : String(waiting) },
          { label: t('hosB.stillToArrive', 'Still to arrive'), value: loading ? '-' : String(expected.length) },
        ]}
        actions={<Link href="/hospital/receptionist/walkin-registration" className={btnGhost}>{t('hosB.registerAWalkIn', 'Register a walk-in')}</Link>}
      />

      {error && (
        <div role="alert" className="flex items-center justify-between rounded-tile border border-rule bg-tile px-4 py-3 text-[14px] text-ink">
          {error}
          <button onClick={load} className={btnGhost}>{t('hosB.tryAgain', 'Try again')}</button>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-tile border border-rule bg-tile">
          <div className="border-b border-rule px-3 py-2"><p className="font-display text-[15px] text-ink">{t('hosB.inTheQueue', 'In the queue')}</p></div>
          <div className="overflow-x-auto">
            <DataTable
              columns={queueColumns}
              rows={queue}
              rowKey={(r) => r.id}
              loading={loading}
              emptyTitle={t('hosB.nobodyIsInTheQueue', 'Nobody is in the queue.')}
              emptyBody={t('hosB.patientsAppearHereOnceThey', 'Patients appear here once they are checked in or registered as walk-ins.')}
              footer={<ListFooter noun="queue" shown={queue.length} total={queue.length} />}
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-tile border border-rule bg-tile">
          <div className="border-b border-rule px-3 py-2"><p className="font-display text-[15px] text-ink">{t('hosB.stillToArrive', 'Still to arrive')}</p></div>
          <div className="overflow-x-auto">
            <DataTable
              columns={expectedColumns}
              rows={expected}
              rowKey={(r) => r.id}
              loading={loading}
              emptyTitle={t('hosB.noOneElseIsExpected', 'No one else is expected.')}
              emptyBody={t('hosB.bookedPatientsWhoHaveNot', 'Booked patients who have not arrived yet are listed here.')}
              footer={<ListFooter noun="expected" shown={expected.length} total={expected.length} />}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
