'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { REQUEST_ID_EXAMPLE, REQUEST_ID_RE, formatDateTime, normalizeLookup } from '@/lib/systemAdmin';
import {
  Card,
  ErrorState,
  NotPermitted,
  PageHead,
  SectionTitle,
  Skeleton,
  StatusChip,
  btnPrimary,
  btnSecondary,
  useSysAdminResource,
} from '@/components/system-admin/kit';

function ErrorLookup() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const params = useSearchParams();
  const urlId = (params.get('requestId') ?? '').trim();
  const [input, setInput] = useState(urlId);
  const [touched, setTouched] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setInput(urlId);
  }, [urlId]);

  const urlValid = REQUEST_ID_RE.test(urlId);
  const r = useSysAdminResource({
    path: '/system-admin/errors/lookup',
    normalize: (raw) => normalizeLookup(raw, urlId),
    params: { requestId: urlId },
    enabled: urlValid,
  });

  const trimmed = input.trim();
  const inputValid = REQUEST_ID_RE.test(trimmed);
  const showInvalid = (touched || (urlId !== '' && !urlValid)) && !(inputValid && trimmed !== '') ;
  const validationMsg = trimmed === ''
    ? t('sysAdmin.errors.required', 'Enter the request id from the error message.')
    : t('sysAdmin.errors.invalid', 'A request id is 8 to 128 characters: letters, numbers, dot, dash or underscore. No spaces.');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!inputValid) return;
    router.replace(`/system-admin/errors?requestId=${encodeURIComponent(trimmed)}`);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(urlId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const d = r.data;

  return (
    <div className="space-y-6">
      <PageHead
        title={t('sysAdmin.errors.title', 'Error lookup')}
        lede={t('sysAdmin.errors.lede', 'Paste the request id shown with an error (or in the x-request-id response header) to find the matching error report and recorded actions.')}
      />

      <Card>
        <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="min-w-0 flex-1">
            <label htmlFor="requestId" className="text-sm font-semibold text-ink">{t('sysAdmin.errors.label', 'Request id')}</label>
            <input
              id="requestId"
              name="requestId"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onBlur={() => input !== '' && setTouched(true)}
              placeholder={REQUEST_ID_EXAMPLE}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={showInvalid || undefined}
              aria-describedby="requestId-help"
              className={`mt-1 min-h-11 w-full rounded-control border bg-tile px-3 font-mono text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action ${showInvalid ? 'border-alert' : 'border-rule-strong'}`}
            />
            <p id="requestId-help" className={`mt-1 text-sm ${showInvalid ? 'text-alert' : 'text-muted'}`} role={showInvalid ? 'alert' : undefined}>
              {showInvalid ? validationMsg : t('sysAdmin.errors.example', 'Example: {{example}}', { example: REQUEST_ID_EXAMPLE })}
            </p>
          </div>
          <button type="submit" className={`${btnPrimary} sm:mt-6`} disabled={r.refreshing && urlValid}>
            {t('sysAdmin.errors.search', 'Look up')}
          </button>
        </form>
      </Card>

      {urlValid && r.status === 'loading' && (
        <div role="status" aria-label={t('sysAdmin.common.loading', 'Loading…')} className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      )}
      {urlValid && r.status === 'forbidden' && <NotPermitted />}
      {urlValid && r.status === 'error' && (
        <ErrorState message={r.error} onRetry={() => void r.refresh()} />
      )}

      {urlValid && r.status === 'ready' && d && (
        <>
          <Card index={0}>
            <SectionTitle>{t('sysAdmin.errors.resultFor', 'Result')}</SectionTitle>
            <div className="flex flex-wrap items-center gap-3">
              <code className="break-all rounded-control bg-canvas px-2 py-1 font-mono text-sm text-ink">{d.requestId}</code>
              <button type="button" onClick={() => void copy()} className={btnSecondary}>
                {copied ? t('sysAdmin.errors.copied', 'Copied') : t('sysAdmin.errors.copy', 'Copy id')}
              </button>
              <span role="status" className="sr-only">{copied ? t('sysAdmin.errors.copied', 'Copied') : ''}</span>
            </div>
            <div className="mt-4">
              {d.sentryUrl ? (
                <a href={d.sentryUrl} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
                  {t('sysAdmin.errors.openSentry', 'Open in error tracker')}
                  <span className="sr-only"> {t('sysAdmin.errors.newTab', '(opens in a new tab)')}</span>
                </a>
              ) : (
                <>
                  <button type="button" disabled aria-describedby="sentry-why" className={btnPrimary}>
                    {t('sysAdmin.errors.openSentry', 'Open in error tracker')}
                  </button>
                  <p id="sentry-why" className="mt-2 max-w-[60ch] text-sm text-muted">
                    {t('sysAdmin.errors.noSentry', 'No error-tracker link is available: the error tracker is not connected to this server. The recorded actions below still apply.')}
                  </p>
                </>
              )}
            </div>
          </Card>

          <Card index={1}>
            <SectionTitle>{t('sysAdmin.errors.auditTitle', 'Recorded actions with this id')}</SectionTitle>
            {d.auditLogs.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">{t('sysAdmin.errors.auditEmpty', 'No recorded actions carry this id. The request may not have changed anything, or the id may be mistyped.')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="block w-full border-collapse text-sm sm:table">
                  <thead className="max-sm:sr-only">
                    <tr className="text-left text-muted">
                      {[t('sysAdmin.errors.when', 'When'), t('sysAdmin.errors.action', 'Action'), t('sysAdmin.errors.outcome', 'Outcome'), t('sysAdmin.errors.actor', 'Role'), t('sysAdmin.errors.target', 'Target')].map((h) => (
                        <th key={h} scope="col" className="border-b border-rule px-3 py-2 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="block sm:table-row-group">
                    {d.auditLogs.map((a) => (
                      <tr key={a.id} className="block border-b border-rule py-2 last:border-b-0 sm:table-row sm:py-0">
                        <td data-label={t('sysAdmin.errors.when', 'When')} className="block px-3 py-1 before:mr-2 before:text-muted before:content-[attr(data-label)] sm:table-cell sm:py-3 sm:before:content-none text-ink">{formatDateTime(a.createdAt, i18n.language)}</td>
                        <td data-label={t('sysAdmin.errors.action', 'Action')} className="block px-3 py-1 before:mr-2 before:text-muted before:content-[attr(data-label)] sm:table-cell sm:py-3 sm:before:content-none font-mono text-[13px] text-ink">{a.action ?? '—'}</td>
                        <td data-label={t('sysAdmin.errors.outcome', 'Outcome')} className="block px-3 py-1 before:mr-2 before:text-muted before:content-[attr(data-label)] sm:table-cell sm:py-3 sm:before:content-none">
                          {a.outcome ? <StatusChip tone={/^SUCCESS$/i.test(a.outcome) ? 'ok' : 'bad'}>{a.outcome}</StatusChip> : '—'}
                        </td>
                        <td data-label={t('sysAdmin.errors.actor', 'Role')} className="block px-3 py-1 before:mr-2 before:text-muted before:content-[attr(data-label)] sm:table-cell sm:py-3 sm:before:content-none text-ink">{a.actorRole ?? '—'}</td>
                        <td data-label={t('sysAdmin.errors.target', 'Target')} className="block px-3 py-1 before:mr-2 before:text-muted before:content-[attr(data-label)] sm:table-cell sm:py-3 sm:before:content-none text-ink">
                          {a.targetType ? `${a.targetType}${a.targetId ? ` · ${a.targetId}` : ''}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}

export default function ErrorLookupPage() {
  return (
    <Suspense fallback={null}>
      <ErrorLookup />
    </Suspense>
  );
}
