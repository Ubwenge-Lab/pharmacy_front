'use client';

import { useTranslation } from 'react-i18next';
import { normalizeHealth } from '@/lib/systemAdmin';
import {
  ErrorState,
  NotPermitted,
  PageHead,
  RefreshControls,
  SkeletonCards,
  StaleNotice,
  useSysAdminResource,
} from '@/components/system-admin/kit';
import { ApiFacts, HealthStatusCards, JobsTable } from '@/components/system-admin/HealthView';

export default function SystemHealthPage() {
  const { t } = useTranslation();
  const r = useSysAdminResource({ path: '/system-admin/health', normalize: normalizeHealth, intervalMs: 30_000 });

  return (
    <div className="space-y-6">
      <PageHead
        title={t('sysAdmin.health.title', 'System health')}
        lede={t('sysAdmin.health.lede', 'Live status of the API, database, cache and scheduled jobs. Nothing here can be changed from this page.')}
        actions={
          r.status !== 'forbidden' && (
            <RefreshControls
              refreshing={r.refreshing}
              updatedAt={r.updatedAt}
              tick={r.tick}
              paused={r.paused}
              setPaused={r.setPaused}
              onRefresh={() => void r.refresh()}
            />
          )
        }
      />
      {r.status === 'forbidden' && <NotPermitted />}
      {r.status === 'error' && <ErrorState message={r.error} onRetry={() => void r.refresh()} />}
      {r.status === 'loading' && (
        <>
          <SkeletonCards />
          <SkeletonCards count={2} />
        </>
      )}
      {r.status === 'ready' && r.data && (
        <>
          <StaleNotice error={r.error} />
          <HealthStatusCards health={r.data} />
          <ApiFacts health={r.data} />
          <JobsTable jobs={r.data.jobs} />
        </>
      )}
    </div>
  );
}
