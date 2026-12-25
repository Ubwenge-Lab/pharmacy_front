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

/** `scheduledAt` is the stored date (Kigali wall clock labelled UTC); show it as Kigali time. */
const timeOf = (iso?: string) => formatKigaliTime(appointmentInstant({ scheduledAt: iso })) || '—';
const kigaliDayOf = (iso?: string) => kigaliDayKey(appointmentInstant({ scheduledAt: iso }));

export default function ReceptionistDashboardPage() {
  const hospitalId = useHospitalId();

  const load = useCallback(async (signal: AbortSignal) => {
    const [dash, appointments] = await Promise.all([
      api.get<ReceptionDashboard>(`/hospitals/${hospitalId}/receptionist/dashboard`, { signal }).catch(() => ({ data: {} })),
      api
        .get<Appointment[] | { data: Appointment[] }>(`/hospitals/${hospitalId}/receptionist/appointments`, { signal })
        .catch(() => ({ data: [] })),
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
        .filter((a) => kigaliDayOf(a.scheduledAt) === todayKey)
        .sort((a, b) => (appointmentInstant({ scheduledAt: a.scheduledAt })?.getTime() ?? 0) - (appointmentInstant({ scheduledAt: b.scheduledAt })?.getTime() ?? 0)),
    [appointments, todayKey],
  );

  const checkins = (dash.checkinsWeek ?? []).reduce((sum, point) => sum + Number(point.value ?? 0), 0);
  const newPatients = (dash.newPatientsWeek ?? []).reduce((sum, point) => sum + Number(point.value ?? 0), 0);

  const rows: WorkRow[] = today.slice(0, 8).map((appointment) => ({
    ref: timeOf(appointment.scheduledAt),
    title: appointment.patientName ?? 'Patient',
    sub: `${appointment.doctorName ?? 'Doctor'}${appointment.specialty ? ` · ${appointment.specialty}` : ''}`,
    meta: appointment.reason ?? '—',
    state: {
      text: human(appointment.status ?? 'SCHEDULED'),
      tone: ['SCHEDULED', 'CONFIRMED'].includes(appointment.status ?? '') ? 'ok' : 'wt',
    },
    highlight: appointment === today[0],
  }));

  const next = today.find((a) => ['SCHEDULED', 'CONFIRMED', 'ARRIVED'].includes(a.status ?? 'SCHEDULED'));

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">The front desk view did not load.</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[14px] font-semibold text-action">
          Try again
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
      <DashHeader title="Front desk" scope="Today" action="Check in" href="/hospital/receptionist/checkingQueue" />
      <HelpTourCard role="hospital" />

      <DashGrid>
        <Greeting
          eyebrow="Front desk · today"
          title={
            <>
              {today.length} {today.length === 1 ? 'appointment' : 'appointments'} booked today.
            </>
          }
          sentence={
            next
              ? `Next in is ${next.patientName ?? 'a patient'} at ${timeOf(next.scheduledAt)}.`
              : 'Nothing else is booked for today.'
          }
          chips={[
            { text: `${today.length} today` },
            { text: `${checkins} check-ins this week`, tone: 'wt' },
            { text: `${newPatients} new patients`, tone: 'wt' },
          ]}
        />

        <Hero
          label="Today's list"
          badge={`${appointments.length} booked`}
          value={String(today.length)}
          caption="appointments scheduled today"
          metrics={[
            { label: 'Check-ins', value: String(checkins) },
            { label: 'New patients', value: String(newPatients) },
            { label: 'Week', value: '7d' },
          ]}
        />

        <WorkList
          title="Today's appointments"
          meta={`${today.length} booked`}
          action="Full list"
          href="/hospital/receptionist/appointment-list"
          columns={['Time', 'Patient', 'Reason', 'State']}
          rows={rows}
          emptyTitle="Nothing booked for today."
          emptyBody="Appointments booked for today appear here; tomorrow's are on the appointment list."
          right
        />

        <RightColumn>
          <DarkCard
            label="Next in"
            right={next ? timeOf(next.scheduledAt) : '—'}
            title={next?.patientName ?? ''}
            sub={next ? `${next.doctorName ?? 'Doctor'}${next.specialty ? ` · ${next.specialty}` : ''}` : ''}
            cells={[
              { label: 'Time', value: next ? timeOf(next.scheduledAt) : '—' },
              { label: 'Reason', value: next?.reason ?? '—' },
              { label: 'State', value: human(next?.status ?? '—') },
            ]}
            cta="Check in"
            href="/hospital/receptionist/checkingQueue"
            empty="No one else is waiting to be checked in today."
          />

          <SplitCard
            label="This week"
            meta={`${checkins + newPatients} events`}
            segments={[
              { width: checkins + newPatients ? Math.round((checkins / (checkins + newPatients)) * 100) : 0, color: 'var(--color-action)' },
              { width: checkins + newPatients ? Math.round((newPatients / (checkins + newPatients)) * 100) : 0, color: '#C9B37E' },
            ]}
            legend={[
              { label: 'check-ins', value: String(checkins) },
              { label: 'new patients', value: String(newPatients) },
            ]}
            footnote="Both counts cover the last seven days, not today alone."
          />
        </RightColumn>
      </DashGrid>
    </DashShell>
  );
}
