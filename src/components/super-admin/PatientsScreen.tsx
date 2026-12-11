'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Drawer,
  EmptyState,
  Panel,
  Pagination,
  Table,
  Tabs,
  Td,
  Th,
  Tag,
  Tr,
} from '@/components/ui';
import { MagnifyingGlassIcon, UserGroupIcon } from '@heroicons/react/24/outline';

export const PAGE_SIZE = 20;

export interface Patient {
  id: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  address?: string;
  dateOfBirth?: string;
  gender?: string;
  createdAt?: string;
  // the API nests these under user, and reports activity as _count.orders
  user?: { email?: string; isVerified?: boolean };
  _count?: { orders?: number };
}

const emailOf = (p: Patient) => p.user?.email;
const isVerified = (p: Patient) => Boolean(p.user?.isVerified);
const ordersOf = (p: Patient) => p._count?.orders ?? 0;

function age(dob?: string) {
  if (!dob) return undefined;
  const born = new Date(dob);
  if (Number.isNaN(born.getTime())) return undefined;
  const now = new Date();
  let years = now.getFullYear() - born.getFullYear();
  const m = now.getMonth() - born.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < born.getDate())) years -= 1;
  return `${years}`;
}

function initials(p: Patient) {
  const a = (p.firstName ?? '').trim().charAt(0);
  const b = (p.lastName ?? '').trim().charAt(0);
  return (a + b).toUpperCase() || 'P';
}

function Record({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 last:border-0">
      <span className="shrink-0 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</span>
      <span className="max-w-[62%] break-words text-right text-[12px] text-ink">{value || '\u2014'}</span>
    </div>
  );
}

export interface PatientsScreenProps {
  patients: Patient[];
  loading: boolean;
  error: string | null;
  filter: string;
  onFilterChange: (id: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
}

export function PatientsScreen({
  patients,
  loading,
  error,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  page,
  onPageChange,
  onRefresh,
}: PatientsScreenProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<Patient | null>(null);

  const byFilter = useMemo(() => {
    if (filter === 'VERIFIED') return patients.filter(isVerified);
    if (filter === 'UNVERIFIED') return patients.filter((p) => !isVerified(p));
    return patients;
  }, [patients, filter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return byFilter;
    return byFilter.filter((p) =>
      [p.firstName, p.lastName, emailOf(p), p.phone, p.address]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [byFilter, query]);

  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const verifiedCount = patients.filter(isVerified).length;

  const tabs = [
    { id: 'ALL', label: `All (${patients.length})` },
    { id: 'VERIFIED', label: `Verified (${verifiedCount})` },
    { id: 'UNVERIFIED', label: `Unverified (${patients.length - verifiedCount})` },
  ];

  if (error) {
    return (
      <Panel>
        <div className="p-4">
          <p className="text-[12px] text-alert">{error}</p>
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] leading-tight tracking-[-0.02em] text-ink">
            {t('superAdmin.patients') || 'Patients'}
          </h1>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {patients.length} registered across every organisation. Identity only — this role sees no clinical records.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <MagnifyingGlassIcon
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
              aria-hidden
            />
            <input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Name, email, phone"
              aria-label="Search patients"
              className="h-8 w-[220px] rounded-control border border-rule bg-tile pl-8 pr-2.5 text-[12px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
            />
          </div>
          <Button size="sm" variant="secondary" onClick={onRefresh}>
            Refresh
          </Button>
        </div>
      </div>

      <Tabs items={tabs} value={filter} onChange={onFilterChange} />

      <Panel className="overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-16">
            <span className="text-[11.5px] text-muted">Loading patients…</span>
          </div>
        ) : pageRows.length === 0 ? (
          <EmptyState
            icon={<UserGroupIcon className="h-7 w-7" aria-hidden />}
            title={t('patients.noPatientsFound') || 'No patients found'}
            description={
              query
                ? 'Nothing matches that search. Try a name, an email or a phone number.'
                : 'No patients have registered under this filter.'
            }
            action={
              query ? (
                <Button size="sm" variant="secondary" onClick={() => onQueryChange('')}>
                  Clear search
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Patient</Th>
                  <Th>Phone</Th>
                  <Th>Location</Th>
                  <Th>Orders</Th>
                  <Th>Joined</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((p) => (
                  <Tr key={p.id} onClick={() => setSelected(p)} className="cursor-pointer">
                    <Td>
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden
                          className="font-display grid h-7 w-7 shrink-0 place-items-center rounded-full bg-wash text-[10.5px] text-action"
                        >
                          {initials(p)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-semibold text-ink">
                            {[p.firstName, p.lastName].filter(Boolean).join(' ') || 'Unnamed'}
                          </p>
                          {emailOf(p) ? (
                            <p className="truncate text-[10.5px] text-muted">{emailOf(p)}</p>
                          ) : (
                            <p className="truncate text-[10.5px] text-muted/50">no email on file</p>
                          )}
                        </div>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-[12px] tabular-nums text-ink">{p.phone || '\u2014'}</Td>
                    <Td>
                      <p className="max-w-[26ch] truncate text-[12px] text-muted" title={p.address}>
                        {p.address || '\u2014'}
                      </p>
                    </Td>
                    <Td className="whitespace-nowrap text-[12px] tabular-nums text-ink">
                      {ordersOf(p) || <span className="text-muted/50">0</span>}
                    </Td>
                    <Td className="whitespace-nowrap text-[11px] tabular-nums text-muted">
                      {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '\u2014'}
                    </Td>
                    <Td>
                      <Tag tone={isVerified(p) ? 'positive' : 'neutral'}>
                        {isVerified(p) ? 'Verified' : 'Unverified'}
                      </Tag>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onChange={onPageChange} />
          </>
        )}
      </Panel>

      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={[selected?.firstName, selected?.lastName].filter(Boolean).join(' ') || 'Patient'}
        subtitle={selected ? emailOf(selected) : undefined}
        footer={
          <p className="text-[10.5px] leading-relaxed text-muted">
            Platform administration sees identity and contact details only. Clinical records stay inside the
            organisation that holds them.
          </p>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Tag tone={isVerified(selected) ? 'positive' : 'neutral'}>
                {isVerified(selected) ? 'Verified' : 'Unverified'}
              </Tag>
              {selected.createdAt && (
                <span className="text-[10.5px] text-muted">
                  joined {new Date(selected.createdAt).toLocaleDateString()}
                </span>
              )}
            </div>

            <section>
              <h3 className="mb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Contact</h3>
              <Record label="Email" value={emailOf(selected)} />
              <Record label="Phone" value={selected.phone} />
              <Record label="Address" value={selected.address} />
            </section>

            <section>
              <h3 className="mb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Person</h3>
              <Record label="Date of birth" value={selected.dateOfBirth ? new Date(selected.dateOfBirth).toLocaleDateString() : undefined} />
              <Record label="Age" value={age(selected.dateOfBirth)} />
              <Record label="Gender" value={selected.gender} />
            </section>

            <section>
              <h3 className="mb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Account</h3>
              <Record label="Joined" value={selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : undefined} />
              <Record label="Orders" value={String(ordersOf(selected))} />
              <Record label="Status" value={isVerified(selected) ? 'Verified' : 'Unverified'} />
              <Record label="Patient ID" value={selected.id} />
            </section>
          </div>
        )}
      </Drawer>
    </div>
  );
}
