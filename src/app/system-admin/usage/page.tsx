'use client';

import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { normalizeUsage, formatDateTime } from '@/lib/systemAdmin';
import { ErrorState, NotPermitted, PageHead, RefreshControls, SkeletonCards, StaleNotice, Tile, useSysAdminResource } from '@/components/system-admin/kit';
import { PendingDocs, StackedGroup, WindowBars } from '@/components/system-admin/UsageView';

export default function UsagePage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const r = useSysAdminResource({ path: '/system-admin/usage', normalize: normalizeUsage });
  const d = r.data;
  const sum = (m: Record<string, number>) => Object.values(m).reduce((s, n) => s + n, 0);

  return (
    <div className="space-y-6">
      <PageHead
        title={t('sysAdmin.usage.title', 'Usage')}
        lede={t('sysAdmin.usage.lede', 'Counts only: how many accounts, organisations and bookings exist. No personal details are shown.')}
        actions={r.status !== 'forbidden' && <RefreshControls auto={false} refreshing={r.refreshing} updatedAt={r.updatedAt} tick={r.tick} paused={false} setPaused={() => {}} onRefresh={() => void r.refresh()} />}
      />
      {r.status === 'forbidden' && <NotPermitted />}
      {r.status === 'error' && <ErrorState message={r.error} onRetry={() => void r.refresh()} />}
      {r.status === 'loading' && <SkeletonCards />}
      {r.status === 'ready' && d && (
        <>
          <StaleNotice error={r.error} />
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <Tile index={0} label={t('sysAdmin.usage.users', 'Users')} value={sum(d.usersByRole)} />
            <Tile index={1} label={t('sysAdmin.usage.pharmacies', 'Pharmacies')} value={sum(d.pharmaciesByStatus)} />
            <Tile index={2} label={t('sysAdmin.usage.hospitals', 'Hospitals')} value={sum(d.hospitalsByStatus)} />
            <Tile index={3} label={t('sysAdmin.usage.branches', 'Branches')} value={sum(d.branchesByStatus)} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <WindowBars index={4} title={t('sysAdmin.usage.orders', 'Orders created')} w={d.orders} />
            <WindowBars index={5} title={t('sysAdmin.usage.appointments', 'Appointments created')} w={d.appointments} />
          </div>
          <PendingDocs index={6} count={d.verificationDocumentsPendingReview} canOpenQueue={user?.role === 'SUPER_ADMIN'} />
          <div className="grid gap-4 lg:grid-cols-2">
            <StackedGroup index={7} title={t('sysAdmin.usage.usersByRole', 'Users by role')} data={d.usersByRole} />
            <StackedGroup index={8} title={t('sysAdmin.usage.pharmaciesByStatus', 'Pharmacies by status')} data={d.pharmaciesByStatus} />
            <StackedGroup index={9} title={t('sysAdmin.usage.hospitalsByStatus', 'Hospitals by status')} data={d.hospitalsByStatus} />
            <StackedGroup index={10} title={t('sysAdmin.usage.branchesByStatus', 'Branches by status')} data={d.branchesByStatus} />
          </div>
          {d.generatedAt && (
            <p className="text-sm text-muted">{t('sysAdmin.usage.generated', 'Figures generated {{time}}', { time: formatDateTime(d.generatedAt, i18n.language) })}</p>
          )}
        </>
      )}
    </div>
  );
}
