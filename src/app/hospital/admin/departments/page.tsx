'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useHospitalId } from '@/lib/hospital';
import api from '@/lib/api';
import PageHeader from '@/components/shell/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Pill, btnGhost, btnPrimary, field, label, ListFooter } from '@/components/hospital/portalKit';
import AddDepartmentDrawer from '@/components/hospital/AddDepartmentDrawer';

interface Employee { name: string; department: string; phone: string; available: boolean; }
interface Department { id: string; name: string; doctorCount: number; nurseCount: number; status: string; head: string | null; }

export default function HospitalAdminDepartmentsPage() {
  const hospitalId = useHospitalId();

  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('All');
  const [availability, setAvailability] = useState('All');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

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
          name: doc.user?.hospitalStaff
            ? `${doc.user.hospitalStaff.firstName} ${doc.user.hospitalStaff.lastName}`.trim()
            : (doc.user?.email ?? 'Unknown'),
          department: doc.specialization ?? 'General',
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

  const departmentNames = useMemo(() => ['All', ...[...new Set(employees.map((e) => e.department))].sort()], [employees]);

  const filtered = employees.filter((e) => {
    if (search.trim() && !e.name.toLowerCase().includes(search.trim().toLowerCase())) return false;
    if (dept !== 'All' && e.department !== dept) return false;
    if (availability === 'Available' && !e.available) return false;
    if (availability === 'Unavailable' && e.available) return false;
    return true;
  });

  const columns: Column<Employee>[] = [
    { key: 'name', header: 'Name', sortValue: (e) => e.name, cell: (e) => <span className="block truncate text-[11.5px] font-semibold text-ink">{e.name}</span> },
    { key: 'department', header: 'Department', sortValue: (e) => e.department, cell: (e) => <span className="text-muted">{e.department}</span> },
    { key: 'phone', header: 'Phone', cell: (e) => <span className="tabular-nums text-muted">{e.phone || 'Not recorded'}</span> },
    { key: 'availability', header: 'Availability', width: '120px', sortValue: (e) => (e.available ? 1 : 0), cell: (e) => <Pill tone={e.available ? 'action' : 'muted'}>{e.available ? 'Available' : 'Unavailable'}</Pill> },
  ];

  const availableCount = employees.filter((e) => e.available).length;

  const deptColumns: Column<Department>[] = [
    {
      key: 'name',
      header: 'Department',
      sortValue: (d) => d.name,
      cell: (d) => (
        <span className="block min-w-0">
          <span className="block truncate text-[11.5px] font-semibold text-ink">{d.name}</span>
          <span className="block truncate text-[10px] text-muted">{d.head ? `Head: ${d.head}` : 'No head assigned'}</span>
        </span>
      ),
    },
    { key: 'doctors', header: 'Doctors', numeric: true, width: '90px', sortValue: (d) => d.doctorCount, cell: (d) => <span className="tabular-nums text-ink">{d.doctorCount}</span> },
    { key: 'nurses', header: 'Nurses', numeric: true, width: '90px', sortValue: (d) => d.nurseCount, cell: (d) => <span className="tabular-nums text-ink">{d.nurseCount}</span> },
    {
      key: 'status',
      header: 'Status',
      width: '110px',
      sortValue: (d) => d.status,
      cell: (d) => (
        <Pill tone={d.status === 'ACTIVE' ? 'action' : 'muted'}>
          {d.status === 'ACTIVE' ? 'Active' : 'Inactive'}
        </Pill>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-3">
      <PageHeader
        eyebrow="Hospital admin - departments"
        title="Departments"
        lede="Doctors grouped by department, with who is available now."
        actions={<button onClick={() => setAddOpen(true)} className={btnPrimary}>+ Add department</button>}
        facts={[
          { label: 'Departments', value: loading ? '-' : String(departments.length) },
          { label: 'Doctors', value: loading ? '-' : String(employees.length) },
          { label: 'Available', value: loading ? '-' : String(availableCount) },
          { label: 'Unavailable', value: loading ? '-' : String(employees.length - availableCount) },
        ]}
      />

      {error && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-tile border border-rule bg-tile px-4 py-3 text-[11.5px] text-ink">
          Departments did not load.
          <button onClick={load} className={btnGhost}>Try again</button>
        </div>
      )}

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex items-center justify-between border-b border-rule px-4 py-2">
          <h2 className="font-display text-[15px] leading-tight tracking-[-0.01em] text-ink">Departments</h2>
          <span className="text-[10px] tabular-nums text-muted">{departments.length} listed</span>
        </div>
        <div className="overflow-x-auto">
          <DataTable
            columns={deptColumns}
            rows={departments}
            rowKey={(d) => d.id}
            loading={loading}
            emptyTitle="No departments yet."
            emptyBody="Add the first one with the button above. A doctor's specialization also shows up here once the doctor is added under Staff."
            footer={<ListFooter noun="departments" shown={departments.length} total={departments.length} />}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <div className="flex items-center justify-between border-b border-rule px-4 py-2">
          <h2 className="font-display text-[15px] leading-tight tracking-[-0.01em] text-ink">Doctors by department</h2>
          <span className="text-[10px] tabular-nums text-muted">{employees.length} doctors</span>
        </div>
        <div className="grid grid-cols-1 gap-3 border-b border-rule p-4 sm:grid-cols-3">
          <div>
            <label htmlFor="dept-search" className={label}>Search</label>
            <input id="dept-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Doctor name" className={field} />
          </div>
          <div>
            <label htmlFor="dept-select" className={label}>Department</label>
            <select id="dept-select" value={dept} onChange={(e) => setDept(e.target.value)} className={field}>
              {departmentNames.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="dept-avail" className={label}>Availability</label>
            <select id="dept-avail" value={availability} onChange={(e) => setAvailability(e.target.value)} className={field}>
              <option value="All">All</option>
              <option value="Available">Available</option>
              <option value="Unavailable">Unavailable</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <DataTable
            columns={columns}
            rows={filtered}
            rowKey={(e) => `${e.name}-${e.department}-${e.phone}`}
            loading={loading}
            emptyTitle="No doctors recorded for this hospital."
            emptyBody="Doctors appear here once they are added under Staff."
            footer={<ListFooter noun="doctors" shown={filtered.length} total={employees.length} />}
          />
        </div>
      </div>

      <AddDepartmentDrawer
        open={addOpen}
        hospitalId={hospitalId}
        onClose={() => setAddOpen(false)}
        onSaved={load}
      />
    </div>
  );
}
