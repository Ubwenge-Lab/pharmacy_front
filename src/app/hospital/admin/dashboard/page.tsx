// src/app/hospital/admin/dashboard/page.tsx

'use client';

import { useCallback, useMemo } from 'react';
import { api } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { useHospitalId, useHospitalAdminUser } from '@/lib/hospital';
import { formatCurrency } from '@/lib/currency';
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
  CheckList,
  type WorkRow,
} from '@/components/dashboard/DashKit';
import HelpTourCard from '@/components/help/HelpTourCard';
import { useTranslation } from 'react-i18next';

/**
 * The hospital administrator's home.
 *
 * Everything comes from three endpoints that already exist:
 *   /dashboard/stats   appointments, revenue, doctors, patients
 *   /departments       department list with head counts
 *   /staff             who is employed
 *
 * There is no rota endpoint, so the page does not draw a rota. The staffing
 * card reports what is known — how many staff exist per department — rather
 * than implying a shift schedule the database cannot answer.
 */

interface Stats {
  totalAppointments?: { thisMonth?: number; allTime?: number };
  appointmentsByStatus?: Record<string, number>;
  totalRevenue?: number;
  monthlyRevenue?: number;
  totalDoctors?: number;
  activeDoctors?: number;
  totalPatients?: number;
}

interface Department {
  id: string;
  name: string;
  doctorCount?: number;
  nurseCount?: number;
  status?: string;
  head?: string | null;
}

interface StaffMember {
  id: string;
  firstName?: string;
  lastName?: string;
  department?: string;
  status?: string;
  user?: { role?: string };
}

export default function HospitalAdminDashboardPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const hospitalUser = useHospitalAdminUser();

  const load = useCallback(async (signal: AbortSignal) => {
    const [stats, departments, staff] = await Promise.all([
      api.get<Stats>(`/hospitals/${hospitalId}/dashboard/stats`, { signal }),
      api.get<Department[] | { data: Department[] }>(`/hospitals/${hospitalId}/departments`, { signal }).catch(() => ({ data: [] })),
      api.get<StaffMember[] | { data: StaffMember[] }>(`/hospitals/${hospitalId}/staff`, { signal }).catch(() => ({ data: [] })),
    ]);
    const list = <T,>(payload: T[] | { data: T[] }): T[] => (Array.isArray(payload) ? payload : (payload?.data ?? []));
    return { stats: stats.data, departments: list(departments.data), staff: list(staff.data) };
  }, [hospitalId]);

  const { data, loading, error, refetch } = useFetch(load, []);

  const stats = data?.stats ?? {};
  const departments = data?.departments ?? [];
  const staff = data?.staff ?? [];

  const byStatus = stats.appointmentsByStatus ?? {};
  const thisMonth = stats.totalAppointments?.thisMonth ?? 0;
  const total = stats.totalAppointments?.allTime ?? 0;
  const seen = byStatus.COMPLETED ?? 0;
  const waiting = (byStatus.PENDING ?? 0) + (byStatus.CONFIRMED ?? 0);
  const cancelled = byStatus.CANCELLED ?? 0;

  const rows: WorkRow[] = useMemo(
    () =>
      departments.slice(0, 8).map((dept) => ({
        ref: dept.head ? dept.head.split(' ').map((w) => w[0]).join('').slice(0, 2) : '—',
        title: dept.name,
        sub: dept.head ? t('hosC.headV', { defaultValue: 'Head: {{v}}', v: dept.head }) : t('hosA.noHeadAssigned', 'No head assigned'),
        meta: t('hosC.docNurse', { defaultValue: '{{d}} doc · {{n}} nurse', d: dept.doctorCount ?? 0, n: dept.nurseCount ?? 0 }),
        state: { text: (dept.status ?? 'ACTIVE').toLowerCase(), tone: (dept.status ?? 'ACTIVE') === 'ACTIVE' ? ('ok' as const) : ('wt' as const) },
      })),
    [departments],
  );

  const shortDepartments = departments.filter((d) => (d.status ?? 'ACTIVE') !== 'ACTIVE');
  const activeDepartments = departments.length - shortDepartments.length;

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">{t('hosA.theHospitalViewDidNot', 'The hospital view did not load.')}</p>
        <p className="mt-1 text-[14px] text-muted">{error}</p>
        <button onClick={refetch} className="mt-3 rounded-control border border-rule px-3 py-1.5 text-[14px] font-semibold text-action">
          {t('hosA.tryAgain', 'Try again')}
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
      <DashHeader title={t('hosA.hospitalOverview', 'Hospital overview')} scope={hospitalUser.hospitalName || t('hosA.thisHospital', 'This hospital')} action={t('hosA.addStaffBtn', 'Add staff')} href="/hospital/admin/staff" />
      <HelpTourCard role="hospital" />

      <DashGrid>
        <Greeting
          eyebrow={hospitalUser.hospitalName || t('hosA.hospital', 'Hospital')}
          title={<>{t('hosA.activedepartmentsOfLengthDepartmentsActive', { defaultValue: '{{activeDepartments}} of {{length}} departments active.', activeDepartments, length: departments.length })}</>}
          sentence={
            waiting > 0
              ? t('hosC.waitingAcross', { count: waiting, defaultValue_one: '{{count}} appointment is waiting across the hospital this month.', defaultValue_other: '{{count}} appointments are waiting across the hospital this month.' })
              : t('hosA.noAppointmentIsWaiting', 'No appointment is waiting.')
          }
          chips={[
            { text: t('hosA.nThisMonth', { defaultValue: '{{n}} this month', n: thisMonth }) },
            { text: t('hosA.nWaiting', { defaultValue: '{{n}} waiting', n: waiting }), tone: waiting > 0 ? 'al' : 'wt' },
            { text: t('hosA.nSeen', { defaultValue: '{{n}} seen', n: seen }), tone: 'wt' },
            { text: t('hosA.nPatients', { defaultValue: '{{n}} patients', n: stats.totalPatients ?? 0 }), tone: 'wt' },
          ]}
        />

        <Hero
          label={t('hosA.appointments', 'Appointments')}
          badge={t('hosA.nAllTime', { defaultValue: '{{n}} all time', n: total })}
          value={String(thisMonth)}
          caption={t('hosA.bookedThisMonth', 'booked this month')}
          metrics={[
            { label: t('hosA.seen', 'Seen'), value: String(seen) },
            { label: t('hosA.revenue', 'Revenue'), value: formatCurrency(Number(stats.monthlyRevenue ?? 0)).replace(' RWF', '') },
            { label: t('hosA.doctors', 'Doctors'), value: String(stats.totalDoctors ?? 0) },
          ]}
        />

        <WorkList
          title={t('hosA.departments', 'Departments')}
          meta={t('hosA.nActiveInactive', { defaultValue: '{{a}} active · {{i}} inactive', a: activeDepartments, i: shortDepartments.length })}
          action={t('hosA.manageBtn', 'Manage')}
          href="/hospital/admin/departments"
          columns={[t('hosC.colDept', 'Dept'), t('hosA.department', 'Department'), t('hosA.staffing', 'Staffing'), t('hosA.state', 'State')]}
          rows={rows}
          emptyTitle={t('hosA.noDepartmentsYet', 'No departments yet.')}
          emptyBody={t('hosA.departmentsAppearHereOnceThey', 'Departments appear here once they are created for this hospital.')}
          right
        />

        <RightColumn>
          <DarkCard
            label={t('hosA.needsAttention', 'Needs attention')}
            right={`${shortDepartments.length} inactive`}
            title={shortDepartments[0]?.name ?? ''}
            sub={shortDepartments[0] ? t('hosA.departmentIsNotActive', 'Department is not active') : ''}
            cells={[
              { label: t('hosA.inactive', 'Inactive'), value: String(shortDepartments.length) },
              { label: t('hosA.active', 'Active'), value: String(activeDepartments) },
              { label: t('hosA.staff', 'Staff'), value: String(staff.length) },
            ]}
            cta={t('hosA.openDepartments', 'Open departments')}
            href="/hospital/admin/departments"
            empty={t('hosA.allDeptActive', 'Every department is active.')}
          />

          <SplitCard
            label={t('hosA.appointmentsByState', 'Appointments by state')}
            meta={t('hosA.nTotal', { defaultValue: '{{n}} total', n: total })}
            segments={[
              { width: total ? Math.round((seen / total) * 100) : 0, color: 'var(--color-action)' },
              { width: total ? Math.round((waiting / total) * 100) : 0, color: 'var(--color-accent)' },
              { width: total ? Math.round((cancelled / total) * 100) : 0, color: '#B9B0A0' },
            ]}
            legend={[
              { label: t('hosA.seenLower', 'seen'), value: String(seen) },
              { label: t('hosA.waitingLower', 'waiting'), value: String(waiting) },
              { label: t('hosA.cancelledLower', 'cancelled'), value: String(cancelled) },
            ]}
            footnote={t('hosA.footAllAppts', 'Counts cover every appointment in this hospital, not one doctor\'s list.')}
          />

          <CheckList
            label={t('hosA.staffing', 'Staffing')}
            badge={t('hosA.nPeople', { defaultValue: '{{n}} people', n: staff.length })}
            rows={[
              { label: t('hosA.activeDepartments', 'Active departments'), value: String(activeDepartments), done: shortDepartments.length === 0 },
              { label: t('hosA.doctors', 'Doctors'), value: String(stats.totalDoctors ?? 0), done: (stats.totalDoctors ?? 0) > 0 },
              { label: t('hosA.patientsOnFile', 'Patients on file'), value: String(stats.totalPatients ?? 0), done: true },
            ]}
          />
        </RightColumn>
      </DashGrid>
    </DashShell>
  );
}
