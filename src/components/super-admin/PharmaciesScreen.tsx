'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Dialog,
  Drawer,
  EmptyState,
  Input,
  SkeletonRows,
  Panel,
  Pagination,
  Tabs,
  Tag,
  cn,
} from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';
import PageHeader from '@/components/shell/PageHeader';
import DocumentCompleteness from './DocumentCompleteness';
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
  /** Only on GET /super-admin/pharmacies/pending (back-end #250); absent elsewhere. */
  documentCompleteness?: unknown;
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
  const { t } = useTranslation();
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
    return <span className="text-[12px] text-muted">{t('saPharmaciesScreen.notProvided', 'Not provided')}</span>;
  }

  return (
    <div className="space-y-0.5">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline gap-1.5 leading-tight">
          <span className="w-[22px] shrink-0 text-[12px] font-semibold uppercase tracking-[0.05em] text-muted">
            {label}
          </span>
          <span className="truncate font-mono text-[12px] text-muted" title={value}>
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
      <span className="shrink-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</span>
      <span className="max-w-[62%] break-words text-right text-[14px] text-ink">{value || '\u2014'}</span>
    </div>
  );
}

/** The back-end caps a rejection reason at 1000 characters; stop the reviewer before they hit it. */
export const REJECT_REASON_MAX = 1000;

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
    { id: 'ALL', label: t('saPharmaciesScreen.allCount', 'All ({{count}})', { count: pharmacies.length }) },
    { id: 'PENDING', label: pendingCount ? t('saPharmaciesScreen.pendingCount', 'Pending ({{count}})', { count: pendingCount }) : t('saPharmaciesScreen.pendingTab', 'Pending') },
    { id: 'APPROVED', label: t('saPharmaciesScreen.approved', 'Approved') },
    { id: 'REJECTED', label: t('saPharmaciesScreen.rejected', 'Rejected') },
  ];

  const closeAll = () => {
    setConfirm(null);
    setReason('');
    setSelected(null);
  };

  const columns: Column<Pharmacy>[] = [
    {
      key: 'pharmacy',
      header: t('saPharmaciesScreen.pharmacy', 'Pharmacy'),
      cell: (p) => (
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="font-display grid h-8 w-8 shrink-0 place-items-center rounded-control bg-wash text-[14px] text-action">
            {p.name?.charAt(0)?.toUpperCase() || 'P'}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-ink">{p.name || 'Unnamed'}</p>
            <p className="truncate text-[12px] text-muted">{p.user?.email || '\u2014'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'rep',
      header: t('saPharmaciesScreen.representative', 'Representative'),
      hideMdToXl: true,
      cell: (p) => (
        <>
          <p className="text-ink">{p.representativeName || '\u2014'}</p>
          {p.phone && <p className="text-[12px] tabular-nums text-muted">{p.phone}</p>}
        </>
      ),
    },
    { key: 'cred', header: t('saPharmaciesScreen.credentials', 'Credentials'), cell: (p) => <Credentials pharmacy={p} /> },
    {
      key: 'status',
      header: t('saPharmaciesScreen.status', 'Status'),
      cell: (p) => (
        <>
          <Tag tone={STATUS_TONE[p.status] ?? 'neutral'}>{p.status}</Tag>
          {p.status === 'REJECTED' && p.rejectionReason && (
            <p className="mt-1 max-w-[18ch] truncate text-[12px] text-muted" title={p.rejectionReason}>{p.rejectionReason}</p>
          )}
          {p.status === 'PENDING' && <DocumentCompleteness value={p.documentCompleteness} subjectType="PHARMACY" subjectId={p.id} />}
        </>
      ),
    },
    { key: 'submitted', header: t('saPharmaciesScreen.submitted', 'Submitted'), cell: (p) => <span className="whitespace-nowrap text-[12px] tabular-nums text-muted">{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '\u2014'}</span> },
    {
      key: 'actions',
      header: t('saPharmaciesScreen.actions', 'Actions'),
      cell: (p) => (
        <Button
          size="sm"
          variant="secondary"
          aria-label={t('saPharmaciesScreen.reviewAria', 'Review {{name}}', { name: p.name || t('saPharmaciesScreen.application', 'application') })}
          onClick={(e) => {
            e.stopPropagation();
            setSelected(p);
          }}
        >
          {t('saPharmaciesScreen.review', 'Review')}
        </Button>
      ),
    },
  ];

  if (error) {
    return (
      <Panel>
        <div className="p-4">
          <p className="text-[14px] text-alert">{error}</p>
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('saPharmaciesScreen.platform', 'Platform')}
        title={t('superAdminPages.pharmacyApplications', 'Pharmacy applications')}
        lede={t('superAdminPages.reviewVerify', 'Review licences and approve access to the platform.')}
        facts={[
          { label: t('saPharmaciesScreen.applications', 'Applications'), value: String(pharmacies.length) },
          { label: t('saPharmaciesScreen.awaitingReview', 'Awaiting review'), value: String(pendingCount) },
        ]}
        actions={
          <>
            <div className="relative">
              <MagnifyingGlassIcon
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={t('saPharmaciesScreen.nameEmailRdbLicence', 'Name, email, RDB, licence')}
                aria-label={t('saPharmaciesScreen.searchApplications', 'Search applications')}
                className="w-full pl-9 sm:w-[260px]"
              />
            </div>
            <Button variant="secondary" onClick={onRefresh}>
              {t('saPharmaciesScreen.refresh', 'Refresh')}
            </Button>
          </>
        }
      />

      <Tabs items={tabs} value={filter} onChange={onFilterChange} />

      <Panel className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={6} className="p-3" />
        ) : pageRows.length === 0 ? (
          <EmptyState
            icon={<BuildingStorefrontIcon className="h-7 w-7" aria-hidden />}
            title={t('superAdminPages.noPharmaciesFound', 'No applications found')}
            description={
              query
                ? t('saPharmaciesScreen.nothingMatchesThatSearchTry', 'Nothing matches that search. Try a name, an email, or one of the registration numbers.')
                : t('saPharmaciesScreen.noApplicationsInThisCategory', 'No applications in this category yet.')
            }
            action={
              query ? (
                <Button size="sm" variant="secondary" onClick={() => onQueryChange('')}>
                  {t('saPharmaciesScreen.clearSearch', 'Clear search')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={pageRows}
              rowKey={(p) => p.id}
              onRowClick={setSelected}
              activeKey={selected?.id}
            />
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
                {t('saPharmaciesScreen.reject', 'Reject')}
              </Button>
              <Button
                className="flex-1"
                onClick={() => setConfirm({ kind: 'approve', pharmacy: selected })}
              >
                <CheckCircleIcon className="h-4 w-4" aria-hidden />
                {t('saPharmaciesScreen.approve', 'Approve')}
              </Button>
            </div>
          ) : (
            <p className="text-[12px] text-muted">
              {t('saPharmaciesScreen.thisApplicationIsAlready', 'This application is already')} {selected?.status.toLowerCase()}.
            </p>
          )
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Tag tone={STATUS_TONE[selected.status] ?? 'neutral'}>{selected.status}</Tag>
              {selected.createdAt && (
                <span className="text-[12px] text-muted">
                  submitted {new Date(selected.createdAt).toLocaleDateString()}
                </span>
              )}
            </div>

            <section>
              <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('saPharmaciesScreen.representative', 'Representative')}
              </h3>
              <Record label={t('saPharmaciesScreen.name', 'Name')} value={selected.representativeName} />
              <Record label={t('saPharmaciesScreen.phone', 'Phone')} value={selected.phone} />
              <Record label={t('saPharmaciesScreen.email', 'Email')} value={selected.user?.email} />
              <Record label={t('saPharmaciesScreen.address', 'Address')} value={selected.address} />
            </section>

            <section>
              <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
                {t('saPharmaciesScreen.registration', 'Registration')}
              </h3>
              <Record label={t('saPharmaciesScreen.rdbCertificate', 'RDB certificate')} value={selected.rdbCertificate} />
              <Record label={t('saPharmaciesScreen.pharmacyLicence', 'Pharmacy licence')} value={selected.pharmacyLicense} />
              <Record label={t('saPharmaciesScreen.businessReg', 'Business reg.')} value={selected.businessRegistration} />
            </section>

            {selected.status === 'REJECTED' && selected.rejectionReason && (
              <section>
                <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
                  {t('saPharmaciesScreen.rejectionReason', 'Rejection reason')}
                </h3>
                <p className="rounded-control bg-accent-wash px-2.5 py-2 text-[14px] leading-relaxed text-alert">
                  {selected.rejectionReason}
                </p>
              </section>
            )}

            <button
              onClick={() => onOpenRecord(selected.id)}
              className="text-[14px] font-semibold text-action underline underline-offset-2"
            >
              {t('saPharmaciesScreen.openTheFullRecord', 'Open the full record')}
            </button>
          </div>
        )}
      </Drawer>

      <Dialog
        open={confirm?.kind === 'approve'}
        onClose={() => setConfirm(null)}
        title={`Approve ${confirm?.pharmacy.name || 'this pharmacy'}?`}
        description={t('saPharmaciesScreen.theyGetAccessToThe', 'They get access to the platform immediately, and the decision is written to the audit log.')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(null)}>
              {t('saPharmaciesScreen.cancel', 'Cancel')}
            </Button>
            <Button
              loading={!!actionId}
              onClick={async () => {
                if (confirm && (await onApprove(confirm.pharmacy.id))) closeAll();
              }}
            >
              {t('saPharmaciesScreen.approveApplication', 'Approve application')}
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
        description={t('saPharmaciesScreen.theReasonIsShownTo', 'The reason is shown to the pharmacy owner, so write it as you would say it to them.')}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setConfirm(null);
                setReason('');
              }}
            >
              {t('saPharmaciesScreen.cancel', 'Cancel')}
            </Button>
            <Button
              variant="danger"
              disabled={!reason.trim() || reason.length > REJECT_REASON_MAX}
              loading={!!actionId}
              onClick={async () => {
                if (confirm && (await onReject(confirm.pharmacy.id, reason.trim()))) closeAll();
              }}
            >
              {t('saPharmaciesScreen.confirmRejection', 'Confirm rejection')}
            </Button>
          </>
        }
      >
        <label
          htmlFor="reject-reason"
          className="block text-[12px] font-semibold uppercase tracking-[0.1em] text-muted"
        >
          {t('saPharmaciesScreen.reason', 'Reason')}
        </label>
        <textarea
          id="reject-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          maxLength={REJECT_REASON_MAX}
          aria-describedby="reject-reason-count"
          placeholder={t('saPharmaciesScreen.eGTheLicenceNumber', 'e.g. The licence number does not match the RDB certificate.')}
          className="mt-1 w-full resize-none rounded-control border border-rule bg-canvas px-2.5 py-2 text-[14px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
        />
        <p id="reject-reason-count" className="mt-1 text-right text-[14px] tabular-nums text-muted">
          {reason.length}/{REJECT_REASON_MAX}
        </p>
      </Dialog>
    </div>
  );
}
