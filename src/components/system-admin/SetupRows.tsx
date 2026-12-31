'use client';

import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { StatusChip, type Tone } from './kit';
import type { SetupGroup, SetupItem } from '@/lib/setupItems';

/** Plain words for each setup item. Keys live under sysAdmin.setup (older items) and adminSetup (video, AI service). */
export function useSetupText() {
  const { t } = useTranslation();
  const T: Record<string, { name: string; what: string; fix: string }> = {
    database: {
      name: t('sysAdmin.setup.database.name', 'Database'),
      what: t('sysAdmin.setup.database.what', 'The platform can read and write its main database.'),
      fix: t('sysAdmin.setup.database.fix', 'Check the database connection setting and that the database server is running, then redeploy.'),
    },
    jwtAccess: {
      name: t('sysAdmin.setup.jwtAccess.name', 'Access-token secret'),
      what: t('sysAdmin.setup.jwtAccess.what', 'Signs short-lived sign-in tokens. It must be set, at least 32 characters, and not a placeholder.'),
      fix: t('sysAdmin.setup.jwtAccess.fix', 'Generate a long random value (32+ characters) and set it as the access-token secret, then redeploy. Everyone will be signed out once.'),
    },
    jwtRefresh: {
      name: t('sysAdmin.setup.jwtRefresh.name', 'Refresh-token secret'),
      what: t('sysAdmin.setup.jwtRefresh.what', 'Signs the longer-lived tokens that keep people signed in. Same strength rules.'),
      fix: t('sysAdmin.setup.jwtRefresh.fix', 'Generate a different long random value (32+ characters) and set it as the refresh-token secret, then redeploy.'),
    },
    jwtDiffer: {
      name: t('sysAdmin.setup.jwtDiffer.name', 'Secrets are different'),
      what: t('sysAdmin.setup.jwtDiffer.what', 'The two secrets must not be the same value.'),
      fix: t('sysAdmin.setup.jwtDiffer.fix', 'Give the refresh-token secret its own value, different from the access-token secret.'),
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
    video: {
      name: t('adminSetup.video.name', 'Video visits'),
      what: t('adminSetup.video.what', 'The service that hosts video consultations between patients and doctors.'),
      fix: t('adminSetup.video.fix', 'Add the settings for the video provider you chose, or switch to the public provider. Until then, video visits cannot start.'),
    },
    aiService: {
      name: t('sysAdmin.setup.flagGemini', 'AI service connected'),
      what: t('adminSetup.ai.what', 'Needed because AI prescription reading is on.'),
      fix: t('sysAdmin.setup.flagGeminiWarn', 'Prescription reading is on but the AI service is not connected, so scans will fail.'),
    },
    redis: {
      name: t('sysAdmin.setup.redis.name', 'Redis cache'),
      what: t('sysAdmin.setup.redis.what', 'Speeds up repeated requests and shares rate limits across servers. Optional.'),
      fix: t('sysAdmin.setup.redis.fix', 'Add the Redis connection setting if you run more than one server or want faster responses. The platform works without it.'),
    },
    otlp: {
      name: t('sysAdmin.setup.otlp.name', 'Log shipping'),
      what: t('sysAdmin.setup.otlp.what', 'Sends redacted logs and traces to your monitoring service.'),
      fix: t('sysAdmin.setup.otlp.fix', 'Add the telemetry endpoint setting if you want logs outside the host. Optional.'),
    },
  };
  return (id: string) => T[id] ?? { name: id, what: '', fix: '' };
}

/** The pill for one row: required items turn alert, recommended ones caution, optional ones stay quiet. */
export function setupRowStatus(item: Pick<SetupItem, 'group' | 'state'>): { tone: Tone; key: string; fallback: string } {
  if (item.state === 'ready') return { tone: 'ok', key: 'sysAdmin.setup.ready', fallback: 'Ready' };
  if (item.state === 'unknown') return { tone: 'neutral', key: 'sysAdmin.setup.notReported', fallback: 'Not reported' };
  if (item.group === 'required') return { tone: 'bad', key: 'sysAdmin.setup.missing', fallback: 'Needs attention' };
  return { tone: item.group === 'recommended' ? 'warn' : 'neutral', key: 'sysAdmin.setup.notSet', fallback: 'Not set up' };
}

/** A setting NAME with a copy button. The name is text from our own list or an allow-listed API field, never a value. */
export function CopyName({ name }: { name: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(name);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the name is still on screen to select by hand */
    }
  };
  return (
    <span className="inline-flex items-center gap-1 rounded-control border border-rule bg-canvas pl-2.5">
      <code className="break-all font-mono text-[14px] text-ink">{name}</code>
      <Button
        variant="quiet"
        size="sm"
        onClick={() => void copy()}
        aria-label={t('adminSetup.copyLabel', 'Copy the setting name {{name}}', { name })}
        className="min-h-11 shrink-0 px-2.5 text-action"
      >
        <span aria-live="polite">{copied ? t('adminSetup.copied', 'Copied') : t('adminSetup.copy', 'Copy')}</span>
      </Button>
    </span>
  );
}

export function SetupRow({ item, index }: { item: SetupItem; index: number }) {
  const { t } = useTranslation();
  const text = useSetupText()(item.id);
  const status = setupRowStatus(item);
  const uid = useId();
  return (
    <li className="flex flex-col gap-2 border-b border-rule py-4 last:border-b-0 first:pt-1" data-testid={`setup-${item.id}`} data-state={item.state} style={{ ['--i' as string]: index }}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className="text-[14px] font-semibold text-ink">{text.name}</p>
          <p className="mt-0.5 max-w-[60ch] text-[14px] text-muted">{text.what}</p>
        </div>
        <StatusChip tone={status.tone}>{t(status.key, status.fallback)}</StatusChip>
      </div>
      {item.state === 'missing' && (
        <div aria-labelledby={`${uid}-todo`} className="max-w-[68ch] rounded-control border-l-2 border-brass bg-canvas px-3 py-2 text-[14px] text-ink">
          <p>
            <span id={`${uid}-todo`} className="font-semibold">{t('sysAdmin.setup.whatToDo', 'What to do')}: </span>
            {text.fix}
          </p>
          {item.vars.length > 0 && (
            <div className="mt-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">
                {item.vars.length > 1 ? t('adminSetup.variables', 'Setting names') : t('adminSetup.variable', 'Setting name')}
              </p>
              <ul className="mt-1 flex flex-wrap gap-2">
                {item.vars.map((v) => (
                  <li key={v}><CopyName name={v} /></li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export const GROUP_TEXT: Record<SetupGroup, { title: [string, string]; hint: [string, string] }> = {
  required: { title: ['adminSetup.groupRequired', 'Required'], hint: ['adminSetup.groupRequiredHint', 'The platform cannot run safely without these.'] },
  recommended: { title: ['adminSetup.groupRecommended', 'Recommended'], hint: ['adminSetup.groupRecommendedHint', 'The platform runs, but some features are limited until these are set.'] },
  optional: { title: ['adminSetup.groupOptional', 'Optional'], hint: ['adminSetup.groupOptionalHint', 'Nice to have. Nothing breaks without them.'] },
};
