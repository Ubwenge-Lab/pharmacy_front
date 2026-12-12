'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api, { unwrapData } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { getErrorMessage } from '@/lib/errorHandler';
import { Button, Dialog, EmptyState, Field, Input, Panel, PanelHeader, Table, Tag, Td, Th, Tr } from '@/components/ui';
import { BuildingStorefrontIcon, PlusIcon } from '@heroicons/react/24/outline';

const LocationPicker = dynamic(() => import('@/components/shared/LocationPicker'), { ssr: false });

/**
 * Branches, and the one thing that goes stale about them: whether a manager
 * account exists at all.
 *
 * The add flow keeps its endpoint sequence (create, then send credentials) but
 * now reports which of the two steps worked. Before, a failed invite was a toast
 * that vanished and an owner could believe a manager had been invited when they
 * had not - the branch just sat there with nobody able to log in.
 *
 * The list endpoint carries no revenue, so the "Revenue, this month" column is
 * filled from GET /branches/:id, one call per branch. Where that call fails the
 * cell stays a dash rather than a zero.
 */

interface Branch {
  id: string;
  name?: string;
  address?: string;
  phone?: string;
  branchStatus?: string;
  branchManagerEmail?: string | null;
  manager?: { email?: string } | null;
  staffCount?: number;
  monthlyRevenue?: number;
}

type BranchState = 'no-manager' | 'pending' | 'active';

const stateOf = (b: Branch): BranchState => (b.manager ? (b.branchStatus === 'APPROVED' ? 'active' : 'pending') : 'no-manager');

const statusLabel = (b: Branch) => {
  if (b.manager) return b.branchStatus === 'APPROVED' ? 'active' : 'invite pending';
  return 'no manager';
};

const emptyForm = {
  name: '',
  address: '',
  phone: '',
  branchManagerEmail: '',
  latitude: undefined as number | undefined,
  longitude: undefined as number | undefined,
};

export default function BranchManagementPage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [query, setQuery] = useState('');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/branches/my-branches');
      const rows = unwrapData<Branch>(res.data);
      setBranches(rows);
      const details = await Promise.allSettled(rows.map((b) => api.get(`/branches/${b.id}`)));
      setBranches(
        rows.map((b, index) => {
          const d = details[index];
          if (d && d.status === 'fulfilled') {
            const body = (d.value.data?.data ?? d.value.data) as { monthlyRevenue?: number; staff?: unknown[] };
            return { ...b, monthlyRevenue: body?.monthlyRevenue, staffCount: body?.staff?.length };
          }
          return b;
        }),
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = q
      ? branches.filter((b) =>
          [b.name, b.address, b.manager?.email, b.branchManagerEmail]
            .filter(Boolean)
            .some((v) => String(v).toLowerCase().includes(q)),
        )
      : [...branches];
    const rank: Record<BranchState, number> = { 'no-manager': 0, pending: 1, active: 2 };
    return rows.sort((a, b) => rank[stateOf(a)] - rank[stateOf(b)]);
  }, [branches, query]);

  const noManager = branches.filter((b) => stateOf(b) === 'no-manager').length;

  const submit = async () => {
    setFormError('');
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!form.name.trim() || !form.address.trim() || !form.phone.trim()) {
      setFormError('Name, address and phone are required.');
      return;
    }
    if (!emailRe.test(form.branchManagerEmail)) {
      setFormError(t('pharmacyOwner.enterValidEmail', 'Please enter a valid email address.'));
      return;
    }
    if (form.latitude === undefined || form.longitude === undefined) {
      setFormError('Pin the branch on the map so it appears in patient search.');
      return;
    }
    if (user?.email && form.branchManagerEmail.toLowerCase() === user.email.toLowerCase()) {
      setFormError(t('pharmacyOwner.sameAsOwnerEmail', 'Branch manager email cannot be the same as your own account email.'));
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/branches/create', form);
      const branchId = res.data?.id ?? res.data?.data?.id;
      try {
        await api.post(`/branches/${branchId}/send-credentials`);
        toast.success(t('pharmacyOwner.branchCreatedInviteSent', 'Branch created and the manager invite went out.'));
      } catch {
        toast.error(
          t(
            'pharmacyOwner.branchCreatedInviteFailed',
            'Branch created, but the invite could not be sent. Open the branch and use Send credentials.',
          ),
          { duration: 8000 },
        );
      }
      setOpen(false);
      setForm(emptyForm);
      load();
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] leading-tight tracking-[-0.02em] text-ink">
            {t('pharmacyOwner.branchManagementTitle', 'Branches')}
          </h1>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {t('pharmacyOwner.branchManagementSubtitle', 'Each branch has its own manager account, staff and stock.')}
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setOpen(true);
            setFormError('');
          }}
        >
          <PlusIcon className="h-3.5 w-3.5" aria-hidden />
          {t('pharmacyOwner.addBranch', 'Add branch')}
        </Button>
      </div>

      {noManager > 0 && (
        <div className="rounded-control border border-alert/40 bg-accent-wash px-3 py-2">
          <p className="text-[11.5px] leading-snug text-accent">
            {noManager} branch{noManager === 1 ? ' has' : 'es have'} no manager account yet. Nothing can be sold there until one
            is created.
          </p>
        </div>
      )}

      <Panel className="overflow-hidden">
        <PanelHeader
          title={`${branches.length} branch${branches.length === 1 ? '' : 'es'}`}
          action={
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('pharmacyOwner.searchBranches', 'Name, address or manager')}
              aria-label="Search branches"
              className="h-7 w-[200px] rounded-control border border-rule bg-tile px-2 text-[11.5px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
            />
          }
        />
        {loading ? (
          <div className="space-y-1.5 p-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-11 animate-pulse rounded bg-canvas" />
            ))}
          </div>
        ) : error ? (
          <div className="p-4">
            <p className="text-[12px] text-alert">{error}</p>
            <Button size="sm" variant="secondary" className="mt-2" onClick={load}>
              Try again
            </Button>
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            icon={<BuildingStorefrontIcon className="h-7 w-7" aria-hidden />}
            title={query ? 'No branch matches' : 'No branches yet'}
            description={
              query ? 'Try part of a name, an address or a manager email.' : 'Add a branch to give it a manager, staff and stock.'
            }
            action={
              query ? undefined : (
                <Button size="sm" onClick={() => setOpen(true)}>
                  Add branch
                </Button>
              )
            }
          />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Branch</Th>
                <Th>Manager</Th>
                <Th className="text-right">Staff</Th>
                <Th className="text-right">Revenue, this month</Th>
                <Th>State</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {visible.map((b) => (
                <Tr key={b.id}>
                  <Td>
                    <p className="text-[12.5px] font-semibold text-ink">{b.name}</p>
                    <p className="truncate text-[10.5px] text-muted">
                      {[b.address, b.phone].filter(Boolean).join(' · ') || 'no address recorded'}
                    </p>
                  </Td>
                  <Td className="text-[11.5px] text-muted">{b.manager?.email ?? b.branchManagerEmail ?? 'nobody assigned'}</Td>
                  <Td className="text-right text-[12px] tabular-nums text-ink">{b.staffCount ?? '\u2014'}</Td>
                  <Td className="whitespace-nowrap text-right text-[12px] tabular-nums text-ink">
                    {b.monthlyRevenue === undefined ? '\u2014' : `${Number(b.monthlyRevenue).toLocaleString()} RWF`}
                  </Td>
                  <Td>
                    <Tag tone={stateOf(b) === 'no-manager' ? 'alert' : stateOf(b) === 'active' ? 'positive' : 'neutral'}>
                      {statusLabel(b)}
                    </Tag>
                  </Td>
                  <Td className="text-right">
                    <Button size="sm" variant="quiet" onClick={() => (window.location.href = `/pharmacy/branches/${b.id}`)}>
                      Open
                    </Button>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('pharmacyOwner.addBranch', 'Add a branch')}
        description="The manager receives a login invite. The pin places the branch in patient search."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button loading={submitting} onClick={submit}>
              {t('common.add', 'Add branch')}
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field id="br-name" label={t('pharmacyOwner.branchName', 'Branch name')}>
            <Input
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              placeholder="e.g. Remera branch"
            />
          </Field>
          <Field id="br-address" label={t('pharmacyOwner.location', 'Address')}>
            <Input
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Street, sector, district"
            />
          </Field>
          <Field id="br-phone" label={t('common.phone', 'Phone')}>
            <Input
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+250 7xx xxx xxx"
            />
          </Field>
          <Field id="br-manager" label="Manager email" hint="Must not be your own address.">
            <Input
              type="email"
              value={form.branchManagerEmail}
              onChange={(e) => setForm((f) => ({ ...f, branchManagerEmail: e.target.value }))}
              placeholder="manager@example.com"
            />
          </Field>
          <LocationPicker
            latitude={form.latitude}
            longitude={form.longitude}
            onChange={(lat, lng) => setForm((f) => ({ ...f, latitude: lat, longitude: lng }))}
            required
            label="Pin the branch"
            height="200px"
            lazy
          />
          {formError && <p className="text-[11.5px] text-alert">{formError}</p>}
        </div>
      </Dialog>
    </div>
  );
}
