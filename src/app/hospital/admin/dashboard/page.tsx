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
        sub: dept.head ? `Head: ${dept.head}` : 'No head assigned',
        meta: `${dept.doctorCount ?? 0} doc · ${dept.nurseCount ?? 0} nurse`,
        state: { text: (dept.status ?? 'ACTIVE').toLowerCase(), tone: (dept.status ?? 'ACTIVE') === 'ACTIVE' ? ('ok' as const) : ('wt' as const) },
      })),
    [departments],
  );

  const shortDepartments = departments.filter((d) => (d.status ?? 'ACTIVE') !== 'ACTIVE');
  const activeDepartments = departments.length - shortDepartments.length;

  if (error) {
    return (
      <div className="rounded-tile border border-rule bg-tile p-6">
        <p className="text-[14px] font-semibold text-ink">The hospital view did not load.</p>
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
      <DashHeader title="Hospital overview" scope={hospitalUser.hospitalName || 'This hospital'} action="Add staff" href="/hospital/admin/staff" />
      <HelpTourCard role="hospital" />

      <DashGrid>
        <Greeting
          eyebrow={hospitalUser.hospitalName || 'Hospital'}
          title={<>{activeDepartments} of {departments.length} departments active.</>}
          sentence={
            waiting > 0
              ? `${waiting} ${waiting === 1 ? 'appointment is' : 'appointments are'} waiting across the hospital this month.`
              : 'No appointment is waiting.'
          }
          chips={[
            { text: `${thisMonth} this month` },
            { text: `${waiting} waiting`, tone: waiting > 0 ? 'al' : 'wt' },
            { text: `${seen} seen`, tone: 'wt' },
            { text: `${stats.totalPatients ?? 0} patients`, tone: 'wt' },
          ]}
        />

        <Hero
          label="Appointments"
          badge={`${total} all time`}
          value={String(thisMonth)}
          caption="booked this month"
          metrics={[
            { label: 'Seen', value: String(seen) },
            { label: 'Revenue', value: formatCurrency(Number(stats.monthlyRevenue ?? 0)).replace(' RWF', '') },
            { label: 'Doctors', value: String(stats.totalDoctors ?? 0) },
          ]}
        />

        <WorkList
          title="Departments"
          meta={`${activeDepartments} active · ${shortDepartments.length} inactive`}
          action="Manage"
          href="/hospital/admin/departments"
          columns={['Dept', 'Department', 'Staffing', 'State']}
          rows={rows}
          emptyTitle="No departments yet."
          emptyBody="Departments appear here once they are created for this hospital."
          right
        />

        <RightColumn>
          <DarkCard
            label="Needs attention"
            right={`${shortDepartments.length} inactive`}
            title={shortDepartments[0]?.name ?? ''}
            sub={shortDepartments[0] ? 'Department is not active' : ''}
            cells={[
              { label: 'Inactive', value: String(shortDepartments.length) },
              { label: 'Active', value: String(activeDepartments) },
              { label: 'Staff', value: String(staff.length) },
            ]}
            cta="Open departments"
            href="/hospital/admin/departments"
            empty="Every department is active."
          />

          <SplitCard
            label="Appointments by state"
            meta={`${total} total`}
            segments={[
              { width: total ? Math.round((seen / total) * 100) : 0, color: 'var(--color-action)' },
              { width: total ? Math.round((waiting / total) * 100) : 0, color: 'var(--color-accent)' },
              { width: total ? Math.round((cancelled / total) * 100) : 0, color: '#B9B0A0' },
            ]}
            legend={[
              { label: 'seen', value: String(seen) },
              { label: 'waiting', value: String(waiting) },
              { label: 'cancelled', value: String(cancelled) },
            ]}
            footnote="Counts cover every appointment in this hospital, not one doctor's list."
          />

          <CheckList
            label="Staffing"
            badge={`${staff.length} people`}
            rows={[
              { label: 'Active departments', value: String(activeDepartments), done: shortDepartments.length === 0 },
              { label: 'Doctors', value: String(stats.totalDoctors ?? 0), done: (stats.totalDoctors ?? 0) > 0 },
              { label: 'Patients on file', value: String(stats.totalPatients ?? 0), done: true },
            ]}
          />
        </RightColumn>
      </DashGrid>
    </DashShell>
  );
}
