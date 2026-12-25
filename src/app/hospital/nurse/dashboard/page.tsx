// src/app/hospital/nurse/dashboard/page.tsx

'use client';

import { useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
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
 * The ward nurse's home.
 *
 * The API returns four counts and a vitals list; both are used as they are.
 * Where a card would normally show a patient, it shows the count and says so,
 * rather than inventing a bed number.
 */

interface NurseDashboard {
  vitalsRecordedToday?: number;
  activeAdmissions?: number;
  medicationsAdministeredToday?: number;
  newAssessmentsToday?: number;
}

interface Vital {
  id: string;
  patientId?: string;
  recordedAt?: string;
  temperature?: number;
  systolic?: number;
  diastolic?: number;
  patient?: { firstName?: string; lastName?: string };
}

export default function NurseDashboardPage() {
  const hospitalId = useHospitalId();
  const router = useRouter();

  const load = useCallback(async (signal: AbortSignal) => {
    const [dash, vitals] = await Promise.all([
      api.get<NurseDashboard>(`/hospitals/${hospitalId}/nurse/dashboard`, { signal }),
      api.get<Vital[] | { data: Vital[] }>(`/hospitals/${hospitalId}/nurse/vitals`, { signal }).catch(() => ({ data: [] as Vital[] })),
    ]);
    const raw = vitals.data;
    return {
      dash: dash.data,
      vitals: Array.isArray(raw) ? raw : ((raw as { data?: Vital[] })?.data ?? []),
    };
  }, [hospitalId]);

  const { data, loading, error, refetch } = useFetch(load, [hospitalId]);

  const dash = data?.dash ?? {};
  const vitals = data?.vitals ?? [];

  const rows: WorkRow[] = useMemo(
    () =>
      vitals.slice(0, 8).map((vital) => ({
        ref: `#${vital.id.slice(-4).toUpperCase()}`,
        title: [vital.patient?.firstName, vital.patient?.lastName].filter(Boolean).join(' ') || 'Patient',
        sub:
          vital.systolic && vital.diastolic
            ? `BP ${vital.systolic}/${vital.diastolic}${vital.temperature ? ` · ${vital.temperature}°C` : ''}`
            : vital.temperature
              ? `${vital.temperature}°C`
              : 'Reading recorded',
        meta: vital.recordedAt
          ? new Date(vital.recordedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
          : '—',
      })),
    [vitals],
  );

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">The ward view did not load.</p>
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
          <div className="col-span-12 h-[300px] animate-pulse rounded-tile bg-canvas lg:col-span-7" />
          <div className="col-span-12 h-[300px] animate-pulse rounded-tile bg-canvas lg:col-span-5" />
        </DashGrid>
      </DashShell>
    );
  }

  return (
    <DashShell>
      <DashHeader title="Ward" scope="Today" action="Record vitals" href="/hospital/nurse/vitals" />
      <HelpTourCard role="hospital" />

      <DashGrid>
        <Greeting
          eyebrow="Ward · today"
          title={
            <>
              Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'}.
            </>
          }
          sentence={
            (dash.activeAdmissions ?? 0) > 0
              ? `${dash.activeAdmissions} ${dash.activeAdmissions === 1 ? 'patient is' : 'patients are'} admitted, and ${dash.vitalsRecordedToday ?? 0} ${dash.vitalsRecordedToday === 1 ? 'reading has' : 'readings have'} been recorded today.`
              : 'No patients are admitted right now.'
          }
          chips={[
            { text: `${dash.activeAdmissions ?? 0} admitted` },
            { text: `${dash.vitalsRecordedToday ?? 0} vitals recorded`, tone: (dash.vitalsRecordedToday ?? 0) > 0 ? 'ok' : 'wt' },
            { text: `${dash.medicationsAdministeredToday ?? 0} meds given`, tone: 'wt' },
            { text: `${dash.newAssessmentsToday ?? 0} assessments`, tone: 'wt' },
          ]}
        />

        <Hero
          label="In the ward"
          badge={`${dash.newAssessmentsToday ?? 0} new`}
          value={String(dash.activeAdmissions ?? 0)}
          caption="patients currently admitted"
          metrics={[
            { label: 'Vitals', value: String(dash.vitalsRecordedToday ?? 0) },
            { label: 'Meds given', value: String(dash.medicationsAdministeredToday ?? 0) },
            { label: 'Assessments', value: String(dash.newAssessmentsToday ?? 0) },
          ]}
        />

        <WorkList
          title="Vitals recorded"
          meta={`${vitals.length} today`}
          action="All vitals"
          href="/hospital/nurse/vitals"
          columns={['Ref', 'Patient', 'Time', 'Reading']}
          rows={rows}
          emptyTitle="No vitals recorded today."
          emptyBody="Readings appear here as soon as they are taken; nothing is shown until then."
          right
        />

        <RightColumn>
          <DarkCard
            label="Next observation"
            right="—"
            title={vitals[0] ? [vitals[0].patient?.firstName, vitals[0].patient?.lastName].filter(Boolean).join(' ') || 'Patient' : ''}
            sub={vitals[0]?.recordedAt ? `Last taken ${new Date(vitals[0].recordedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}
            cells={[
              { label: 'Admitted', value: String(dash.activeAdmissions ?? 0) },
              { label: 'Vitals', value: String(dash.vitalsRecordedToday ?? 0) },
              { label: 'Meds', value: String(dash.medicationsAdministeredToday ?? 0) },
            ]}
            cta="Record vitals"
            href="/hospital/nurse/vitals"
            empty="No observation is due yet. The next one appears here when a patient is admitted."
          />

          <SplitCard
            label="Today's activity"
            meta={`${(dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0)} actions`}
            segments={[
              { width: (dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0) ? Math.round(((dash.vitalsRecordedToday ?? 0) / ((dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0))) * 100) : 0, color: 'var(--color-action)' },
              { width: (dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0) ? Math.round(((dash.medicationsAdministeredToday ?? 0) / ((dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0))) * 100) : 0, color: '#C3D5CB' },
            ]}
            legend={[
              { label: 'vitals', value: String(dash.vitalsRecordedToday ?? 0) },
              { label: 'medications', value: String(dash.medicationsAdministeredToday ?? 0) },
            ]}
            footnote="Counts cover today only, across the ward."
          />
        </RightColumn>
      </DashGrid>
    </DashShell>
  );
}
