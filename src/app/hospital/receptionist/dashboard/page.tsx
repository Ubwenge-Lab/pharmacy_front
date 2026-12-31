// src/app/hospital/receptionist/dashboard/page.tsx

'use client';

import { appointmentInstant, formatKigaliTime, kigaliDayKey } from '@/lib/time';
import { useCallback, useMemo } from 'react';
import { api } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { useHospitalId } from '@/lib/hospital';
import {
  DashShell,
  DashHeader,
  DashGrid,
  Greeting,
  Hero,
  WorkList,
  DarkCard,
  RightColumn,
  SplitCard,
  type WorkRow,
} from '@/components/dashboard/DashKit';
import HelpTourCard from '@/components/help/HelpTourCard';
import { useTranslation } from 'react-i18next';
import { statusLabel, visitTypeLabel } from '@/lib/statusLabels';
import { reportFailure } from '@/lib/reportFailure';

/**
 * The front desk's home.
 *
 * Two endpoints drive it:
 *   /receptionist/appointments  the day's list, with patient, doctor and slot
 *   /receptionist/dashboard     check-ins and new patients per day
 *
 * The list is today only, and says so. Anything in it that has already arrived
 * is highlighted; the desk's job is the next person, not the whole week.
 */

interface Appointment {
  id: string;
  patientName?: string;
  doctorName?: string;
  specialty?: string;
  scheduledAt?: string;
  /** Real start instant (ISO Z) from the API: the only value that is right in both storage modes. */
  startsAt?: string;
  status?: string;
  reason?: string;
}

interface WeekPoint {
  label: string;
  value: number;
}

interface ReceptionDashboard {
  newPatientsWeek?: WeekPoint[];
  checkinsWeek?: WeekPoint[];
  queue?: unknown[];
}

const human = (s: string) => s.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

/** Kigali time of a row: `startsAt` (real instant) first; `scheduledAt` is only the stored date (wall clock labelled UTC before the TRUE_UTC switch). */
const when = (a: Pick<Appointment, 'startsAt' | 'scheduledAt'>) => appointmentInstant({ startsAt: a.startsAt, scheduledAt: a.scheduledAt });
const timeOf = (a: Pick<Appointment, 'startsAt' | 'scheduledAt'>) => formatKigaliTime(when(a)) || '—';
const kigaliDayOf = (a: Pick<Appointment, 'startsAt' | 'scheduledAt'>) => kigaliDayKey(when(a));

export default function ReceptionistDashboardPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();

  const load = useCallback(async (signal: AbortSignal) => {
    const [dash, appointments] = await Promise.all([
      api.get<ReceptionDashboard>(`/hospitals/${hospitalId}/receptionist/dashboard`, { signal }).catch((e) => {
        reportFailure('dashboard', 'receptionist-summary', e);
        return { data: {} };
      }),
      api
        .get<Appointment[] | { data: Appointment[] }>(`/hospitals/${hospitalId}/receptionist/appointments`, { signal })
        .catch((e) => {
          reportFailure('dashboard', 'receptionist-appointments', e);
          return { data: [] };
        }),
    ]);
    const list = Array.isArray(appointments.data) ? appointments.data : (appointments.data?.data ?? []);
    return { dash: dash.data as ReceptionDashboard, appointments: list };
  }, [hospitalId]);

  const { data, loading, error, refetch } = useFetch(load, []);

  const dash = data?.dash ?? {};
  const appointments = data?.appointments ?? [];

  const todayKey = kigaliDayKey();
  const today = useMemo(
    () =>
      appointments
        .filter((a) => kigaliDayOf(a) === todayKey)
        .sort((a, b) => (when(a)?.getTime() ?? 0) - (when(b)?.getTime() ?? 0)),
    [appointments, todayKey],
  );

  const checkins = (dash.checkinsWeek ?? []).reduce((sum, point) => sum + Number(point.value ?? 0), 0);
  const newPatients = (dash.newPatientsWeek ?? []).reduce((sum, point) => sum + Number(point.value ?? 0), 0);

  const rows: WorkRow[] = today.slice(0, 8).map((appointment) => ({
    ref: timeOf(appointment),
    title: appointment.patientName ?? t('hosB.patient', 'Patient'),
    sub: `${appointment.doctorName ?? t('hosB.doctor', 'Doctor')}${appointment.specialty ? ` · ${appointment.specialty}` : ''}`,
    meta: appointment.reason ?? '—',
    state: {
      text: statusLabel(t, appointment.status ?? 'SCHEDULED'),
      tone: ['SCHEDULED', 'CONFIRMED'].includes(appointment.status ?? '') ? 'ok' : 'wt',
    },
    highlight: appointment === today[0],
  }));

  const next = today.find((a) => ['SCHEDULED', 'CONFIRMED', 'ARRIVED'].includes(a.status ?? 'SCHEDULED'));

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('hosB.theFrontDeskViewDid', 'The front desk view did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[14px] font-semibold text-action">
          {t('hosB.tryAgain', 'Try again')}
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <DashShell>
        <DashGrid>
          <div className="col-span-12 h-[176px] animate-pulse rounded-tile bg-canvas lg:col-span-7" />
          <div className="col-span-12 h-[176px] animate-pulse rounded-tile bg-canvas lg:col-span-5" />
          <div className="col-span-12 h-[320px] animate-pulse rounded-tile bg-canvas lg:col-span-7" />
          <div className="col-span-12 h-[320px] animate-pulse rounded-tile bg-canvas lg:col-span-5" />
        </DashGrid>
      </DashShell>
    );
  }

  return (
    <DashShell>
      <DashHeader title={t('hosB.frontDesk', 'Front desk')} scope={t('hosB.scopeToday', 'Today')} action={t('hosB.checkInBtn', 'Check in')} href="/hospital/receptionist/checkingQueue" />
      <HelpTourCard role="hospital" />

      <DashGrid>
        <Greeting
          eyebrow={t('hosB.frontDeskToday', 'Front desk · today')}
          title={
            <>
              {t(today.length === 1 ? 'hosB.bookedTodayOne' : 'hosB.bookedTodayCount', { defaultValue: today.length === 1 ? '{{count}} appointment booked today.' : '{{count}} appointments booked today.', count: today.length })}
            </>
          }
          sentence={
            next
              ? t('hosB.nextInIs', { defaultValue: 'Next in is {{p}} at {{t}}.', p: next.patientName ?? t('hosC.aPatient', 'a patient'), t: timeOf(next) })
              : t('hosB.nothingElseIsBookedFor', 'Nothing else is booked for today.')
          }
          chips={[
            { text: t('hosB.nToday', { defaultValue: '{{n}} today', n: today.length }) },
            { text: t('hosB.nCheckinsWeek', { defaultValue: '{{n}} check-ins this week', n: checkins }), tone: 'wt' },
            { text: t('hosB.nNewPatients', { defaultValue: '{{n}} new patients', n: newPatients }), tone: 'wt' },
          ]}
        />

        <Hero
          label={t('hosB.todaySList', 'Today\'s list')}
          badge={t('hosB.nBooked', { defaultValue: '{{n}} booked', n: appointments.length })}
          value={String(today.length)}
          caption={t('hosB.appointmentsScheduledToday', 'appointments scheduled today')}
          metrics={[
            { label: t('hosB.checkIns', 'Check-ins'), value: String(checkins) },
            { label: t('hosB.newPatients', 'New patients'), value: String(newPatients) },
            { label: t('hosB.week', 'Week'), value: '7d' },
          ]}
        />

        <WorkList
          title={t('hosB.todaySAppointments', 'Today\'s appointments')}
          meta={t('hosB.nBooked', { defaultValue: '{{n}} booked', n: today.length })}
          action={t('hosB.fullList', 'Full list')}
          href="/hospital/receptionist/appointment-list"
          columns={[t('hosB.time', 'Time'), t('hosB.patient', 'Patient'), t('booking.stepReason', 'Reason'), t('hosA.state', 'State')]}
          rows={rows}
          emptyTitle={t('hosB.nothingBookedForToday', 'Nothing booked for today.')}
          emptyBody={t('hosB.appointmentsBookedForTodayAppear', 'Appointments booked for today appear here; tomorrow\'s are on the appointment list.')}
          right
        />

        <RightColumn>
          <DarkCard
            label={t('hosB.nextIn', 'Next in')}
            right={next ? timeOf(next) : '—'}
            title={next?.patientName ?? ''}
            sub={next ? `${next.doctorName ?? t('hosB.doctor', 'Doctor')}${next.specialty ? ` · ${next.specialty}` : ''}` : ''}
            cells={[
              { label: t('hosB.time', 'Time'), value: next ? timeOf(next) : '—' },
              { label: t('hosB.reason', 'Reason'), value: next?.reason ?? '—' },
              { label: t('hosB.state', 'State'), value: next?.status ? statusLabel(t, next.status) : '—' },
            ]}
            cta={t('hosB.checkInBtn', 'Check in')}
            href="/hospital/receptionist/checkingQueue"
            empty={t('hosB.noOneToCheckIn', 'No one else is waiting to be checked in today.')}
          />

          <SplitCard
            label={t('hosB.thisWeek', 'This week')}
            meta={t('hosB.nEvents', { defaultValue: '{{n}} events', n: checkins + newPatients })}
            segments={[
              { width: checkins + newPatients ? Math.round((checkins / (checkins + newPatients)) * 100) : 0, color: 'var(--color-action)' },
              { width: checkins + newPatients ? Math.round((newPatients / (checkins + newPatients)) * 100) : 0, color: '#C9B37E' },
            ]}
            legend={[
              { label: t('hosB.checkinsLower', 'check-ins'), value: String(checkins) },
              { label: t('hosB.newPatients2', 'new patients'), value: String(newPatients) },
            ]}
            footnote={t('hosB.footSevenDays', 'Both counts cover the last seven days, not today alone.')}
          />
        </RightColumn>
      </DashGrid>
    </DashShell>
  );
}
