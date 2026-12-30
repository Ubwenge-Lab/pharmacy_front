// src/app/hospital/nurse/dashboard/page.tsx

'use client';

import { formatKigaliTime } from '@/lib/time';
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
import { useTranslation } from 'react-i18next';
import { reportFailure } from '@/lib/reportFailure';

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
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const router = useRouter();

  const load = useCallback(async (signal: AbortSignal) => {
    const [dash, vitals] = await Promise.all([
      api.get<NurseDashboard>(`/hospitals/${hospitalId}/nurse/dashboard`, { signal }),
      api.get<Vital[] | { data: Vital[] }>(`/hospitals/${hospitalId}/nurse/vitals`, { signal }).catch((e) => {
        reportFailure('clinical', 'nurse-dashboard-vitals', e);
        return { data: [] as Vital[] };
      }),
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
        title: [vital.patient?.firstName, vital.patient?.lastName].filter(Boolean).join(' ') || t('hosB.patient', 'Patient'),
        sub:
          vital.systolic && vital.diastolic
            ? `BP ${vital.systolic}/${vital.diastolic}${vital.temperature ? ` · ${vital.temperature}°C` : ''}`
            : vital.temperature
              ? `${vital.temperature}°C`
              : t('hosB.readingRecorded', 'Reading recorded'),
        meta: vital.recordedAt ? formatKigaliTime(vital.recordedAt) || '—' : '—',
      })),
    [vitals],
  );

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('hosB.theWardViewDidNot', 'The ward view did not load.')}</p>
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
          <div className="col-span-12 h-[300px] animate-pulse rounded-tile bg-canvas lg:col-span-7" />
          <div className="col-span-12 h-[300px] animate-pulse rounded-tile bg-canvas lg:col-span-5" />
        </DashGrid>
      </DashShell>
    );
  }

  return (
    <DashShell>
      <DashHeader title={t('hosB.ward', 'Ward')} scope={t('hosB.scopeToday', 'Today')} action={t('hosB.recordVitalsBtn', 'Record vitals')} href="/hospital/nurse/vitals" />
      <HelpTourCard role="hospital" />

      <DashGrid>
        <Greeting
          eyebrow={t('hosB.wardToday', 'Ward · today')}
          title={
            <>
              {t('hosB.goodV', { defaultValue: 'Good {{v}}.', v: new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening' })}
            </>
          }
          sentence={
            (dash.activeAdmissions ?? 0) > 0
              ? t('hosC.joinAnd', { defaultValue: '{{a}}, and {{b}}.', a: t('hosC.admittedN', { count: dash.activeAdmissions, defaultValue_one: '{{count}} patient is admitted', defaultValue_other: '{{count}} patients are admitted' }), b: t('hosC.readingsN', { count: dash.vitalsRecordedToday ?? 0, defaultValue_one: '{{count}} reading has been recorded today', defaultValue_other: '{{count}} readings have been recorded today' }) })
              : t('hosB.noPatientsAreAdmittedRight', 'No patients are admitted right now.')
          }
          chips={[
            { text: t('hosB.chipAdmitted', { defaultValue: '{{n}} admitted', n: dash.activeAdmissions ?? 0 }) },
            { text: t('hosB.chipVitals', { defaultValue: '{{n}} vitals recorded', n: dash.vitalsRecordedToday ?? 0 }), tone: (dash.vitalsRecordedToday ?? 0) > 0 ? 'ok' : 'wt' },
            { text: t('hosB.chipMeds', { defaultValue: '{{n}} meds given', n: dash.medicationsAdministeredToday ?? 0 }), tone: 'wt' },
            { text: t('hosB.chipAssessments', { defaultValue: '{{n}} assessments', n: dash.newAssessmentsToday ?? 0 }), tone: 'wt' },
          ]}
        />

        <Hero
          label={t('hosB.inTheWard', 'In the ward')}
          badge={t('hosB.nNew', { defaultValue: '{{n}} new', n: dash.newAssessmentsToday ?? 0 })}
          value={String(dash.activeAdmissions ?? 0)}
          caption={t('hosB.patientsCurrentlyAdmitted', 'patients currently admitted')}
          metrics={[
            { label: t('hosB.vitals', 'Vitals'), value: String(dash.vitalsRecordedToday ?? 0) },
            { label: t('hosB.medsGiven', 'Meds given'), value: String(dash.medicationsAdministeredToday ?? 0) },
            { label: t('hosB.assessments', 'Assessments'), value: String(dash.newAssessmentsToday ?? 0) },
          ]}
        />

        <WorkList
          title={t('hosB.vitalsRecorded', 'Vitals recorded')}
          meta={t('hosB.nToday', { defaultValue: '{{n}} today', n: vitals.length })}
          action={t('hosB.allVitals', 'All vitals')}
          href="/hospital/nurse/vitals"
          columns={[t('hospital.ref', 'Ref'), t('hosB.patient', 'Patient'), t('hosB.time', 'Time'), t('hosC.colReading', 'Reading')]}
          rows={rows}
          emptyTitle={t('hosB.noVitalsRecordedToday', 'No vitals recorded today.')}
          emptyBody={t('hosB.readingsAppearHereAsSoon', 'Readings appear here as soon as they are taken; nothing is shown until then.')}
          right
        />

        <RightColumn>
          <DarkCard
            label={t('hosB.nextObservation', 'Next observation')}
            right="—"
            title={vitals[0] ? [vitals[0].patient?.firstName, vitals[0].patient?.lastName].filter(Boolean).join(' ') || t('hosB.patient', 'Patient') : ''}
            sub={vitals[0]?.recordedAt ? t('hosB.lastTaken', { defaultValue: 'Last taken {{n}} (Kigali time)', n: formatKigaliTime(vitals[0].recordedAt) }) : ''}
            cells={[
              { label: t('hosB.admitted', 'Admitted'), value: String(dash.activeAdmissions ?? 0) },
              { label: t('hosB.vitals', 'Vitals'), value: String(dash.vitalsRecordedToday ?? 0) },
              { label: t('hosB.meds', 'Meds'), value: String(dash.medicationsAdministeredToday ?? 0) },
            ]}
            cta={t('hosB.recordVitalsBtn', 'Record vitals')}
            href="/hospital/nurse/vitals"
            empty={t('hosB.noObservationDue', 'No observation is due yet. The next one appears here when a patient is admitted.')}
          />

          <SplitCard
            label={t('hosB.todaySActivity', 'Today\'s activity')}
            meta={t('hosB.nActions', { defaultValue: '{{n}} actions', n: (dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0) })}
            segments={[
              { width: (dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0) ? Math.round(((dash.vitalsRecordedToday ?? 0) / ((dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0))) * 100) : 0, color: 'var(--color-action)' },
              { width: (dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0) ? Math.round(((dash.medicationsAdministeredToday ?? 0) / ((dash.vitalsRecordedToday ?? 0) + (dash.medicationsAdministeredToday ?? 0))) * 100) : 0, color: '#C3D5CB' },
            ]}
            legend={[
              { label: t('hosB.vitalsLower', 'vitals'), value: String(dash.vitalsRecordedToday ?? 0) },
              { label: t('hosB.medicationsLower', 'medications'), value: String(dash.medicationsAdministeredToday ?? 0) },
            ]}
            footnote={t('hosB.footWardToday', 'Counts cover today only, across the ward.')}
          />
        </RightColumn>
      </DashGrid>
    </DashShell>
  );
}
