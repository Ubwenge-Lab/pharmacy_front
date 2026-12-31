'use client';

import { useCallback, useEffect, useState } from 'react';
import { tr } from '@/lib/tr';
import api, { unwrapData } from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import PageHeader from '@/components/shell/PageHeader';
import { Panel, Tabs } from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Pill, type PillTone, btnGhost, field, label, ListFooter } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';

type ViewMode = 'daily' | 'weekly' | 'monthly';

// i18n-fallback: English defaults, translated through t() where rendered.
const VIEWS: { id: ViewMode; text: string; noun: string }[] = [
  { id: 'daily', text: 'Daily', noun: 'today' },
  { id: 'weekly', text: 'Weekly', noun: 'this week' },
  { id: 'monthly', text: 'Monthly', noun: 'this month' },
];

interface ScheduleItem {
  id: string;
  time?: string;
  title?: string;
  description?: string;
  status?: string;
}

// i18n-fallback: English defaults, translated through t() where rendered.
const STATUS: Record<string, { text: string; tone: PillTone }> = {
  COMPLETED: { text: 'Completed', tone: 'muted' },
  ACTIVE: { text: 'Active', tone: 'action' },
  UPCOMING: { text: 'Upcoming', tone: 'amber' },
};

export default function NurseSchedulePage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const [view, setView] = useState<ViewMode>('daily');
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [dateFilter, setDateFilter] = useState(() => new Date().toISOString().split('T')[0]);

  const load = useCallback(
    (signal?: AbortSignal) => {
      if (!hospitalId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(false);
      api
        .get(`/hospitals/${hospitalId}/nurse/schedule?view=${view}&date=${dateFilter}`, { signal })
        .then((res) => setSchedule(unwrapData<ScheduleItem>(res.data).filter((s) => s && s.id)))
        .catch(() => {
          if (signal?.aborted) return;
          setSchedule([]);
          setError(true);
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false);
        });
    },
    [hospitalId, view, dateFilter],
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const count = (s: string) => schedule.filter((i) => i.status === s).length;
  const current = VIEWS.find((v) => v.id === view)!;

  const columns: Column<ScheduleItem>[] = [
    { key: 'time', header: t('hosB.time', 'Time'), width: '110px', cell: (i) => <span className="whitespace-nowrap font-semibold tabular-nums text-ink">{i.time || tr('hosB.notRecorded', 'Not recorded')}</span> },
    {
      key: 'duty',
      header: t('hosB.duty', 'Duty'),
      cell: (i) => (
        <>
          <span className="block text-[14px] font-semibold text-ink">{i.title || t('hosB.untitledDuty', 'Untitled duty')}</span>
          <span className="block text-[12px] text-muted">{i.description || t('hosB.noDetailsRecorded', 'No details recorded')}</span>
        </>
      ),
    },
    {
      key: 'status',
      header: t('hosB.status', 'Status'),
      cell: (i) => {
        const s = STATUS[i.status ?? ''] ?? STATUS.UPCOMING;
        return <Pill tone={s.tone}>{tr(`hosB.sch_${i.status ?? 'UPCOMING'}`, s.text)}</Pill>;
      },
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.nurseRota', 'Nurse - rota')}
        title={t('hosB.schedule', 'Schedule')}
        lede={t('hosB.yourAssignedDutiesAndShifts', 'Your assigned duties and shifts. Switch between day, week and month, or pick a date.')}
        facts={[
          { label: tr(`hosB.duties_${current.id}`, `Duties ${current.noun}`), value: loading ? '-' : String(schedule.length) },
          { label: t('hosB.active', 'Active'), value: loading ? '-' : String(count('ACTIVE')) },
          { label: t('hosB.upcoming', 'Upcoming'), value: loading ? '-' : String(count('UPCOMING')) },
          { label: t('hosB.completed', 'Completed'), value: loading ? '-' : String(count('COMPLETED')) },
        ]}
      />

      <Panel className="overflow-hidden p-0">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule px-3 pt-2">
          <Tabs
            className="border-b-0"
            items={VIEWS.map((v) => ({ id: v.id, label: tr(`hosB.view_${v.id}`, v.text) }))}
            value={view}
            onChange={(id) => setView(id as ViewMode)}
          />
          <div className="w-full pb-2 sm:w-44">
            <label htmlFor="sch-date" className={label}>{t('hosB.date', 'Date')}</label>
            <input id="sch-date" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className={field} />
          </div>
        </div>

        {error ? (
          <div className="px-3 py-8 text-center">
            <p className="text-[14px] text-ink">{t('hosB.yourScheduleDidNotLoad', 'Your schedule did not load.')}</p>
            <button onClick={() => load()} className={`${btnGhost} mt-2`}>{t('hosB.tryAgain', 'Try again')}</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <DataTable
              columns={columns}
              rows={schedule}
              rowKey={(i) => i.id}
              loading={loading}
              emptyTitle={t('hosB.noDutiesScheduledForThis', 'No duties scheduled for this period.')}
              emptyBody={t('hosB.shiftsAppearHereOnceThe', 'Shifts appear here once the ward manager assigns them to you.')}
            />
          </div>
        )}
        <div className="border-t border-rule px-3 py-2">
          <ListFooter noun="duties" shown={schedule.length} total={schedule.length} />
        </div>
      </Panel>
    </div>
  );
}
