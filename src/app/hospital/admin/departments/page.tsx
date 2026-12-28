'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useHospitalId } from '@/lib/hospital';
import api from '@/lib/api';
import axios from 'axios';
import { Button, Dialog } from '@/components/ui';
import { notifyError } from '@/lib/notify';
import PageHeader from '@/components/shell/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Pill, btnGhost, btnPrimary, field, label, ListFooter } from '@/components/hospital/portalKit';
import AddDepartmentDrawer from '@/components/hospital/AddDepartmentDrawer';
import { useTranslation } from 'react-i18next';

interface Employee { id: string; name: string; department: string; phone: string; available: boolean; }
interface Department { id: string; name: string; doctorCount: number; nurseCount: number; status: string; head: string | null; }

export default function HospitalAdminDepartmentsPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();

  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('All');
  const [availability, setAvailability] = useState('All');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [target, setTarget] = useState<Employee | null>(null);
  const [removing, setRemoving] = useState(false);
  const [outcome, setOutcome] = useState<{ name: string; cancelled: number; notified: number } | { name: string; gone: true } | null>(null);

  const load = useCallback(() => {
    if (!hospitalId) { setLoading(false); return; }
    setLoading(true);
    Promise.all([
      api.get(`/hospitals/${hospitalId}/doctors`),
      api.get(`/hospitals/${hospitalId}/departments`),
    ])
      .then(([doctorsRes, departmentsRes]) => {
        const doctors: any[] = Array.isArray(doctorsRes.data) ? doctorsRes.data : [];
        setEmployees(doctors.map((doc) => ({
          id: String(doc.id ?? ''),
          name: doc.user?.hospitalStaff
            ? `${doc.user.hospitalStaff.firstName} ${doc.user.hospitalStaff.lastName}`.trim()
            : (doc.user?.email ?? t('hosA.unknown', 'Unknown')),
          department: doc.specialization ?? t('hosA.general', 'General'),
          phone: doc.user?.hospitalStaff?.phone ?? '',
          available: !!doc.isAvailable,
        })));
        const deps: Department[] = Array.isArray(departmentsRes.data) ? departmentsRes.data : [];
        setDepartments(deps);
        setError(false);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [hospitalId]);

  useEffect(() => { load(); }, [load]);

  // The result sits at the top of the page; on a phone the admin has scrolled down to the row, so bring it into view.
  const outcomeRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (outcome) outcomeRef.current?.scrollIntoView?.({ block: 'start' });
  }, [outcome]);

  // DELETE /doctors/:id is a soft off-boarding: future visits are cancelled and the patients told,
  // medical records stay, and the doctor can no longer sign in. 404 = already gone, 409 = not allowed right now.
  const removeDoctor = async () => {
    if (!target) return;
    setRemoving(true);
    try {
      const res = await api.delete(`/doctors/${target.id}`);
      const cancelled = Number(res?.data?.cancelledAppointments ?? 0) || 0;
      const notified = Number(res?.data?.patientsNotified ?? 0) || 0;
      setOutcome({ name: target.name, cancelled, notified });
      setTarget(null);
      load();
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      if (status === 404) {
        setOutcome({ name: target.name, gone: true });
        setTarget(null);
        load();
      } else if (status === 409) {
        notifyError(err, t('hosA.removeDoctorConflict', 'This doctor cannot be removed right now. Refresh the list and try again.'), 'remove-doctor');
        setTarget(null);
        load();
      } else {
        notifyError(err, t('hosA.removeDoctorFailed', 'The doctor could not be removed. Try again.'), 'remove-doctor');
      }
    } finally {
      setRemoving(false);
    }
  };

  const departmentNames = useMemo(() => ['All', ...[...new Set(employees.map((e) => e.department))].sort()], [employees]);

  const filtered = employees.filter((e) => {
    if (search.trim() && !e.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    if (dept !== 'All' && e.department !== dept) return false;
    if (availability === 'Available' && !e.available) return false;
    if (availability === 'Unavailable' && e.available) return false;
    return true;
  });

  const columns: Column<Employee>[] = [
    { key: 'name', header: t('hosA.name', 'Name'), sortValue: (e) => e.name, cell: (e) => <span className="block truncate text-[14px] font-semibold text-ink">{e.name}</span> },
    { key: 'department', header: t('hosA.department', 'Department'), sortValue: (e) => e.department, cell: (e) => <span className="text-muted">{e.department}</span> },
    { key: 'phone', header: t('hosA.phone', 'Phone'), cell: (e) => <span className="tabular-nums text-muted">{e.phone || t('hosA.notRecorded', 'Not recorded')}</span> },
    { key: 'availability', header: t('hosA.availability', 'Availability'), width: '120px', sortValue: (e) => (e.available ? 1 : 0), cell: (e) => <Pill tone={e.available ? 'action' : 'muted'}>{e.available ? t('hosA.available', 'Available') : t('hosA.unavailable', 'Unavailable')}</Pill> },
    {
      key: 'actions',
      header: t('hosA.actions', 'Actions'),
      width: '110px',
      cell: (e) => (
        <Button
          size="sm"
          variant="danger"
          disabled={!e.id}
          onClick={() => setTarget(e)}
          aria-label={t('hosA.removeDoctorNamed', { defaultValue: 'Remove {{name}}', name: e.name })}
        >
          {t('hosA.removeDoctor', 'Remove')}
        </Button>
      ),
    },
  ];

  const availableCount = employees.filter((e) => e.available).length;

  const deptColumns: Column<Department>[] = [
    {
      key: 'name',
      header: t('hosA.department', 'Department'),
      sortValue: (d) => d.name,
      cell: (d) => (
        <span className="block min-w-0">
          <span className="block truncate text-[14px] font-semibold text-ink">{d.name}</span>
          <span className="block truncate text-[12px] text-muted">{d.head ? t('hosA.headHead', { defaultValue: 'Head: {{head}}', head: d.head }) : t('hosA.noHeadAssigned', 'No head assigned')}</span>
        </span>
      ),
    },
    { key: 'doctors', header: t('hosA.doctors', 'Doctors'), numeric: true, width: '90px', sortValue: (d) => d.doctorCount, cell: (d) => <span className="tabular-nums text-ink">{d.doctorCount}</span> },
    { key: 'nurses', header: t('hosA.nurses', 'Nurses'), numeric: true, width: '90px', sortValue: (d) => d.nurseCount, cell: (d) => <span className="tabular-nums text-ink">{d.nurseCount}</span> },
    {
      key: 'status',
      header: t('hosA.status', 'Status'),
      width: '110px',
      sortValue: (d) => d.status,
      cell: (d) => (
        <Pill tone={d.status === 'ACTIVE' ? 'action' : 'muted'}>
          {d.status === 'ACTIVE' ? t('hosA.active', 'Active') : t('hosA.inactive', 'Inactive')}
        </Pill>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow={t('hosA.hospitalAdminDepartments', 'Hospital admin - departments')}
        title={t('hosA.departments', 'Departments')}
        lede={t('hosA.doctorsGroupedByDepartmentWith', 'Doctors grouped by department, with who is available now.')}
        actions={<button onClick={() => setAddOpen(true)} className={btnPrimary}>{t('hosA.addDepartment', '+ Add department')}</button>}
        facts={[
          { label: t('hosA.departments', 'Departments'), value: loading ? '-' : String(departments.length) },
          { label: t('hosA.doctors', 'Doctors'), value: loading ? '-' : String(employees.length) },
          { label: t('hosA.available', 'Available'), value: loading ? '-' : String(availableCount) },
          { label: t('hosA.unavailable', 'Unavailable'), value: loading ? '-' : String(employees.length - availableCount) },
        ]}
      />

      {outcome && (
        <div ref={outcomeRef} role="status" className="scroll-mt-20 flex items-start justify-between gap-3 rounded-tile border border-rule border-l-[3px] border-l-brass bg-tile px-4 py-3 text-[14px] text-ink">
          <p>
            {'gone' in outcome
              ? t('hosA.removeDoctorAlreadyGone', { defaultValue: '{{name}} was already removed. The list is up to date.', name: outcome.name })
              : (
                <>
                  <span className="font-semibold">{t('hosA.removeDoctorDone', { defaultValue: '{{name}} was removed.', name: outcome.name })}</span>{' '}
                  {t('hosA.removeDoctorCounts', {
                    defaultValue: '{{cancelled}}, {{notified}}.',
                    cancelled: t('hosA.removedCancelled', { count: outcome.cancelled, defaultValue: '{{count}} appointments cancelled' }),
                    notified: t('hosA.removedNotified', { count: outcome.notified, defaultValue: '{{count}} patients notified' }),
                  })}
                </>
              )}
          </p>
          <button type="button" onClick={() => setOutcome(null)} className="min-h-11 shrink-0 px-2 text-[14px] font-semibold text-action underline-offset-2 hover:underline">
            {t('hosA.dismiss', 'Dismiss')}
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-tile border border-rule bg-tile px-4 py-3 text-[14px] text-ink">
          {t('hosA.departmentsDidNotLoad', 'Departments did not load.')}
          <button onClick={load} className={btnGhost}>{t('hosA.tryAgain', 'Try again')}</button>
        </div>
      )}

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex items-center justify-between border-b border-rule px-4 py-2">
          <h2 className="font-display text-[15px] leading-tight tracking-[-0.01em] text-ink">{t('hosA.departments', 'Departments')}</h2>
          <span className="text-[12px] tabular-nums text-muted">{t('hosA.lengthListed', { defaultValue: '{{length}} listed', length: departments.length })}</span>
        </div>
        <div className="overflow-x-auto">
          <DataTable
            columns={deptColumns}
            rows={departments}
            rowKey={(d) => d.id}
            loading={loading}
            emptyTitle={t('hosA.noDepartmentsYet', 'No departments yet.')}
            emptyBody={t('hosA.addTheFirstOneWith', 'Add the first one with the button above. A doctor\'s specialization also shows up here once the doctor is added under Staff.')}
            footer={<ListFooter noun="departments" shown={departments.length} total={departments.length} />}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex items-center justify-between border-b border-rule px-4 py-2">
          <h2 className="font-display text-[15px] leading-tight tracking-[-0.01em] text-ink">{t('hosA.doctorsByDepartment', 'Doctors by department')}</h2>
          <span className="text-[12px] tabular-nums text-muted">{t('hosA.lengthDoctors', { defaultValue: '{{length}} doctors', length: employees.length })}</span>
        </div>
        <div className="grid grid-cols-1 gap-3 border-b border-rule p-4 sm:grid-cols-3">
          <div>
            <label htmlFor="dept-search" className={label}>{t('hosA.search', 'Search')}</label>
            <input id="dept-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('hosA.doctorName', 'Doctor name')} className={field} />
          </div>
          <div>
            <label htmlFor="dept-select" className={label}>{t('hosA.department', 'Department')}</label>
            <select id="dept-select" value={dept} onChange={(e) => setDept(e.target.value)} className={field}>
              {departmentNames.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="dept-avail" className={label}>{t('hosA.availability', 'Availability')}</label>
            <select id="dept-avail" value={availability} onChange={(e) => setAvailability(e.target.value)} className={field}>
              <option value="All">{t('hosA.all', 'All')}</option>
              <option value="Available">{t('hosA.available', 'Available')}</option>
              <option value="Unavailable">{t('hosA.unavailable', 'Unavailable')}</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <DataTable
            columns={columns}
            rows={filtered}
            rowKey={(e) => e.id || `${e.name}-${e.department}-${e.phone}`}
            loading={loading}
            emptyTitle={t('hosA.noDoctorsRecordedForThis', 'No doctors recorded for this hospital.')}
            emptyBody={t('hosA.doctorsAppearHereOnceThey', 'Doctors appear here once they are added under Staff.')}
            footer={<ListFooter noun="doctors" shown={filtered.length} total={employees.length} />}
          />
        </div>
      </div>

      <Dialog
        open={!!target}
        onClose={() => !removing && setTarget(null)}
        title={t('hosA.removeDoctorTitle', { defaultValue: 'Remove {{name}}?', name: target?.name ?? '' })}
        description={t('hosA.removeDoctorLead', 'This takes the doctor off your hospital. Here is what will happen:')}
        footer={
          <>
            <Button variant="secondary" disabled={removing} onClick={() => setTarget(null)}>{t('hosA.keepDoctor', 'Keep doctor')}</Button>
            <Button variant="danger" loading={removing} onClick={() => void removeDoctor()}>{t('hosA.removeDoctorConfirm', 'Remove doctor')}</Button>
          </>
        }
      >
        <ul className="list-disc space-y-1.5 pl-5 text-[14px] text-ink">
          <li>{t('hosA.removeDoctorFuture', 'Future appointments are cancelled and the patients are told.')}</li>
          <li>{t('hosA.removeDoctorRecords', 'Medical records are kept.')}</li>
          <li>{t('hosA.removeDoctorSignIn', 'The doctor can no longer sign in.')}</li>
          <li>{t('hosA.removeDoctorPaid', 'If a cancelled visit was already paid, you get a notice to review it.')}</li>
        </ul>
      </Dialog>

      <AddDepartmentDrawer
        open={addOpen}
        hospitalId={hospitalId}
        onClose={() => setAddOpen(false)}
        onSaved={load}
      />
    </div>
  );
}
