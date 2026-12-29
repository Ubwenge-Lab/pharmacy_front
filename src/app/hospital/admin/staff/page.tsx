// src/app/hospital/admin/staff/page.tsx

'use client';

import { useCallback, useMemo, useState } from 'react';
import { tr } from '@/lib/tr';
import { intlLocale } from '@/lib/tr';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { useHospitalId } from '@/lib/hospital';
import DataTable, { type Column } from '@/components/table/DataTable';
import SlideOver from '@/components/overlay/SlideOver';
import PageHeader from '@/components/shell/PageHeader';
import { btnGhost, field, ListFooter } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';
import { roleLabel, statusLabel } from '@/lib/statusLabels';
import { Button } from '@/components/ui';
import ResendSignInDetails from '@/components/hospital/ResendSignInDetails';
import AddStaffDialog from '@/components/hospital/AddStaffDialog';

/**
 * Staff management.
 *
 * Layout notes, after the first pass pushed its supporting cards off-screen:
 * the table is capped in height and scrolls inside itself, so the coverage and
 * onboarding cards stay above the fold at 900px. Only the rows scroll; the page
 * does not.
 *
 * Data notes: the roster is real. "On shift" and shift hours are not aggregated
 * anywhere in the API, so those read as unknown rather than invented.
 */

interface StaffMember {
  id: string;
  userId?: string;
  /** True while the person has not set their own password; their sign-in details can be resent. */
  hasTempPassword?: boolean;
  firstName?: string;
  lastName?: string;
  phone?: string | null;
  department?: string | null;
  status?: string;
  createdAt?: string;
  user?: { email?: string; role?: string };
}

const TONE: Record<string, string> = {
  ACTIVE: 'bg-wash text-action',
  INACTIVE: 'bg-canvas text-muted',
  SUSPENDED: 'bg-accent-wash text-alert',
};

const fullName = (person: StaffMember) => [person.firstName, person.lastName].filter(Boolean).join(' ') || tr('hosA.unnamed', 'Unnamed');
const initials = (person: StaffMember) =>
  `${(person.firstName ?? '?').charAt(0)}${(person.lastName ?? '?').charAt(0)}`.toUpperCase();

export default function StaffManagementPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState<string>('all');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const load = useCallback(async (signal: AbortSignal) => {
    const res = await api.get(`/hospitals/${hospitalId}/staff`, { signal });
    const payload = res.data;
    return { staff: (Array.isArray(payload) ? payload : (payload?.data ?? [])) as StaffMember[] };
  }, [hospitalId]);

  const { data, loading, error, refetch } = useFetch(load, []);
  const staff = data?.staff ?? [];

  const roles = useMemo(() => {
    const counts = new Map<string, number>();
    staff.forEach((person) => {
      const key = (person.user?.role ?? 'STAFF').toUpperCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return counts;
  }, [staff]);

  const departments = useMemo(() => {
    const map = new Map<string, StaffMember[]>();
    staff.forEach((person) => {
      const key = person.department ?? t('hosA.unassigned', 'Unassigned');
      map.set(key, [...(map.get(key) ?? []), person]);
    });
    return map;
  }, [staff]);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return staff
      .filter((person) => (role === 'all' ? true : (person.user?.role ?? '').toUpperCase() === role))
      .filter((person) => {
        if (!query) return true;
        return [fullName(person), person.user?.email, person.department]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));
      })
      .sort((a, b) => fullName(a).localeCompare(fullName(b)));
  }, [staff, role, search]);

  const active = staff.find((person) => person.id === activeId) ?? null;
  const activeCount = staff.filter((person) => (person.status ?? 'ACTIVE').toUpperCase() === 'ACTIVE').length;

  const columns: Column<StaffMember>[] = [
    {
      key: 'name',
      header: t('hosA.person', 'Person'),
      sortValue: (person) => fullName(person),
      cell: (person) => (
        <span className="flex items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-wash text-[12px] font-semibold text-action">
            {initials(person)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[14px] font-semibold text-ink">{fullName(person)}</span>
            <span className="block truncate text-[12px] text-muted">{person.user?.email ?? t('hosB.noEmail', 'No email')}</span>
          </span>
        </span>
      ),
    },
    {
      key: 'role',
      header: t('hosA.role', 'Role'),
      width: '108px',
      sortValue: (person) => person.user?.role ?? '',
      cell: (person) => <span className="text-[12px] text-muted">{roleLabel(t, person.user?.role, t('status.unknown', 'Unknown'))}</span>,
    },
    {
      key: 'department',
      header: t('hosA.department', 'Department'),
      width: '150px',
      sortValue: (person) => person.department ?? '',
      cell: (person) => <span className="text-[12px] text-muted">{person.department ?? t('hosA.unassigned', 'Unassigned')}</span>,
    },
    {
      key: 'phone',
      header: t('hosA.phone', 'Phone'),
      width: '140px',
      cell: (person) => <span className="text-[12px] tabular-nums text-muted">{person.phone ?? '—'}</span>,
    },
    {
      key: 'state',
      header: t('hosA.state', 'State'),
      width: '88px',
      numeric: true,
      sortValue: (person) => person.status ?? '',
      cell: (person) => {
        const status = (person.status ?? 'ACTIVE').toUpperCase();
        return (
          <span className={`inline-block rounded-full px-2 py-0.5 text-[12px] font-semibold ${TONE[status] ?? 'bg-canvas text-muted'}`}>
            {statusLabel(t, status)}
          </span>
        );
      },
    },
    {
      key: 'resend',
      header: t('staffResend.column'),
      width: '200px',
      cell: (person) =>
        person.hasTempPassword === true ? (
          // The row opens a side panel on click; this action must not.
          <span className="block" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
            <ResendSignInDetails staffId={person.id} />
          </span>
        ) : null,
    },
  ];

  if (error) {
    return (
      <div className="mx-auto max-w-6xl">
        <div role="alert" className="flex items-center justify-between gap-3 rounded-tile border border-rule bg-tile px-4 py-3 text-[14px] text-ink">
          {t('hosA.staffDidNotLoad', 'Staff did not load.')}
          <button onClick={refetch} className={btnGhost}>{t('hosA.tryAgain', 'Try again')}</button>
        </div>
      </div>
    );
  }

  const dash = (v: string) => (loading ? '-' : v);

  return (
    <div className="flex w-full gap-3">
      <div className="mx-auto min-w-0 max-w-6xl flex-1 space-y-3">
        <PageHeader
          eyebrow={t('hosA.hospitalAdminStaff', 'Hospital admin - staff')}
          title={t('hosA.staff', 'Staff')}
          lede={t('hosA.everyoneOnRecordForThis', 'Everyone on record for this hospital, by role and department.')}
          actions={<Button onClick={() => setAdding(true)}>{t('addStaff.open')}</Button>}
          facts={[
            { label: t('hosA.activeStaff', 'Active staff'), value: dash(String(activeCount)) },
            { label: t('hosA.inactive', 'Inactive'), value: dash(String(staff.length - activeCount)) },
            { label: t('hosA.departments', 'Departments'), value: dash(String(departments.size)) },
            { label: t('hosA.onShiftToday', 'On shift today'), value: 'Not recorded' },
          ]}
        />

        <div className="overflow-hidden rounded-tile border border-rule bg-tile">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-rule px-3 py-2">
            {[['all', `${t('syUsers.allRoles', 'All roles')} ${staff.length}`] as const, ...Array.from(roles.entries()).map(([key, count]) => [key, `${roleLabel(t, key, key.charAt(0) + key.slice(1).toLowerCase())} ${count}`] as const)].map(
              ([key, text]) => (
                <button
                  key={key}
                  onClick={() => setRole(key)}
                  className={`min-h-[44px] rounded-full border px-3 text-[12px] sm:min-h-0 sm:px-2.5 sm:py-1 ${
                    role === key ? 'border-transparent bg-wash font-semibold text-action' : 'border-rule text-muted hover:text-ink'
                  }`}
                >
                  {text}
                </button>
              ),
            )}
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('hosA.searchNameEmailOrDepartment', 'Search name, email or department')}
              aria-label={t('hosA.searchStaff', 'Search staff')}
              className={`${field} !mt-0 sm:ml-auto sm:!w-[240px]`}
            />
          </div>

          <div className="overflow-x-auto">
            <DataTable
              columns={columns}
              rows={visible}
              rowKey={(person) => person.id}
              loading={loading}
              onRowClick={(person) => setActiveId(person.id)}
              activeKey={activeId ?? undefined}
              emptyTitle={t('hosA.noStaffMatch', 'No staff match.')}
              emptyBody={t('hosA.clearTheSearchOrThe', 'Clear the search or the role filter to see the whole roster.')}
              footer={<ListFooter noun="staff" shown={visible.length} total={staff.length} />}
            />
          </div>

          <div className="border-t border-rule p-4">
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosA.assignedByDepartment', 'Assigned by department')}</p>
            {departments.size === 0 ? (
              <p className="mt-1.5 text-[12px] text-muted">{t('hosA.noDepartmentsRecorded', 'No departments recorded.')}</p>
            ) : (
              <div className="mt-1.5 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
                {Array.from(departments.entries()).map(([department, people]) => (
                  <div key={department} className="flex items-baseline justify-between gap-2 border-t border-rule py-1.5">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">{department}</p>
                      <p className="truncate text-[12px] text-muted">{people.map(fullName).join(', ')}</p>
                    </div>
                    <span className="shrink-0 text-[12px] tabular-nums text-muted">{people.length}</span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-2 text-[12px] leading-snug text-muted">
              {t('hosA.shiftHoursAreNotStored', 'Shift hours are not stored per staff member, so this lists who is assigned, not who is on the floor.')}
            </p>
          </div>
        </div>
      </div>

      <AddStaffDialog open={adding} onClose={() => setAdding(false)} onCreated={refetch} />

      {active && (
        <SlideOver
          open
          onClose={() => setActiveId(null)}
          label={t('hosA.staffRecord', 'Staff record')}
          title={fullName(active)}
          subtitle={active.user?.email ?? undefined}
          footer={
            <div className="flex flex-col gap-2">
              <Link
                href="/hospital/admin/schedule"
                className={btnGhost}
              >
                {t('hosA.viewShiftSchedule', 'View shift schedule')}
              </Link>
            </div>
          }
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-wash text-[12px] font-semibold text-action">
                {initials(active)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-ink">{fullName(active)}</p>
                <p className="truncate text-[12px] text-muted">{active.user?.email ?? t('hosB.noEmail', 'No email')}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-rule pt-3">
              <Field label={t('hosA.role', 'Role')} value={roleLabel(t, active.user?.role, t('status.unknown', 'Unknown'))} />
              <Field label={t('hosA.state', 'State')} value={statusLabel(t, active.status ?? 'ACTIVE')} />
              <Field label={t('hosA.department', 'Department')} value={active.department ?? t('hosA.unassigned', 'Unassigned')} />
              <Field label={t('hosA.phone', 'Phone')} value={active.phone ?? '—'} />
            </div>

            <div className="border-t border-rule pt-3">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosA.onRecordSince', 'On record since')}</p>
              <p className="mt-1 text-[14px] text-ink">
                {active.createdAt ? new Date(active.createdAt).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
              </p>
            </div>

            <div className="border-t border-rule pt-3">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('hosA.todaySShift', 'Today\'s shift')}</p>
              <p className="mt-1 text-[14px] text-muted">{t('hosA.notRecordedForThisPerson', 'Not recorded for this person.')}</p>
            </div>

            <p className="border-t border-rule pt-3 text-[12px] leading-relaxed text-muted">
              {t('hosA.staffReadOnlyNote', 'Role and department changes are not available here yet.')}
            </p>
          </div>
        </SlideOver>
      )}
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</p>
      <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">{value}</p>
    </div>
  );
}
