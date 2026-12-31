'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { Button, Field, Input } from '@/components/ui';
import {
  EMAIL_RE,
  EXPECTED_FIREBASE_PROJECT,
  buildPushRows,
  normalizePushDiagnosis,
  normalizePushSetup,
  pushErrorKind,
  type PushCallError,
  type PushDiagnosis,
  type PushRow,
  type PushSetup,
} from '@/lib/pushCheck';
import { formatDateTime } from '@/lib/systemAdmin';
import { Card, PageHead, SectionTitle, StatusChip, type Tone } from './kit';

/** The API runs on a free host that can take about a minute to wake: after this long the page says so. */
const WAKING_MS = 4000;

function usePushSetup() {
  const [setup, setSetup] = useState<PushSetup | null | 'failed'>(null);
  useEffect(() => {
    let live = true;
    api.get('/system-admin/setup-check').then(
      (r) => { if (live) setSetup(normalizePushSetup(r.data)); },
      () => { if (live) setSetup('failed'); },
    );
    return () => { live = false; };
  }, []);
  return setup;
}

function SetupSummary({ setup }: { setup: PushSetup | null | 'failed' }) {
  const { t } = useTranslation();
  let tone: Tone = 'neutral';
  let text = t('sysAdmin.pushCheck.summaryUnknown', 'The server did not say whether push is set up.');
  if (setup && setup !== 'failed' && setup.configured !== null) {
    const good = setup.configured && !setup.misconfigured && setup.firebaseInit !== 'failed';
    tone = good ? 'ok' : 'bad';
    text = good
      ? setup.projectId
        ? t('sysAdmin.pushCheck.summaryOk', 'Push is set up. Firebase project: {{id}}.', { id: setup.projectId })
        : t('sysAdmin.pushCheck.summaryOkNoId', 'Push is set up.')
      : t('sysAdmin.pushCheck.summaryBad', 'Push is not set up correctly on the server.');
  }
  return (
    <Card>
      <div data-testid="push-setup" data-tone={setup === null ? 'loading' : tone} className="flex flex-wrap items-center gap-3">
        <span className="text-[14px] font-semibold text-ink">{t('sysAdmin.pushCheck.summaryTitle', 'Push on the server')}</span>
        {setup === null ? <span className="text-[14px] text-muted">{t('sysAdmin.pushCheck.working', 'Checking…')}</span> : <StatusChip tone={tone}>{text}</StatusChip>}
      </div>
    </Card>
  );
}

const ROW_BOX: Record<Tone, string> = {
  ok: 'border-rule bg-tile',
  warn: 'border-amber/50 bg-tile',
  bad: 'border-alert/40 bg-accent-wash',
  neutral: 'border-rule bg-tile',
};

function useRowText(d: PushDiagnosis) {
  const { t, i18n } = useTranslation();
  const p = 'sysAdmin.pushCheck.';
  const when = (iso: string | null) => (iso ? formatDateTime(iso, i18n.language) : '');
  return (row: PushRow): { name: string; label: string; detail?: string } => {
    switch (row.id) {
      case 'key':
        return {
          name: t(`${p}rowKey`, 'Firebase key'),
          label: row.state === 'valid' ? t(`${p}keyValid`, 'Valid') : row.state === 'invalid' ? t(`${p}keyInvalid`, 'Not valid') : t(`${p}keyUnset`, 'Not set'),
          detail: row.state === 'invalid' ? t(`${p}keyInvalidWhy`, 'The server has a Firebase key, but it cannot be read.') : row.state === 'unset' ? t(`${p}keyUnsetWhy`, 'The server has no Firebase key, so no push can be sent.') : undefined,
        };
      case 'started':
        return { name: t(`${p}rowStarted`, 'Firebase started'), label: row.state === 'ok' ? t(`${p}startedOk`, 'Yes') : row.state === 'failed' ? t(`${p}startedFailed`, 'Failed') : t(`${p}startedSkipped`, 'Not tried') };
      case 'project':
        return {
          name: t(`${p}rowProject`, 'Firebase project'),
          label: row.state === 'match' ? t(`${p}projectMatch`, 'As expected') : row.state === 'differs' ? t(`${p}projectDiffers`, 'Different') : t(`${p}projectUnknown`, 'Not shown'),
          detail: [
            d.firebaseProjectId ? t(`${p}projectId`, 'Project id: {{id}}', { id: d.firebaseProjectId }) : '',
            row.state === 'differs' ? t(`${p}projectWarn`, 'Expected {{expected}}. The server uses another project, so phones may get nothing.', { expected: EXPECTED_FIREBASE_PROJECT }) : '',
          ].filter(Boolean).join(' ') || undefined,
        };
      case 'phones': {
        const revoked = d.devices.platforms.length
          ? t(`${p}phonesDetail`, '{{revoked}} revoked. Types: {{platforms}}.', { revoked: d.devices.revoked, platforms: d.devices.platforms.join(', ') })
          : t(`${p}phonesDetailShort`, '{{revoked}} revoked.', { revoked: d.devices.revoked });
        const seen = d.devices.lastSeen ? t(`${p}lastSeen`, 'Last seen {{when}}.', { when: when(d.devices.lastSeen) }) : '';
        return {
          name: t(`${p}rowPhones`, 'Phones registered'),
          label: row.state === 'some' ? t(`${p}phonesSome`, '{{count}} active', { count: d.devices.active }) : t(`${p}phonesNone`, 'None active'),
          detail: [revoked, seen, row.state === 'none' ? t(`${p}phonesNoneWhy`, 'The person has to open the app and allow notifications.') : ''].filter(Boolean).join(' '),
        };
      }
      case 'prefs': {
        const on = t(`${p}on`, 'on');
        const off = t(`${p}off`, 'off');
        return {
          name: t(`${p}rowPrefs`, 'Preferences'),
          label: row.state === 'on' ? t(`${p}prefsOn`, 'Push is on') : row.state === 'off' ? t(`${p}prefsOff`, 'Push is off') : t(`${p}prefsNoReminders`, 'Reminders are off'),
          detail: t(`${p}prefsDetail`, 'Appointment reminders: {{appt}}. Medication reminders: {{med}}.', { appt: d.prefs.appointmentReminders ? on : off, med: d.prefs.medicationReminders ? on : off }),
        };
      }
      case 'quiet':
        return {
          name: t(`${p}rowQuiet`, 'Quiet hours'),
          label: row.state === 'active' ? t(`${p}quietActive`, 'Active now') : t(`${p}quietInactive`, 'Not active now'),
          detail: row.state === 'active' ? t(`${p}quietWhy`, 'Pushes are held back during quiet hours.') : undefined,
        };
      default: {
        const codes = d.send.errorCodes.length ? t(`${p}errorCodes`, 'Error codes: {{codes}}', { codes: d.send.errorCodes.join(', ') }) : '';
        const counts = d.send.attempted ? t(`${p}sendCounts`, 'Sent {{sent}}, failed {{failed}}.', { sent: d.send.sent, failed: d.send.failed }) : '';
        const reason = row.state.startsWith('skipped:') ? t(`${p}skip_${row.state.slice(8)}`, t(`${p}skip_unknown`, 'The server skipped the send.')) : '';
        return {
          name: t(`${p}rowSend`, 'Test push'),
          label: row.state === 'sent' ? t(`${p}sendSent`, 'Sent') : row.state === 'failed' ? t(`${p}sendFailed`, 'Failed') : row.state === 'checkOnly' ? t(`${p}sendCheckOnly`, 'Not sent (check only)') : t(`${p}sendSkipped`, 'Not sent'),
          detail: [counts, codes, reason].filter(Boolean).join(' ') || undefined,
        };
      }
    }
  };
}

function Result({ diagnosis, sendRequested }: { diagnosis: PushDiagnosis; sendRequested: boolean }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const text = useRowText(diagnosis);
  const rows = buildPushRows(diagnosis, sendRequested);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(diagnosis, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked: nothing to do */ }
  };

  return (
    <Card>
      <SectionTitle
        aside={
          <Button variant="secondary" onClick={copy}>
            {copied ? t('sysAdmin.pushCheck.copied', 'Copied') : t('sysAdmin.pushCheck.copy', 'Copy result')}
          </Button>
        }
      >
        {t('sysAdmin.pushCheck.resultTitle', 'Result')}
      </SectionTitle>
      <ul className="grid gap-2" data-testid="push-rows">
        {rows.map((row) => {
          const r = text(row);
          return (
            <li key={row.id} data-testid={`push-row-${row.id}`} data-tone={row.tone} className={`flex min-h-12 flex-col gap-1 rounded-tile border p-3 ${ROW_BOX[row.tone]}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[14px] font-semibold text-ink">{r.name}</span>
                <StatusChip tone={row.tone}>{r.label}</StatusChip>
              </div>
              {r.detail ? <p className="text-[14px] text-muted">{r.detail}</p> : null}
            </li>
          );
        })}
      </ul>
      {diagnosis.hint ? (
        <div data-testid="push-hint" className="mt-4 rounded-tile border border-brass/50 bg-wash p-4">
          <p className="text-[14px] font-semibold text-ink">{t('sysAdmin.pushCheck.hintTitle', 'What the server suggests')}</p>
          <p className="mt-1 text-[14px] text-ink">{diagnosis.hint}</p>
        </div>
      ) : null}
      <p className="mt-3 text-[14px] text-muted">{t('sysAdmin.pushCheck.copyNote', 'The copied result holds no secrets.')}</p>
    </Card>
  );
}

export default function PushCheck() {
  const { t } = useTranslation();
  const router = useRouter();
  const setup = usePushSetup();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [waking, setWaking] = useState(false);
  const [error, setError] = useState<PushCallError | null>(null);
  const [result, setResult] = useState<{ d: PushDiagnosis; send: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const trimmed = email.trim();
  const invalid = !EMAIL_RE.test(trimmed);

  const run = async (send: boolean) => {
    setConfirming(false);
    setTouched(true);
    if (invalid || busy) return;
    setBusy(true);
    setError(null);
    setWaking(false);
    timer.current = setTimeout(() => setWaking(true), WAKING_MS);
    try {
      const res = await api.post('/system-admin/push/test', { email: trimmed, send });
      setResult({ d: normalizePushDiagnosis(res.data), send });
    } catch (e) {
      const kind = pushErrorKind(e);
      if (kind === 'unauthorized') { router.replace('/login'); return; }
      setResult(null);
      setError(kind);
    } finally {
      if (timer.current) clearTimeout(timer.current);
      setWaking(false);
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => { e.preventDefault(); void run(false); };
  const askSend = () => { setTouched(true); if (!invalid) setConfirming(true); };

  const errText: Record<PushCallError, string> = {
    rateLimit: t('sysAdmin.pushCheck.errRate', 'Too many checks. Try again in a minute.'),
    forbidden: t('sysAdmin.pushCheck.errForbidden', 'Your account is not allowed to run this check.'),
    network: t('sysAdmin.pushCheck.errNetwork', 'Could not reach the server. It may still be waking up. Try again in a moment.'),
    other: t('sysAdmin.pushCheck.errOther', 'The check failed. Try again.'),
  };

  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <PageHead title={t('sysAdmin.pushCheck.title', 'Push check')} lede={t('sysAdmin.pushCheck.lede', 'Find out why a person is not getting push notifications on their phone.')} />
      <SetupSummary setup={setup} />
      <Card>
        <form onSubmit={onSubmit} noValidate className="grid gap-3">
          <Field
            id="push-email"
            label={t('sysAdmin.pushCheck.emailLabel', 'Account email')}
            hint={t('sysAdmin.pushCheck.emailHint', 'The email the person signs in with.')}
            error={touched && invalid ? t('sysAdmin.pushCheck.emailInvalid', 'Enter a valid email address.') : undefined}
          >
            <Input id="push-email" type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} value={email} onChange={(e) => { setEmail(e.target.value); setConfirming(false); }} />
          </Field>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" loading={busy && !confirming} disabled={busy} className="w-full sm:w-auto">
              {t('sysAdmin.pushCheck.checkOnly', 'Check only')}
            </Button>
            <Button type="button" variant="secondary" disabled={busy} onClick={askSend} className="w-full sm:w-auto">
              {t('sysAdmin.pushCheck.sendTest', 'Send a test push')}
            </Button>
          </div>
          {confirming ? (
            <div role="alertdialog" aria-label={t('sysAdmin.pushCheck.sendTest', 'Send a test push')} data-testid="push-confirm" className="grid gap-3 rounded-tile border border-amber/50 bg-wash p-3">
              <p className="text-[14px] text-ink">{t('sysAdmin.pushCheck.confirmLine', 'This sends one real notification to this person’s phone.')}</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button type="button" onClick={() => void run(true)} className="w-full sm:w-auto">{t('sysAdmin.pushCheck.confirmSend', 'Yes, send it')}</Button>
                <Button type="button" variant="quiet" onClick={() => setConfirming(false)} className="w-full sm:w-auto">{t('sysAdmin.pushCheck.cancel', 'Cancel')}</Button>
              </div>
            </div>
          ) : null}
        </form>
        <div aria-live="polite" className="mt-3 grid gap-2">
          {busy && waking ? <p data-testid="push-waking" className="rounded-control border border-amber/50 bg-wash px-3 py-2 text-[14px] text-ink">{t('sysAdmin.pushCheck.waking', 'Waking the server, please wait. This can take up to a minute.')}</p> : null}
          {error ? <p role="alert" data-testid="push-error" className="rounded-control border border-alert/40 bg-accent-wash px-3 py-2 text-[14px] text-alert">{errText[error]}</p> : null}
        </div>
      </Card>
      {result ? <Result diagnosis={result.d} sendRequested={result.send} /> : null}
    </div>
  );
}
