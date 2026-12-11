'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Dialog,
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
  cn,
} from '@/components/ui';
import {
  MagnifyingGlassIcon,
  BuildingStorefrontIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

export const PAGE_SIZE = 20;

export interface Pharmacy {
  id: string;
  name?: string;
  status: string;
  createdAt?: string;
  representativeName?: string;
  phone?: string;
  address?: string;
  rdbCertificate?: string;
  pharmacyLicense?: string;
  businessRegistration?: string;
  rejectionReason?: string;
  user?: { email?: string };
}

export interface PharmaciesScreenProps {
  pharmacies: Pharmacy[];
  loading: boolean;
  error: string | null;
  filter: string;
  onFilterChange: (id: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  actionId: string | null;
  onApprove: (id: string) => Promise<boolean>;
  onReject: (id: string, reason: string) => Promise<boolean>;
  onOpenRecord: (id: string) => void;
  onRefresh: () => void;
}

const STATUS_TONE: Record<string, 'neutral' | 'positive' | 'alert'> = {
  PENDING: 'neutral',
  APPROVED: 'positive',
  REJECTED: 'alert',
};

function Credentials({ pharmacy }: { pharmacy: Pharmacy }) {
  // Real rows often have one or two of the three numbers, or none. Printing three
  // dashes for 'we have nothing' is noise: show only what exists, and say so once
  // when there is nothing.
  const all: Array<[string, string | undefined]> = [
    ['RDB', pharmacy.rdbCertificate],
    ['LIC', pharmacy.pharmacyLicense],
    ['BRN', pharmacy.businessRegistration],
  ];
  const rows = all.filter(([, value]) => Boolean(value && String(value).trim()));

  if (rows.length === 0) {
    return <span className="text-[10.5px] text-muted/60">Not provided</span>;
  }

  return (
    <div className="space-y-0.5">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline gap-1.5 leading-tight">
          <span className="w-[22px] shrink-0 text-[8.5px] font-semibold uppercase tracking-[0.05em] text-muted/70">
            {label}
          </span>
          <span className="truncate font-mono text-[10.5px] text-muted" title={value}>
            {value}
          </span>
        </div>
      ))}
    </div>
  );
}

function Record({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 last:border-0">
      <span className="shrink-0 text-[9px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</span>
      <span className="max-w-[62%] break-words text-right text-[12px] text-ink">{value || '\u2014'}</span>
    </div>
  );
}

export function PharmaciesScreen({
  pharmacies,
  loading,
  error,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  page,
  onPageChange,
  actionId,
  onApprove,
  onReject,
  onOpenRecord,
  onRefresh,
}: PharmaciesScreenProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<Pharmacy | null>(null);
  const [confirm, setConfirm] = useState<{ kind: 'approve' | 'reject'; pharmacy: Pharmacy } | null>(null);
  const [reason, setReason] = useState('');

  // One field, every identifier. Four separate boxes made the reviewer work out
  // which register a number came from before they could search for it.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pharmacies;
    return pharmacies.filter((p) =>
      [
        p.name,
        p.user?.email,
        p.representativeName,
        p.phone,
        p.rdbCertificate,
        p.pharmacyLicense,
        p.businessRegistration,
      ]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [pharmacies, query]);

  const pendingCount = pharmacies.filter((p) => p.status === 'PENDING').length;
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const tabs = [
    { id: 'ALL', label: `All (${pharmacies.length})` },
    { id: 'PENDING', label: `Pending${pendingCount ? ` (${pendingCount})` : ''}` },
    { id: 'APPROVED', label: 'Approved' },
    { id: 'REJECTED', label: 'Rejected' },
  ];

  const closeAll = () => {
    setConfirm(null);
    setReason('');
    setSelected(null);
  };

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
            {t('superAdminPages.pharmacyApplications') || 'Pharmacy applications'}
          </h1>
          <p className="mt-0.5 text-[11.5px] text-muted">
            {t('superAdminPages.reviewVerify') || 'Review licences and approve access to the platform.'}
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
              placeholder="Name, email, RDB, licence"
              aria-label="Search applications"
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
            <span className="text-[11.5px] text-muted">Loading applications…</span>
          </div>
        ) : pageRows.length === 0 ? (
          <EmptyState
            icon={<BuildingStorefrontIcon className="h-7 w-7" aria-hidden />}
            title={t('superAdminPages.noPharmaciesFound') || 'No applications found'}
            description={
              query
                ? 'Nothing matches that search. Try a name, an email, or one of the registration numbers.'
                : 'No applications in this category yet.'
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
                  <Th>Pharmacy</Th>
                  <Th>Representative</Th>
                  <Th>Credentials</Th>
                  <Th>Status</Th>
                  <Th>Submitted</Th>
                  <Th className="text-right">Actions</Th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((p) => (
                  <Tr key={p.id} onClick={() => setSelected(p)} className="cursor-pointer">
                    <Td>
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden
                          className="font-display grid h-7 w-7 shrink-0 place-items-center rounded-control bg-wash text-[12px] text-action"
                        >
                          {p.name?.charAt(0)?.toUpperCase() || 'P'}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-semibold text-ink">{p.name || 'Unnamed'}</p>
                          <p className="truncate text-[10.5px] text-muted">{p.user?.email || '\u2014'}</p>
                        </div>
                      </div>
                    </Td>
                    <Td>
                      <p className="text-[12px] text-ink">{p.representativeName || '\u2014'}</p>
                      {p.phone && <p className="text-[10.5px] tabular-nums text-muted">{p.phone}</p>}
                    </Td>
                    <Td>
                      <Credentials pharmacy={p} />
                    </Td>
                    <Td>
                      <Tag tone={STATUS_TONE[p.status] ?? 'neutral'}>{p.status}</Tag>
                      {p.status === 'REJECTED' && p.rejectionReason && (
                        <p className="mt-1 max-w-[16ch] truncate text-[10px] text-muted" title={p.rejectionReason}>
                          {p.rejectionReason}
                        </p>
                      )}
                    </Td>
                    <Td className="whitespace-nowrap text-[11px] tabular-nums text-muted">
                      {p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '\u2014'}
                    </Td>
                    <Td className="text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelected(p);
                        }}
                      >
                        Review
                      </Button>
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
        title={selected?.name || 'Application'}
        subtitle={selected?.user?.email}
        footer={
          selected?.status === 'PENDING' ? (
            <div className="flex gap-2">
              <Button
                variant="danger"
                className="flex-1"
                disabled={actionId === selected.id}
                onClick={() => setConfirm({ kind: 'reject', pharmacy: selected })}
              >
                <XCircleIcon className="h-4 w-4" aria-hidden />
                Reject
              </Button>
              <Button
                className="flex-1"
                onClick={() => setConfirm({ kind: 'approve', pharmacy: selected })}
              >
                <CheckCircleIcon className="h-4 w-4" aria-hidden />
                Approve
              </Button>
            </div>
          ) : (
            <p className="text-[11px] text-muted">
              This application is already {selected?.status.toLowerCase()}.
            </p>
          )
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Tag tone={STATUS_TONE[selected.status] ?? 'neutral'}>{selected.status}</Tag>
              {selected.createdAt && (
                <span className="text-[10.5px] text-muted">
                  submitted {new Date(selected.createdAt).toLocaleDateString()}
                </span>
              )}
            </div>

            <section>
              <h3 className="mb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                Representative
              </h3>
              <Record label="Name" value={selected.representativeName} />
              <Record label="Phone" value={selected.phone} />
              <Record label="Email" value={selected.user?.email} />
              <Record label="Address" value={selected.address} />
            </section>

            <section>
              <h3 className="mb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                Registration
              </h3>
              <Record label="RDB certificate" value={selected.rdbCertificate} />
              <Record label="Pharmacy licence" value={selected.pharmacyLicense} />
              <Record label="Business reg." value={selected.businessRegistration} />
            </section>

            {selected.status === 'REJECTED' && selected.rejectionReason && (
              <section>
                <h3 className="mb-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Rejection reason
                </h3>
                <p className="rounded-control bg-accent-wash px-2.5 py-2 text-[11.5px] leading-relaxed text-accent">
                  {selected.rejectionReason}
                </p>
              </section>
            )}

            <button
              onClick={() => onOpenRecord(selected.id)}
              className="text-[11.5px] font-semibold text-action underline underline-offset-2"
            >
              Open the full record
            </button>
          </div>
        )}
      </Drawer>

      <Dialog
        open={confirm?.kind === 'approve'}
        onClose={() => setConfirm(null)}
        title={`Approve ${confirm?.pharmacy.name || 'this pharmacy'}?`}
        description="They get access to the platform immediately, and the decision is written to the audit log."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button
              loading={!!actionId}
              onClick={async () => {
                if (confirm && (await onApprove(confirm.pharmacy.id))) closeAll();
              }}
            >
              Approve application
            </Button>
          </>
        }
      />

      <Dialog
        open={confirm?.kind === 'reject'}
        onClose={() => {
          setConfirm(null);
          setReason('');
        }}
        title={`Reject ${confirm?.pharmacy.name || 'this application'}?`}
        description="The reason is shown to the pharmacy owner, so write it as you would say it to them."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirm(null);
                setReason('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              disabled={!reason.trim()}
              loading={!!actionId}
              onClick={async () => {
                if (confirm && (await onReject(confirm.pharmacy.id, reason))) closeAll();
              }}
            >
              Confirm rejection
            </Button>
          </>
        }
      >
        <label
          htmlFor="reject-reason"
          className="block text-[9px] font-semibold uppercase tracking-[0.1em] text-muted"
        >
          Reason
        </label>
        <textarea
          id="reject-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          placeholder="e.g. The licence number does not match the RDB certificate."
          className="mt-1 w-full resize-none rounded-control border border-rule bg-canvas px-2.5 py-2 text-[12px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
        />
      </Dialog>
    </div>
  );
}
