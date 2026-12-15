'use client';

import { useCallback, useEffect, useState } from 'react';
import api from '@/lib/api';
import { useHospitalId } from '@/lib/hospital';
import { notifyError, notifySuccess } from '@/lib/notify';
import {
  buildHospitalProfilePayload, validateAnnouncement, validateFee,
} from '@/lib/hospitalPortal';
import PageHeader from '@/components/shell/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';
import { Drawer, Panel, Tabs } from '@/components/ui';
import { Pill, btnGhost, btnPrimary, field, label, ListFooter } from '@/components/hospital/portalKit';

interface Fee { id: string; service: string; price: number; status: string }
interface Announcement { id: string; title: string; type: string; message?: string; createdAt?: string; date?: string }
interface Department { id: string; name: string; doctorCount: number; nurseCount: number; status: string; head: string | null }

type Tab = 'general' | 'fees' | 'announcements' | 'departments';
const ANNOUNCEMENT_TYPES = ['General', 'Urgent', 'Formal'];

const formatDate = (a: Announcement) =>
  a.date ?? (a.createdAt ? new Date(a.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

export default function HospitalAdminSettingsPage() {
  const hospitalId = useHospitalId();
  const [tab, setTab] = useState<Tab>('general');

  const [profile, setProfile] = useState({ hospitalName: '', address: '', phone: '' });
  const [loadedProfile, setLoadedProfile] = useState('');
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileError, setProfileError] = useState(false);
  const [saving, setSaving] = useState(false);

  const [fees, setFees] = useState<Fee[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [listsLoading, setListsLoading] = useState(true);

  const [feeOpen, setFeeOpen] = useState(false);
  const [feeForm, setFeeForm] = useState({ service: '', price: '' });
  const [annOpen, setAnnOpen] = useState(false);
  const [annForm, setAnnForm] = useState({ title: '', type: 'General', message: '' });
  const [busy, setBusy] = useState(false);

  const loadLists = useCallback(() => {
    if (!hospitalId) return;
    Promise.allSettled([
      api.get(`/hospitals/${hospitalId}/fees`),
      api.get(`/hospitals/${hospitalId}/announcements`),
      api.get(`/hospitals/${hospitalId}/departments`),
    ]).then(([f, a, d]) => {
      setFees(f.status === 'fulfilled' && Array.isArray(f.value.data) ? f.value.data : []);
      setAnnouncements(a.status === 'fulfilled' && Array.isArray(a.value.data) ? a.value.data : []);
      setDepartments(d.status === 'fulfilled' && Array.isArray(d.value.data) ? d.value.data : []);
      setListsLoading(false);
    });
  }, [hospitalId]);

  useEffect(() => {
    if (!hospitalId) { setProfileLoading(false); setListsLoading(false); return; }
    api.get(`/hospitals/${hospitalId}`)
      .then((res) => {
        const h = res.data ?? {};
        const next = { hospitalName: h.name ?? '', address: h.address ?? '', phone: h.phone ?? '' };
        setProfile(next);
        setLoadedProfile(JSON.stringify(next));
      })
      .catch(() => setProfileError(true))
      .finally(() => setProfileLoading(false));
    loadLists();
  }, [hospitalId, loadLists]);

  const dirty = JSON.stringify(profile) !== loadedProfile;

  async function saveProfile() {
    if (!hospitalId) return;
    if (!profile.hospitalName.trim()) { notifyError(new Error('name'), 'The hospital needs a name.'); return; }
    setSaving(true);
    try {
      await api.patch(`/hospitals/${hospitalId}`, buildHospitalProfilePayload(profile));
      setLoadedProfile(JSON.stringify(profile));
      notifySuccess('Hospital details saved');
    } catch (err) {
      notifyError(err, 'Hospital details could not be saved');
    } finally {
      setSaving(false);
    }
  }

  async function addFee() {
    const problem = validateFee(feeForm.service, feeForm.price);
    if (problem) { notifyError(new Error(problem), problem); return; }
    setBusy(true);
    try {
      await api.post(`/hospitals/${hospitalId}/fees`, { service: feeForm.service.trim(), price: Number(feeForm.price), status: 'Active' });
      notifySuccess(`${feeForm.service.trim()} added to the fee list`);
      setFeeForm({ service: '', price: '' });
      setFeeOpen(false);
      loadLists();
    } catch (err) {
      notifyError(err, 'The service could not be added');
    } finally {
      setBusy(false);
    }
  }

  async function addAnnouncement() {
    const problem = validateAnnouncement(annForm.title, annForm.message);
    if (problem) { notifyError(new Error(problem), problem); return; }
    setBusy(true);
    try {
      await api.post(`/hospitals/${hospitalId}/announcements`, {
        title: annForm.title.trim(),
        type: annForm.type,
        message: annForm.message.trim() || undefined,
      });
      notifySuccess('Announcement published');
      setAnnForm({ title: '', type: 'General', message: '' });
      setAnnOpen(false);
      loadLists();
    } catch (err) {
      notifyError(err, 'The announcement could not be published');
    } finally {
      setBusy(false);
    }
  }

  const feeColumns: Column<Fee>[] = [
    { key: 'service', header: 'Service', sortValue: (f) => f.service, cell: (f) => <span className="font-semibold text-ink">{f.service}</span> },
    { key: 'price', header: 'Price (RWF)', width: '120px', numeric: true, sortValue: (f) => Number(f.price), cell: (f) => <span className="tabular-nums text-ink">{Number(f.price).toLocaleString()}</span> },
    { key: 'status', header: 'Status', width: '90px', cell: (f) => <Pill tone={f.status === 'Active' ? 'action' : 'muted'}>{f.status}</Pill> },
  ];
  const deptColumns: Column<Department>[] = [
    { key: 'name', header: 'Department', cell: (d) => <span className="font-semibold text-ink">{d.name}</span> },
    { key: 'head', header: 'Head', cell: (d) => <span className="text-muted">{d.head ?? 'Not assigned'}</span> },
    { key: 'doctors', header: 'Doctors', width: '80px', numeric: true, cell: (d) => d.doctorCount },
    { key: 'nurses', header: 'Nurses', width: '80px', numeric: true, cell: (d) => d.nurseCount },
    { key: 'status', header: 'Status', width: '90px', cell: (d) => <Pill tone={d.status === 'ACTIVE' ? 'action' : 'muted'}>{d.status === 'ACTIVE' ? 'Active' : 'No doctors'}</Pill> },
  ];

  const tableShell = (children: React.ReactNode) => (
    <div className="overflow-hidden rounded-tile border border-rule bg-tile"><div className="overflow-x-auto">{children}</div></div>
  );

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PageHeader
        eyebrow="Hospital admin - settings"
        title="Settings"
        lede="Your public details, what you charge, what staff are told, and how departments are made up."
        facts={[
          { label: 'Hospital', value: profile.hospitalName || 'Not recorded' },
          { label: 'Services priced', value: listsLoading ? '-' : String(fees.length) },
          { label: 'Announcements', value: listsLoading ? '-' : String(announcements.length) },
          { label: 'Departments', value: listsLoading ? '-' : String(departments.length) },
        ]}
      />

      {profileError && (
        <div role="alert" className="rounded-tile border border-rule bg-tile px-4 py-3 text-[11.5px] text-accent">
          The hospital profile did not load. Check your connection and refresh.
        </div>
      )}

      <Tabs
        items={[
          { id: 'general', label: 'General' },
          { id: 'fees', label: 'Fees' },
          { id: 'announcements', label: 'Announcements' },
          { id: 'departments', label: 'Departments' },
        ]}
        value={tab}
        onChange={(id) => setTab(id as Tab)}
      />

      {tab === 'general' && (
        <Panel className="p-4">
          {profileLoading ? (
            <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-9 animate-pulse rounded-control bg-canvas" />)}</div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="hs-name" className={label}>Hospital name</label>
                <input id="hs-name" value={profile.hospitalName} onChange={(e) => setProfile({ ...profile, hospitalName: e.target.value })} className={field} />
              </div>
              <div>
                <label htmlFor="hs-phone" className={label}>Phone number</label>
                <input id="hs-phone" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} className={field} />
              </div>
              <div>
                <label htmlFor="hs-addr" className={label}>Address</label>
                <input id="hs-addr" value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className={field} />
              </div>
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3">
            <p className="text-[10px] text-muted">The sign-in email belongs to your account and is changed from your profile, not here.</p>
            <button onClick={saveProfile} disabled={saving || profileLoading || !dirty} className={btnPrimary}>
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        </Panel>
      )}

      {tab === 'fees' && (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-muted">What the hospital charges for each service.</p>
            <button onClick={() => setFeeOpen(true)} className={btnPrimary}>+ Add service</button>
          </div>
          {tableShell(
            <DataTable
              columns={feeColumns}
              rows={fees}
              rowKey={(f) => f.id}
              loading={listsLoading}
              emptyTitle="No fees configured yet."
              emptyBody="Add the first service and its price."
              footer={<ListFooter noun="services" shown={fees.length} total={fees.length} />}
            />,
          )}
        </>
      )}

      {tab === 'announcements' && (
        <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-muted">Notices every staff member sees.</p>
            <button onClick={() => setAnnOpen(true)} className={btnPrimary}>+ New announcement</button>
          </div>
          <Panel className="overflow-hidden p-0">
            {listsLoading ? (
              <div className="p-4"><div className="h-9 animate-pulse rounded-control bg-canvas" /></div>
            ) : announcements.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-[12.5px] font-semibold text-ink">No announcements yet.</p>
                <p className="mt-1 text-[11px] text-muted">Publish one and staff will see it on their dashboards.</p>
              </div>
            ) : (
              <ul className="divide-y divide-rule">
                {announcements.map((a) => (
                  <li key={a.id} className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill tone={a.type === 'Urgent' ? 'accent' : a.type === 'Formal' ? 'amber' : 'muted'}>{a.type}</Pill>
                      <p className="text-[12px] font-semibold text-ink">{a.title}</p>
                      <span className="ml-auto text-[10px] text-muted">{formatDate(a)}</span>
                    </div>
                    {a.message && <p className="mt-1 text-[11px] leading-relaxed text-muted">{a.message}</p>}
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-rule px-4 py-2"><ListFooter noun="announcements" shown={announcements.length} total={announcements.length} /></div>
          </Panel>
        </>
      )}

      {tab === 'departments' && (
        <>
          <p className="text-[11px] text-muted">Departments follow your doctors&apos; specialties. There is no separate department record to add; register a doctor with a specialty and the department appears.</p>
          {tableShell(
            <DataTable
              columns={deptColumns}
              rows={departments}
              rowKey={(d) => d.id}
              loading={listsLoading}
              emptyTitle="No departments yet."
              emptyBody="They appear once doctors are registered."
              footer={<ListFooter noun="departments" shown={departments.length} total={departments.length} />}
            />,
          )}
        </>
      )}

      <Drawer
        open={feeOpen}
        onClose={() => setFeeOpen(false)}
        title="Add a service"
        subtitle="It is priced in RWF and appears on invoices."
        footer={
          <div className="flex gap-2">
            <button onClick={() => setFeeOpen(false)} className={`${btnGhost} flex-1`}>Cancel</button>
            <button onClick={addFee} disabled={busy} className={`${btnPrimary} flex-1`}>{busy ? 'Adding...' : 'Add service'}</button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="fee-service" className={label}>Service</label>
            <input id="fee-service" maxLength={200} value={feeForm.service} onChange={(e) => setFeeForm({ ...feeForm, service: e.target.value })} placeholder="e.g. General consultation" className={field} />
          </div>
          <div>
            <label htmlFor="fee-price" className={label}>Price (RWF)</label>
            <input id="fee-price" inputMode="decimal" value={feeForm.price} onChange={(e) => setFeeForm({ ...feeForm, price: e.target.value.replace(/[^0-9.]/g, '') })} placeholder="5000" className={field} />
          </div>
        </div>
      </Drawer>

      <Drawer
        open={annOpen}
        onClose={() => setAnnOpen(false)}
        title="New announcement"
        subtitle="Visible to doctors, nurses and reception."
        footer={
          <div className="flex gap-2">
            <button onClick={() => setAnnOpen(false)} className={`${btnGhost} flex-1`}>Cancel</button>
            <button onClick={addAnnouncement} disabled={busy} className={`${btnPrimary} flex-1`}>{busy ? 'Publishing...' : 'Publish'}</button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <div>
            <label htmlFor="ann-title" className={label}>Title</label>
            <input id="ann-title" maxLength={200} value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} className={field} />
          </div>
          <div>
            <label htmlFor="ann-type" className={label}>Type</label>
            <select id="ann-type" value={annForm.type} onChange={(e) => setAnnForm({ ...annForm, type: e.target.value })} className={field}>
              {ANNOUNCEMENT_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="ann-msg" className={label}>Message (optional)</label>
            <textarea id="ann-msg" rows={4} maxLength={5000} value={annForm.message} onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })} className={`${field} resize-none`} />
          </div>
        </div>
      </Drawer>
    </div>
  );
}
