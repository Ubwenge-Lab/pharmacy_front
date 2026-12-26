'use client';

import { tr } from '@/lib/tr';
import { useCallback } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import {
  BuildingOffice2Icon,
  BuildingStorefrontIcon,
  ChartBarIcon,
  DocumentCheckIcon,
  MapPinIcon,
  UserGroupIcon,
} from '@heroicons/react/24/outline';
import api from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import { Button, EmptyState, Kpi, Panel, PanelHeader, Skeleton, Tag } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import HelpTourCard from '@/components/help/HelpTourCard';
import DocumentCompleteness from '@/components/super-admin/DocumentCompleteness';
import { readRows } from '@/lib/pendingApplications';
import { REVIEW_TARGET_DAYS, ageInDays, oldestWaitDays, recentDecisions, type Decision } from '@/lib/superAdminHome';
import type { SubjectType } from '@/lib/verification';

/**
 * The super admin's home: what needs a decision today.
 * Only super admin endpoints are used (pending pharmacies, hospitals and branches, and the pharmacy list for recent decisions).
 * Platform health, errors and audit logs belong to the system admin and are not read here.
 */

interface Row {
  id: string;
  name: string;
  sub: string;
  createdAt?: string;
  documentCompleteness?: unknown;
}
interface Queue {
  rows: Row[];
  total: number;
  failed: boolean;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const toRow = (kind: SubjectType) => (r: Record<string, any>): Row => ({
  id: String(r.id),
  name: str(r.name) || (kind === 'PHARMACY' ? tr('saDashboard.unnamedPharmacy', 'Unnamed pharmacy') : kind === 'HOSPITAL' ? tr('saDashboard.unnamedHospital', 'Unnamed hospital') : tr('saDashboard.unnamedBranch', 'Unnamed branch')),
  sub: kind === 'BRANCH' ? str(r.pharmacy?.name) : str(r.address) || str(r.user?.email) || str(r.email),
  createdAt: typeof r.createdAt === 'string' ? r.createdAt : undefined,
  documentCompleteness: r.documentCompleteness,
});

async function loadQueue(path: string, kind: SubjectType, signal: AbortSignal): Promise<Queue> {
  try {
    const res = await api.get(path, { signal });
    const rows = readRows(res.data).map(toRow(kind));
    const header = Number((res.headers as Record<string, string | undefined> | undefined)?.['x-total-count']);
    return { rows, total: Number.isFinite(header) && header >= rows.length ? header : rows.length, failed: false };
  } catch (err) {
    if (signal.aborted) throw err;
    return { rows: [], total: 0, failed: true };
  }
}

const SHOWN = 5;

function QueuePanel({ kind, queue, href, icon: Icon }: { kind: SubjectType; queue: Queue; href: string; icon: typeof BuildingOffice2Icon }) {
  const { t } = useTranslation();
  const title =
    kind === 'PHARMACY' ? t('adminHome.pharmaciesWaiting', 'Pharmacies waiting') : kind === 'HOSPITAL' ? t('adminHome.hospitalsWaiting', 'Hospitals waiting') : t('adminHome.branchesWaiting', 'Branches waiting');
  return (
    <Panel aria-label={title} className="flex flex-col overflow-hidden">
      <PanelHeader
        title={title}
        action={
          <Link href={href} className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
            {t('adminHome.seeAll', 'See all')} &rarr;
          </Link>
        }
      />
      {queue.failed ? (
        <p role="alert" className="px-4 py-5 text-[14px] text-alert">{t('adminHome.queueFailed', 'This list did not load. Open the full page to try again.')}</p>
      ) : queue.rows.length === 0 ? (
        <EmptyState className="py-8" icon={<Icon className="h-6 w-6" aria-hidden />} title={t('adminHome.nothingWaiting', 'Nothing waiting')} description={t('adminHome.nothingWaitingBody', 'New applications appear here as soon as they are submitted.')} />
      ) : (
        <>
          <ul className="divide-y divide-rule">
            {queue.rows.slice(0, SHOWN).map((r) => {
              const days = ageInDays(r.createdAt);
              const late = days !== null && days > REVIEW_TARGET_DAYS;
              return (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold text-ink">{r.name}</p>
                    {r.sub && <p className="break-words text-[14px] text-muted">{r.sub}</p>}
                    <p className="mt-0.5 text-[14px] text-muted">
                      {days === null ? '' : days === 0 ? t('adminHome.waitToday', 'Submitted today') : t('adminHome.waitDays', 'Waiting {{count}} days', { count: days })}
                      {late && <> · <Tag tone="caution" className="ml-1 py-0">{t('adminHome.overTarget', 'Over target')}</Tag></>}
                    </p>
                    <DocumentCompleteness value={r.documentCompleteness} subjectType={kind} subjectId={r.id} showLink={false} />
                  </div>
                  <Link
                    href={`/super-admin/verification/${kind}/${r.id}`}
                    aria-label={`${t('verification.completeness.review', 'Review documents')}: ${r.name}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-control border border-rule bg-tile px-3 text-[14px] font-semibold text-ink hover:border-rule-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
                  >
                    {t('verification.completeness.review', 'Review documents')}
                  </Link>
                </li>
              );
            })}
          </ul>
          {queue.total > SHOWN && (
            <p className="border-t border-rule px-4 py-2 text-[14px] text-muted">{t('adminHome.moreWaiting', '{{count}} more waiting', { count: queue.total - SHOWN })}</p>
          )}
        </>
      )}
    </Panel>
  );
}

const QUICK: Array<{ href: string; key: string; def: string; icon: typeof ChartBarIcon }> = [
  { href: '/super-admin/pharmacies', key: 'superAdmin.pharmacies', def: 'Pharmacies', icon: BuildingStorefrontIcon },
  { href: '/super-admin/hospitals', key: 'pendingApps.navHospitals', def: 'Hospitals', icon: BuildingOffice2Icon },
  { href: '/super-admin/branches', key: 'pendingApps.navBranches', def: 'Branches', icon: BuildingOffice2Icon },
  { href: '/super-admin/patients', key: 'superAdmin.patients', def: 'Patients', icon: UserGroupIcon },
  { href: '/super-admin/analytics', key: 'superAdmin.analytics', def: 'Analytics', icon: ChartBarIcon },
  { href: '/super-admin/map', key: 'superAdmin.pharmacyMap', def: 'Pharmacy map', icon: MapPinIcon },
];

export default function SuperAdminDashboardPage() {
  const { t, i18n } = useTranslation();

  const load = useCallback(async (signal: AbortSignal) => {
    const [pharmacies, hospitals, branches, all] = await Promise.all([
      loadQueue('/super-admin/pharmacies/pending', 'PHARMACY', signal),
      loadQueue('/super-admin/hospitals/pending', 'HOSPITAL', signal),
      loadQueue('/super-admin/branches/pending', 'BRANCH', signal),
      api
        .get('/super-admin/pharmacies', { signal })
        .then((res) => readRows(res.data) as Array<Record<string, any>>)
        .catch((err) => {
          if (signal.aborted) throw err;
          return [] as Array<Record<string, any>>;
        }),
    ]);
    return { pharmacies, hospitals, branches, decisions: recentDecisions(all as never[]) };
  }, []);

  const { data, loading, error, refetch } = useFetch(load, []);

  const queues = data ? [data.pharmacies, data.hospitals, data.branches] : [];
  const waitingTotal = queues.reduce((n, q) => n + q.total, 0);
  const oldest = data ? oldestWaitDays(queues.flatMap((q) => q.rows)) : null;
  const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(i18n.language, { timeZone: 'Africa/Kigali', dateStyle: 'medium' }) : '');

  const header = (
    <PageHeader
      eyebrow={t('adminShell.platform', 'Platform')}
      title={t('adminShell.dashboard', 'Dashboard')}
      lede={t('adminHome.superLede', 'What needs you today: applications waiting for review.')}
      actions={
        <Link href="/super-admin/verification" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-transparent bg-action px-4 text-sm font-semibold text-white hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
          <DocumentCheckIcon className="h-4 w-4" aria-hidden />
          {t('verification.queueNav', 'Verification queue')}
        </Link>
      }
    />
  );

  if (error) {
    return (
      <div className="space-y-4">
        {header}
        <div role="alert" className="rounded-tile border border-alert/40 bg-accent-wash p-5">
          <p className="font-display text-[17px] text-alert">{t('adminHome.loadFailed', 'The dashboard did not load')}</p>
          <p className="mt-1 text-[14px] text-ink">{error}</p>
          <Button variant="secondary" className="mt-3" onClick={() => void refetch()}>{t('pendingApps.retry', 'Try again')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {header}
      <HelpTourCard role="superAdmin" />

      {loading || !data ? (
        <div role="status" aria-busy="true" className="space-y-4">
          <span className="sr-only">{t('sysAdmin.common.loading', 'Loading…')}</span>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-[88px]" />)}</div>
          <div className="grid gap-4 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[260px]" />)}</div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="needs-tiles">
            <Link href="/super-admin/pharmacies?filter=pending" className="rounded-tile focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              <Kpi label={t('superAdmin.pharmacies', 'Pharmacies')} value={String(data.pharmacies.total)} context={t('adminHome.waitingForReview', 'waiting for review')} tone={data.pharmacies.total > 0 ? 'lead' : 'default'} className="h-full" />
            </Link>
            <Link href="/super-admin/hospitals" className="rounded-tile focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              <Kpi label={t('pendingApps.navHospitals', 'Hospitals')} value={String(data.hospitals.total)} context={t('adminHome.waitingForReview', 'waiting for review')} className="h-full" />
            </Link>
            <Link href="/super-admin/branches" className="rounded-tile focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              <Kpi label={t('pendingApps.navBranches', 'Branches')} value={String(data.branches.total)} context={t('adminHome.waitingForReview', 'waiting for review')} className="h-full" />
            </Link>
            <Kpi
              label={t('adminHome.oldestWait', 'Longest wait')}
              value={oldest === null ? '\u2014' : t('adminHome.daysShort', '{{count}} d', { count: oldest })}
              context={t('adminHome.slaHint', 'Target: a first decision within {{count}} days', { count: REVIEW_TARGET_DAYS })}
              tone={oldest !== null && oldest > REVIEW_TARGET_DAYS ? 'alert' : 'default'}
            />
          </div>

          {waitingTotal === 0 && queues.every((q) => !q.failed) && (
            <p className="rounded-control border border-rule bg-wash px-4 py-3 text-[14px] text-ink" role="status">
              {t('adminHome.allClear', 'Nothing is waiting for review. You are up to date.')}
            </p>
          )}

          <div className="grid gap-4 lg:grid-cols-3">
            <QueuePanel kind="PHARMACY" queue={data.pharmacies} href="/super-admin/pharmacies?filter=pending" icon={BuildingStorefrontIcon} />
            <QueuePanel kind="HOSPITAL" queue={data.hospitals} href="/super-admin/hospitals" icon={BuildingOffice2Icon} />
            <QueuePanel kind="BRANCH" queue={data.branches} href="/super-admin/branches" icon={BuildingOffice2Icon} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel aria-label={t('adminHome.recentTitle', 'Recently decided')} className="overflow-hidden">
              <PanelHeader title={t('adminHome.recentTitle', 'Recently decided')} />
              {data.decisions.length === 0 ? (
                <p className="px-4 py-5 text-[14px] text-muted">{t('adminHome.recentEmpty', 'No decisions yet.')}</p>
              ) : (
                <ul className="divide-y divide-rule">
                  {data.decisions.map((d: Decision) => (
                    <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2.5">
                      <div className="min-w-0">
                        <Link href={`/super-admin/pharmacies/${d.id}`} className="inline-flex min-h-11 items-center text-[14px] font-semibold text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
                          {d.name || t('adminHome.unnamed', 'Unnamed')}
                        </Link>
                        {d.at && <p className="text-[14px] text-muted">{fmtDate(d.at)}</p>}
                      </div>
                      <Tag tone={d.outcome === 'APPROVED' ? 'positive' : 'alert'}>
                        {d.outcome === 'APPROVED' ? t('adminHome.approved', 'Approved') : t('adminHome.rejected', 'Rejected')}
                      </Tag>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel aria-label={t('adminHome.quickTitle', 'Quick links')} className="overflow-hidden">
              <PanelHeader title={t('adminHome.quickTitle', 'Quick links')} />
              <ul className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2">
                {QUICK.map((q) => (
                  <li key={q.href}>
                    <Link href={q.href} className="flex min-h-11 items-center gap-2 rounded-control border border-rule bg-canvas px-3 text-[14px] font-semibold text-ink hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
                      <q.icon className="h-4 w-4 text-muted" aria-hidden />
                      {t(q.key, q.def)}
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}
