'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, Pagination, Panel, SkeletonRows, Tag } from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';
import PageHeader from '@/components/shell/PageHeader';
import DocumentCompleteness from './DocumentCompleteness';
import { statusLabel, type PendingApplication } from '@/lib/pendingApplications';
import type { SubjectType } from '@/lib/verification';
import { BuildingOffice2Icon, BuildingStorefrontIcon } from '@heroicons/react/24/outline';

const PAGE_SIZE = 20;

/**
 * Pending branches / hospitals with the same "2/3 documents" chip as the pharmacy queue.
 * Skeleton while loading, a plain empty state, and an error state with a retry. On phones the
 * DataTable turns each row into a stacked card.
 */
export default function PendingApplicationsScreen({
  kind,
  rows,
  total = null,
  loading,
  loadingMore = false,
  error,
  onRefresh,
  onLoadMore,
}: {
  kind: Extract<SubjectType, 'BRANCH' | 'HOSPITAL'>;
  rows: PendingApplication[];
  /** Total matching rows when the server says so (X-Total-Count). */
  total?: number | null;
  loading: boolean;
  loadingMore?: boolean;
  error: string | null;
  onRefresh: () => void;
  /** Present only when the server has more rows (X-Next-Cursor). */
  onLoadMore?: () => void;
}) {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const isHospital = kind === 'HOSPITAL';
  const Icon = isHospital ? BuildingOffice2Icon : BuildingStorefrontIcon;
  const title = isHospital ? t('pendingApps.hospitalsTitle', 'Hospital applications') : t('pendingApps.branchesTitle', 'Branch applications');
  const lede = isHospital
    ? t('pendingApps.hospitalsLede', 'Hospitals waiting for review. Check the uploaded documents before approving.')
    : t('pendingApps.branchesLede', 'Pharmacy branches waiting for review. Check the uploaded documents before approving.');
  const pageRows = useMemo(() => rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [rows, page]);

  const columns: Column<PendingApplication>[] = [
    {
      key: 'name',
      header: isHospital ? t('pendingApps.hospital', 'Hospital') : t('pendingApps.branch', 'Branch'),
      cell: (r) => (
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-ink">{r.name}</p>
          <p className="break-words text-[12px] text-muted">{r.contact || '\u2014'}</p>
        </div>
      ),
    },
    {
      key: 'parent',
      header: isHospital ? t('pendingApps.address', 'Address') : t('pendingApps.pharmacy', 'Pharmacy'),
      hideMdToXl: true,
      cell: (r) => <span className="text-[14px] text-ink">{r.parent || '\u2014'}</span>,
    },
    {
      key: 'status',
      header: t('pendingApps.status', 'Status'),
      cell: (r) => <Tag tone="neutral">{statusLabel(r.status)}</Tag>,
    },
    {
      key: 'docs',
      header: t('pendingApps.documents', 'Documents'),
      cell: (r) => <DocumentCompleteness value={r.documentCompleteness} subjectType={kind} subjectId={r.id} showLink={false} />,
    },
    {
      key: 'submitted',
      header: t('pendingApps.submitted', 'Submitted'),
      cell: (r) => <span className="whitespace-nowrap text-[12px] tabular-nums text-muted">{r.createdAt ? new Date(r.createdAt).toLocaleDateString() : '\u2014'}</span>,
    },
    {
      key: 'actions',
      header: t('pendingApps.actions', 'Actions'),
      cell: (r) => (
        <Link
          href={`/super-admin/verification/${kind}/${r.id}`}
          aria-label={`${t('verification.completeness.review', 'Review documents')}: ${r.name}`}
          className="inline-flex min-h-11 items-center justify-center rounded-control border border-rule bg-tile px-3 text-[14px] font-semibold text-ink hover:border-rule-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
        >
          {t('verification.completeness.review', 'Review documents')}
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('pendingApps.eyebrow', 'Platform')}
        title={title}
        lede={lede}
        facts={[{ label: t('pendingApps.awaiting', 'Awaiting review'), value: loading || error ? '\u2014' : String(total ?? rows.length) }]}
        actions={<Button variant="secondary" onClick={onRefresh}>{t('pendingApps.refresh', 'Refresh')}</Button>}
      />
      <Panel className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={5} className="p-3" />
        ) : error ? (
          <EmptyState
            icon={<Icon className="h-7 w-7" aria-hidden />}
            title={t('pendingApps.errorTitle', 'The list did not load')}
            description={error}
            action={<Button variant="secondary" onClick={onRefresh}>{t('pendingApps.retry', 'Try again')}</Button>}
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<Icon className="h-7 w-7" aria-hidden />}
            title={t('pendingApps.emptyTitle', 'Nothing waiting for review')}
            description={t('pendingApps.emptyBody', 'New applications appear here as soon as they are submitted.')}
          />
        ) : (
          <>
            <DataTable columns={columns} rows={pageRows} rowKey={(r) => r.id} />
            <Pagination page={page} pageSize={PAGE_SIZE} total={rows.length} onChange={setPage} />
            {onLoadMore && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule px-4 py-3">
                <p className="text-[14px] text-muted">
                  {t('pendingApps.shown', 'Showing {{n}} of {{total}}', { n: rows.length, total: total ?? rows.length })}
                </p>
                <Button variant="secondary" onClick={onLoadMore} loading={loadingMore} disabled={loadingMore}>
                  {t('pendingApps.loadMore', 'Load more')}
                </Button>
              </div>
            )}
          </>
        )}
      </Panel>
    </div>
  );
}
