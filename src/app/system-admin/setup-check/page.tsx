'use client';

import { useTranslation } from 'react-i18next';
import { normalizeSetup } from '@/lib/systemAdmin';
import { GROUP_ORDER, buildSetupItems, summarizeSetup, type SetupOverall } from '@/lib/setupItems';
import {
  Card,
  ErrorState,
  NotPermitted,
  PageHead,
  RefreshControls,
  SectionTitle,
  Skeleton,
  StaleNotice,
  StatusChip,
  type Tone,
  useSysAdminResource,
} from '@/components/system-admin/kit';
import { GROUP_TEXT, SetupRow } from '@/components/system-admin/SetupRows';

const OVERALL: Record<SetupOverall, { tone: Tone; key: string; fallback: string }> = {
  ready: { tone: 'ok', key: 'adminSetup.overallReady', fallback: 'Everything needed is in place' },
  partial: { tone: 'warn', key: 'adminSetup.overallPartial', fallback: 'Working, with recommended steps left' },
  attention: { tone: 'bad', key: 'adminSetup.overallAttention', fallback: 'Needs attention' },
  unknown: { tone: 'neutral', key: 'adminSetup.overallUnknown', fallback: 'Some required checks were not reported' },
};

export default function SetupCheckPage() {
  const { t } = useTranslation();
  const r = useSysAdminResource({ path: '/system-admin/setup-check', normalize: normalizeSetup });
  const d = r.data;
  const items = d ? buildSetupItems(d) : [];
  const sum = summarizeSetup(items);
  const overall = OVERALL[sum.overall];

  const flagChip = (v: boolean | null) =>
    v === null ? <StatusChip tone="neutral">{t('sysAdmin.setup.notReported', 'Not reported')}</StatusChip> : v ? <StatusChip tone="ok">{t('sysAdmin.setup.on', 'On')}</StatusChip> : <StatusChip tone="neutral">{t('sysAdmin.setup.off', 'Off')}</StatusChip>;

  return (
    <div className="space-y-4">
      <PageHead
        title={t('sysAdmin.setup.title', 'Setup check')}
        lede={t('sysAdmin.setup.lede', 'Whether the platform’s services are configured. Only yes/no answers are shown, never the secret values.')}
        actions={
          r.status !== 'forbidden' && (
            <RefreshControls
              auto={false}
              refreshing={r.refreshing}
              updatedAt={r.updatedAt}
              paused={false}
              setPaused={() => {}}
              onRefresh={() => void r.refresh()}
              refreshLabel={t('adminSetup.recheck', 'Re-check')}
              lastLabel={(time) => t('adminSetup.lastChecked', 'Last checked {{time}}', { time })}
            />
          )
        }
      />
      {r.status === 'forbidden' && <NotPermitted />}
      {r.status === 'error' && <ErrorState message={r.error} onRetry={() => void r.refresh()} />}
      {r.status === 'loading' && (
        <div role="status" aria-label={t('sysAdmin.common.loading', 'Loading…')} className="space-y-3">
          <Skeleton className="h-24 w-full" />
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      )}
      {r.status === 'ready' && d && (
        <>
          <StaleNotice error={r.error} />
          <Card className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3" >
            <div className="min-w-0">
              <p className="font-display text-[26px] leading-none tracking-[-0.02em] text-ink tabular-nums" data-testid="setup-summary">
                {t('adminSetup.summary', '{{ready}} of {{total}} ready', { ready: sum.ready, total: sum.total })}
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <StatusChip tone={overall.tone}>{t(overall.key, overall.fallback)}</StatusChip>
                <span className="text-[14px] text-muted">
                  {t('adminSetup.counts', '{{required}} required and {{recommended}} recommended not ready', { required: sum.requiredMissing, recommended: sum.recommendedMissing })}
                </span>
              </div>
            </div>
            <div className="h-2 w-full max-w-[320px] min-w-[160px] flex-1 overflow-hidden rounded-full bg-rule" role="img" aria-label={t('adminSetup.summary', '{{ready}} of {{total}} ready', { ready: sum.ready, total: sum.total })}>
              <div className="h-full rounded-full bg-action" style={{ width: `${sum.total ? Math.round((sum.ready / sum.total) * 100) : 0}%` }} />
            </div>
          </Card>

          {GROUP_ORDER.map((g) => {
            const rows = items.filter((i) => i.group === g);
            if (rows.length === 0) return null;
            const [titleKey, titleDef] = GROUP_TEXT[g].title;
            const [hintKey, hintDef] = GROUP_TEXT[g].hint;
            const open = rows.filter((i) => i.state !== 'ready').length;
            return (
              <Card key={g}>
                <SectionTitle aside={<span className="text-[14px] text-muted">{t('adminSetup.groupCount', '{{ready}} of {{total}} ready', { ready: rows.length - open, total: rows.length })}</span>}>
                  {t(titleKey, titleDef)}
                </SectionTitle>
                <p className="mb-2 max-w-[62ch] text-[14px] text-muted">{t(hintKey, hintDef)}</p>
                <ul>
                  {rows.map((item, i) => <SetupRow key={item.id} item={item} index={i} />)}
                </ul>
              </Card>
            );
          })}
          <p className="text-[14px] text-muted">{t('adminSetup.namesOnly', 'Only setting names are shown. Values are never displayed.')}</p>

          <Card>
            <SectionTitle>{t('sysAdmin.setup.flagsTitle', 'Feature flags')}</SectionTitle>
            <ul className="divide-y divide-rule">
              <li className="flex items-center justify-between gap-3 py-3">
                <span className="text-[14px] text-ink">{t('sysAdmin.setup.flagEnv', 'Environment')}</span>
                <span className="text-[14px] font-semibold text-ink">{d.flags.appEnv ?? '—'}</span>
              </li>
              <li className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-[14px] text-ink">{t('sysAdmin.setup.flagEnforce', 'Require verification documents')}</p>
                  <p className="text-[14px] text-muted">{t('sysAdmin.setup.flagEnforceHint', 'When on, new pharmacies and hospitals cannot be approved without their documents.')}</p>
                </div>
                {flagChip(d.flags.enforceVerificationDocs)}
              </li>
              <li className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-[14px] text-ink">{t('sysAdmin.setup.flagAi', 'AI prescription reading')}</p>
                  <p className="text-[14px] text-muted">{t('sysAdmin.setup.flagAiHint', 'Lets staff scan a prescription photo into a draft order.')}</p>
                </div>
                {flagChip(d.flags.aiPrescriptionReading)}
              </li>
              {d.video && (
                <li className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-[14px] text-ink">{t('adminSetup.videoProvider', 'Video provider')}</p>
                    <p className="text-[14px] text-muted">{t('adminSetup.videoProviderHint', 'The service chosen for video visits.')}</p>
                  </div>
                  <span className="text-[14px] font-semibold text-ink">{d.video.name}</span>
                </li>
              )}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
