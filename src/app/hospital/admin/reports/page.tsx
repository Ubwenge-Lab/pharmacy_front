'use client';

import { useCallback, useEffect, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { useHospitalId } from '@/lib/hospital';
import api from '@/lib/api';
import PageHeader from '@/components/shell/PageHeader';
import { btnGhost, ListFooter } from '@/components/hospital/portalKit';
import type { DepartmentWaitTime, DepartmentStaffCount } from '@/types/hospital';
import { useTranslation } from 'react-i18next';

/**
 * Two reports have a real source today: average wait by department
 * (/reports/department/metrics) and doctors per department
 * (/hospitals/:id/doctors). Patient satisfaction and admissions over time have
 * no endpoint (gaps R-2 and R-3), so they are listed as not recorded instead
 * of drawn from demo numbers.
 */

const MISSING = [
  { name: 'Patient satisfaction', why: 'No feedback model exists in the database yet.' },
  { name: 'Admissions over time', why: 'No monthly admissions endpoint exists for hospital admins yet.' },
];

function ChartBlock({
  title, loading, error, empty, emptyText, onRetry, children,
}: {
  title: string;
  loading: boolean;
  error: boolean;
  empty: boolean;
  emptyText: string;
  onRetry: () => void;
  children: React.ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <section className="min-w-0 p-4">
      <h2 className="font-display text-[14px] text-ink">{title}</h2>
      <div className="mt-2 h-60">
        {loading ? (
          <div className="h-full animate-pulse rounded-control bg-canvas" />
        ) : error ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-[14px] text-ink">
            {t('hosA.thisReportDidNotLoad', 'This report did not load.')}
            <button onClick={onRetry} className={btnGhost}>{t('hosA.tryAgain', 'Try again')}</button>
          </div>
        ) : empty ? (
          <div className="flex h-full items-center justify-center px-4 text-center text-[14px] text-muted">{emptyText}</div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

export default function HospitalAdminReportsPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();

  const [waitTimes, setWaitTimes] = useState<DepartmentWaitTime[]>([]);
  const [waitLoading, setWaitLoading] = useState(true);
  const [waitError, setWaitError] = useState(false);

  const [staffPerDept, setStaffPerDept] = useState<DepartmentStaffCount[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffError, setStaffError] = useState(false);

  const loadWait = useCallback(() => {
    setWaitLoading(true);
    setWaitError(false);
    // GET /reports/department/metrics: one row per department per metric_date,
    // newest first. Take the most recent row per department.
    api.get('/reports/department/metrics')
      .then((res) => {
        const rows: any[] = Array.isArray(res.data) ? res.data : [];
        const seen = new Set<string>();
        const latest: DepartmentWaitTime[] = [];
        for (const r of rows) {
          if (seen.has(r.department)) continue;
          seen.add(r.department);
          latest.push({ dept: r.department, value: Math.round(r.avgWaitMinutesApprox ?? 0) });
        }
        setWaitTimes(latest);
      })
      .catch(() => setWaitError(true))
      .finally(() => setWaitLoading(false));
  }, []);

  const loadStaff = useCallback(() => {
    if (!hospitalId) { setStaffLoading(false); return; }
    setStaffLoading(true);
    setStaffError(false);
    // Doctors grouped by specialization (no dedicated staff-per-department endpoint).
    api.get(`/hospitals/${hospitalId}/doctors`)
      .then((res) => {
        const doctors: any[] = Array.isArray(res.data) ? res.data : [];
        const bySpec = doctors.reduce((acc: Record<string, number>, doc) => {
          const key = doc.specialization ?? t('hosA.general', 'General');
          acc[key] = (acc[key] ?? 0) + 1;
          return acc;
        }, {});
        setStaffPerDept(Object.entries(bySpec).map(([dept, value]) => ({ dept, value: value as number })));
      })
      .catch(() => setStaffError(true))
      .finally(() => setStaffLoading(false));
  }, [hospitalId]);

  useEffect(() => { if (hospitalId) loadWait(); else setWaitLoading(false); }, [hospitalId, loadWait]);
  useEffect(() => { loadStaff(); }, [loadStaff]);

  const doctorTotal = staffPerDept.reduce((n, d) => n + d.value, 0);
  const longest = waitTimes.length ? waitTimes.reduce((a, b) => (b.value > a.value ? b : a)) : null;

  const axis = { fontSize: 10, fill: 'var(--color-muted)' };

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosA.hospitalAdminReports', 'Hospital admin - reports')}
        title={t('hosA.reports', 'Reports')}
        lede={t('hosA.waitingTimeAndDoctorCoverage', 'Waiting time and doctor coverage by department, from the latest recorded figures.')}
        facts={[
          { label: t('hosA.departmentsWithWaitData', 'Departments with wait data'), value: waitLoading ? '-' : String(waitTimes.length) },
          { label: t('hosA.longestAverageWait', 'Longest average wait'), value: waitLoading ? '-' : longest ? `${longest.value} min - ${longest.dept}` : t('hosA.notRecorded', 'Not recorded') },
          { label: t('hosA.specialties', 'Specialties'), value: staffLoading ? '-' : String(staffPerDept.length) },
          { label: t('hosA.doctors', 'Doctors'), value: staffLoading ? '-' : String(doctorTotal) },
        ]}
      />

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="grid grid-cols-1 divide-y divide-rule lg:grid-cols-2 lg:divide-x lg:divide-y-0">
          <ChartBlock
            title={t('hosA.averageWaitByDepartmentMinutes', 'Average wait by department (minutes)')}
            loading={waitLoading}
            error={waitError}
            empty={waitTimes.length === 0}
            emptyText={t('hosA.noDepartmentWaitTimesAre', 'No department wait times are recorded yet.')}
            onRetry={loadWait}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={waitTimes} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid horizontal={false} stroke="var(--color-rule)" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={axis} />
                <YAxis type="category" dataKey="dept" axisLine={false} tickLine={false} width={90} tick={axis} />
                <Tooltip cursor={{ fill: 'var(--color-canvas)' }} />
                <Bar dataKey="value" name={t('hosA.minutesUnit', 'Minutes')} fill="var(--color-action)" radius={[0, 4, 4, 0]} barSize={12} />
              </BarChart>
            </ResponsiveContainer>
          </ChartBlock>

          <ChartBlock
            title={t('hosA.doctorsPerDepartment', 'Doctors per department')}
            loading={staffLoading}
            error={staffError}
            empty={staffPerDept.length === 0}
            emptyText={t('hosA.noDoctorsAreRecordedFor', 'No doctors are recorded for this hospital yet.')}
            onRetry={loadStaff}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={staffPerDept} layout="vertical" margin={{ left: 10, right: 16 }}>
                <CartesianGrid horizontal={false} stroke="var(--color-rule)" />
                <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} tick={axis} />
                <YAxis type="category" dataKey="dept" axisLine={false} tickLine={false} width={90} tick={axis} />
                <Tooltip cursor={{ fill: 'var(--color-canvas)' }} />
                <Bar dataKey="value" name={t('hosA.doctorsUnit', 'Doctors')} fill="var(--color-accent)" radius={[0, 4, 4, 0]} barSize={12} />
              </BarChart>
            </ResponsiveContainer>
          </ChartBlock>
        </div>

        <div className="border-t border-rule p-4">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosA.notRecorded', 'Not recorded')}</p>
          <ul className="mt-1.5 space-y-1">
            {MISSING.map((m) => (
              <li key={m.name} className="text-[14px] text-muted">
                <span className="font-semibold text-ink">{m.name}.</span> {m.why}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <ListFooter noun="reports" shown={2} total={2 + MISSING.length} />
    </div>
  );
}
