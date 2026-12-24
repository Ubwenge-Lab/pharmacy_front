'use client';

import { useTranslation } from 'react-i18next';
import { SETUP_KEYS, normalizeSetup } from '@/lib/systemAdmin';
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

const REQUIRED = new Set<string>(['database']);

function Row({ index, name, what, fix, value, requiredItem }: { index: number; name: string; what: string; fix: string; value: boolean | null; requiredItem?: boolean }) {
  const { t } = useTranslation();
  const tone: Tone = value === true ? 'ok' : value === false ? (requiredItem ? 'bad' : 'neutral') : 'neutral';
  const label =
    value === true ? t('sysAdmin.setup.ready', 'Ready') : value === false ? (requiredItem ? t('sysAdmin.setup.missing', 'Needs attention') : t('sysAdmin.setup.notSet', 'Not set up')) : t('sysAdmin.setup.notReported', 'Not reported');
  return (
    <li className="sa-rise flex flex-col gap-2 border-b border-rule py-4 last:border-b-0 sm:flex-row sm:items-start sm:justify-between" style={{ ['--i' as string]: index }}>
      <div className="min-w-0">
        <p className="font-semibold text-ink">{name}</p>
        <p className="mt-0.5 max-w-[60ch] text-sm text-muted">{what}</p>
        {value === false && (
          <p className="mt-2 max-w-[60ch] rounded-control border-l-2 border-[#B08A3E] bg-canvas px-3 py-2 text-sm text-ink">
            <span className="font-semibold">{t('sysAdmin.setup.whatToDo', 'What to do')}: </span>
            {fix}
          </p>
        )}
      </div>
      <div className="shrink-0"><StatusChip tone={tone}>{label}</StatusChip></div>
    </li>
  );
}

export default function SetupCheckPage() {
  const { t } = useTranslation();
  const r = useSysAdminResource({ path: '/system-admin/setup-check', normalize: normalizeSetup });

  const text: Record<(typeof SETUP_KEYS)[number], { name: string; what: string; fix: string }> = {
    database: {
      name: t('sysAdmin.setup.database.name', 'Database'),
      what: t('sysAdmin.setup.database.what', 'The platform can read and write its main database.'),
      fix: t('sysAdmin.setup.database.fix', 'Check the database connection setting and that the database server is running, then redeploy.'),
    },
    redis: {
      name: t('sysAdmin.setup.redis.name', 'Redis cache'),
      what: t('sysAdmin.setup.redis.what', 'Speeds up repeated requests and shares rate limits across servers. Optional.'),
      fix: t('sysAdmin.setup.redis.fix', 'Add the Redis connection setting if you run more than one server or want faster responses. The platform works without it.'),
    },
    documentStorage: {
      name: t('sysAdmin.setup.documentStorage.name', 'Document storage'),
      what: t('sysAdmin.setup.documentStorage.what', 'Where licences and verification documents are kept.'),
      fix: t('sysAdmin.setup.documentStorage.fix', 'Configure the storage bucket settings. Until then, owners cannot upload verification documents.'),
    },
    emailProvider: {
      name: t('sysAdmin.setup.emailProvider.name', 'Email delivery'),
      what: t('sysAdmin.setup.emailProvider.what', 'Sends verification codes, password resets and notices.'),
      fix: t('sysAdmin.setup.emailProvider.fix', 'Configure the email provider settings. Without it, people cannot receive sign-up codes.'),
    },
    sentry: {
      name: t('sysAdmin.setup.sentry.name', 'Error tracking'),
      what: t('sysAdmin.setup.sentry.what', 'Collects server errors so they can be found by request id.'),
      fix: t('sysAdmin.setup.sentry.fix', 'Add the error-tracking connection setting. Errors still appear in the server logs, but are harder to trace.'),
    },
    otlp: {
      name: t('sysAdmin.setup.otlp.name', 'Log shipping'),
      what: t('sysAdmin.setup.otlp.what', 'Sends redacted logs and traces to your monitoring service.'),
      fix: t('sysAdmin.setup.otlp.fix', 'Add the telemetry endpoint setting if you want logs outside the host. Optional.'),
    },
  };

  const d = r.data;
  const jwtRows = d
    ? [
        { key: 'a', name: t('sysAdmin.setup.jwtAccess.name', 'Access-token secret'), what: t('sysAdmin.setup.jwtAccess.what', 'Signs short-lived sign-in tokens. It must be set, at least 32 characters, and not a placeholder.'), fix: t('sysAdmin.setup.jwtAccess.fix', 'Generate a long random value (32+ characters) and set it as the access-token secret, then redeploy. Everyone will be signed out once.'), v: d.jwt.accessSecretOk },
        { key: 'r', name: t('sysAdmin.setup.jwtRefresh.name', 'Refresh-token secret'), what: t('sysAdmin.setup.jwtRefresh.what', 'Signs the longer-lived tokens that keep people signed in. Same strength rules.'), fix: t('sysAdmin.setup.jwtRefresh.fix', 'Generate a different long random value (32+ characters) and set it as the refresh-token secret, then redeploy.'), v: d.jwt.refreshSecretOk },
        { key: 'd', name: t('sysAdmin.setup.jwtDiffer.name', 'Secrets are different'), what: t('sysAdmin.setup.jwtDiffer.what', 'The two secrets must not be the same value.'), fix: t('sysAdmin.setup.jwtDiffer.fix', 'Give the refresh-token secret its own value, different from the access-token secret.'), v: d.jwt.secretsDiffer },
      ]
    : [];

  const flagChip = (v: boolean | null) =>
    v === null ? <StatusChip tone="neutral">{t('sysAdmin.setup.notReported', 'Not reported')}</StatusChip> : v ? <StatusChip tone="ok">{t('sysAdmin.setup.on', 'On')}</StatusChip> : <StatusChip tone="neutral">{t('sysAdmin.setup.off', 'Off')}</StatusChip>;

  return (
    <div className="space-y-6">
      <PageHead
        title={t('sysAdmin.setup.title', 'Setup check')}
        lede={t('sysAdmin.setup.lede', 'Whether the platform’s services are configured. Only yes/no answers are shown, never the secret values.')}
        actions={r.status !== 'forbidden' && <RefreshControls auto={false} refreshing={r.refreshing} updatedAt={r.updatedAt} tick={r.tick} paused={false} setPaused={() => {}} onRefresh={() => void r.refresh()} />}
      />
      {r.status === 'forbidden' && <NotPermitted />}
      {r.status === 'error' && <ErrorState message={r.error} onRetry={() => void r.refresh()} />}
      {r.status === 'loading' && (
        <div role="status" aria-label={t('sysAdmin.common.loading', 'Loading…')} className="space-y-3">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
        </div>
      )}
      {r.status === 'ready' && d && (
        <>
          <StaleNotice error={r.error} />
          <Card index={0}>
            <SectionTitle>{t('sysAdmin.setup.servicesTitle', 'Services')}</SectionTitle>
            <ul>
              {SETUP_KEYS.map((k, i) => (
                <Row key={k} index={i} name={text[k].name} what={text[k].what} fix={text[k].fix} value={d.checks[k]} requiredItem={REQUIRED.has(k)} />
              ))}
            </ul>
          </Card>
          <Card index={1}>
            <SectionTitle>{t('sysAdmin.setup.secretsTitle', 'Sign-in secrets')}</SectionTitle>
            <ul>
              {jwtRows.map((row, i) => (
                <Row key={row.key} index={i} name={row.name} what={row.what} fix={row.fix} value={row.v} requiredItem />
              ))}
            </ul>
          </Card>
          <Card index={2}>
            <SectionTitle>{t('sysAdmin.setup.flagsTitle', 'Feature flags')}</SectionTitle>
            <ul className="divide-y divide-rule">
              <li className="flex items-center justify-between gap-3 py-3">
                <span className="text-ink">{t('sysAdmin.setup.flagEnv', 'Environment')}</span>
                <span className="font-semibold text-ink">{d.flags.appEnv ?? '—'}</span>
              </li>
              <li className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-ink">{t('sysAdmin.setup.flagEnforce', 'Require verification documents')}</p>
                  <p className="text-sm text-muted">{t('sysAdmin.setup.flagEnforceHint', 'When on, new pharmacies and hospitals cannot be approved without their documents.')}</p>
                </div>
                {flagChip(d.flags.enforceVerificationDocs)}
              </li>
              <li className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-ink">{t('sysAdmin.setup.flagAi', 'AI prescription reading')}</p>
                  <p className="text-sm text-muted">{t('sysAdmin.setup.flagAiHint', 'Lets staff scan a prescription photo into a draft order.')}</p>
                </div>
                {flagChip(d.flags.aiPrescriptionReading)}
              </li>
              <li className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-ink">{t('sysAdmin.setup.flagGemini', 'AI service connected')}</p>
                  <p className="text-sm text-muted">
                    {d.flags.aiPrescriptionReading === true && d.flags.geminiConfigured === false
                      ? t('sysAdmin.setup.flagGeminiWarn', 'Prescription reading is on but the AI service is not connected, so scans will fail.')
                      : t('sysAdmin.setup.flagGeminiHint', 'Needed only when AI prescription reading is on.')}
                  </p>
                </div>
                {d.flags.aiPrescriptionReading === true && d.flags.geminiConfigured === false ? <StatusChip tone="bad">{t('sysAdmin.setup.off', 'Off')}</StatusChip> : flagChip(d.flags.geminiConfigured)}
              </li>
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
