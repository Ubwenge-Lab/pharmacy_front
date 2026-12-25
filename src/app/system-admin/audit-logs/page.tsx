'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, Field, Input, SkeletonRows, Tag, inputClasses } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import { ENTITY_TYPES, EMPTY_FILTERS, fetchAuditPage, type AuditFilters, type AuditRow } from '@/lib/auditLogs';

/** Kigali is the working time zone (see docs/TIMEZONE.md on the back-end). */
const stamp = (iso: string | null, lang: string) => {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  const locale = lang === 'fr' ? 'fr-RW' : lang === 'rw' ? 'rw-RW' : 'en-GB';
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Kigali' }).format(d);
  } catch {
    return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Kigali' }).format(d);
  }
};

export default function SystemAdminAuditLogsPage() {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'en').split('-')[0];
  const [draft, setDraft] = useState<AuditFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<AuditFilters>(EMPTY_FILTERS);
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [total, setTotal] = useState(0);
  const [next, setNext] = useState<string | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [more, setMore] = useState(false);
  const [moreError, setMoreError] = useState(false);
  const run = useRef(0);

  const load = useCallback(async (filters: AuditFilters) => {
    const id = ++run.current;
    setState('loading');
    try {
      const page = await fetchAuditPage(filters, null);
      if (id !== run.current) return;
      setRows(page.rows);
      setTotal(page.total);
      setNext(page.next);
      setState('ready');
    } catch {
      if (id !== run.current) return;
      setState('error');
    }
  }, []);

  useEffect(() => {
    void load(applied);
  }, [applied, load]);

  const loadMore = async () => {
    if (!next || more) return;
    const id = run.current;
    setMore(true);
    setMoreError(false);
    try {
      const page = await fetchAuditPage(applied, next);
      if (id !== run.current) return;
      setRows((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        return [...prev, ...page.rows.filter((r) => !seen.has(r.id))];
      });
      setTotal(page.total);
      setNext(page.next);
    } catch {
      setMoreError(true);
    } finally {
      setMore(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setApplied({ ...draft });
  };
  const reset = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
  };
  const filtered = Object.values(applied).some(Boolean);
  const set = (k: keyof AuditFilters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  const outcomeTag = (r: AuditRow) =>
    r.outcome ? <Tag tone={r.outcome === 'SUCCESS' ? 'positive' : 'alert'}>{r.outcome === 'SUCCESS' ? t('sysAdmin.audit.success') : t('sysAdmin.audit.failure')}</Tag> : null;
  const entityLabel = (r: AuditRow) => `${r.entityType ?? '-'}${r.entityId ? ` (${r.entityId.slice(0, 8)})` : ''}`;
  const actorLabel = (r: AuditRow) => r.actorEmail ?? '-';

  return (
    <div className="space-y-4">
      <PageHeader title={t('sysAdmin.audit.title')} lede={t('sysAdmin.audit.lede')} />

      <form onSubmit={submit} aria-label={t('sysAdmin.audit.filters')} className="rounded-tile border border-rule bg-tile p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field id="al-action" label={t('sysAdmin.audit.action')}>
            <Input id="al-action" value={draft.action} onChange={set('action')} placeholder={t('sysAdmin.audit.actionPh')} maxLength={60} />
          </Field>
          <Field id="al-actor" label={t('sysAdmin.audit.actor')}>
            <Input id="al-actor" value={draft.actor} onChange={set('actor')} placeholder={t('sysAdmin.audit.actorPh')} maxLength={80} />
          </Field>
          <Field id="al-entity" label={t('sysAdmin.audit.entity')}>
            <select id="al-entity" value={draft.entity} onChange={set('entity')} className={inputClasses}>
              <option value="">{t('sysAdmin.audit.entityAll')}</option>
              {ENTITY_TYPES.map((e) => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </Field>
          <Field id="al-from" label={t('sysAdmin.audit.from')}>
            <Input id="al-from" type="date" value={draft.from} max={draft.to || undefined} onChange={set('from')} />
          </Field>
          <Field id="al-to" label={t('sysAdmin.audit.to')}>
            <Input id="al-to" type="date" value={draft.to} min={draft.from || undefined} onChange={set('to')} />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button type="submit">{t('sysAdmin.audit.apply')}</Button>
          <Button type="button" variant="quiet" onClick={reset} disabled={!filtered && !Object.values(draft).some(Boolean)}>
            {t('sysAdmin.audit.reset')}
          </Button>
          <span className="ml-auto text-[12px] text-muted">{t('sysAdmin.audit.kigali')}</span>
        </div>
      </form>

      {state === 'loading' && <SkeletonRows rows={6} />}

      {state === 'error' && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-accent/30 bg-accent-wash px-4 py-3 text-[14px] text-alert">
          <span>{t('sysAdmin.audit.error')}</span>
          <Button variant="secondary" onClick={() => void load(applied)}>
            {t('sysAdmin.audit.retry')}
          </Button>
        </div>
      )}

      {state === 'ready' && rows.length === 0 && (
        <div className="rounded-tile border border-rule bg-tile">
          <EmptyState
            title={filtered ? t('sysAdmin.audit.emptyTitle') : t('sysAdmin.audit.noneTitle')}
            description={filtered ? t('sysAdmin.audit.emptyBody') : t('sysAdmin.audit.noneBody')}
            action={
              filtered ? (
                <Button variant="secondary" onClick={reset}>
                  {t('sysAdmin.audit.reset')}
                </Button>
              ) : undefined
            }
          />
        </div>
      )}

      {state === 'ready' && rows.length > 0 && (
        <>
          {/* Phones: one card per entry. */}
          <ul aria-label={t('sysAdmin.audit.list')} className="flex flex-col gap-3 md:hidden">
            {rows.map((r) => (
              <li key={r.id} className="rounded-tile border border-rule bg-tile p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 break-words font-mono text-[12px] font-semibold text-ink">{r.action}</p>
                  {outcomeTag(r)}
                </div>
                <p className="mt-1 text-[14px] text-muted tabular-nums">{stamp(r.createdAt, lang)}</p>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[14px]">
                  <dt className="text-muted">{t('sysAdmin.audit.who')}</dt>
                  <dd className="min-w-0 break-all text-ink">
                    {actorLabel(r)}
                    {r.actorRole && <span className="block text-[12px] text-muted">{r.actorRole}</span>}
                  </dd>
                  <dt className="text-muted">{t('sysAdmin.audit.entityCol')}</dt>
                  <dd className="min-w-0 break-all text-ink">{entityLabel(r)}</dd>
                </dl>
              </li>
            ))}
          </ul>

          {/* Tablet and up: a table. */}
          <div className="hidden overflow-x-auto rounded-tile border border-rule bg-tile md:block">
            <table className="w-full text-left text-[14px]">
              <caption className="sr-only">{t('sysAdmin.audit.list')}</caption>
              <thead className="border-b border-rule bg-canvas text-[12px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2.5 font-semibold">{t('sysAdmin.audit.when')}</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">{t('sysAdmin.audit.what')}</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">{t('sysAdmin.audit.who')}</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">{t('sysAdmin.audit.entityCol')}</th>
                  <th scope="col" className="px-3 py-2.5 font-semibold">{t('sysAdmin.audit.outcome')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {rows.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="whitespace-nowrap px-3 py-2.5 tabular-nums text-muted">{stamp(r.createdAt, lang)}</td>
                    <td className="px-3 py-2.5 font-mono text-[12px] font-semibold text-ink">{r.action}</td>
                    <td className="px-3 py-2.5">
                      <span className="break-all text-ink">{actorLabel(r)}</span>
                      {r.actorRole && <span className="block text-[12px] text-muted">{r.actorRole}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-ink">{entityLabel(r)}</td>
                    <td className="px-3 py-2.5">{outcomeTag(r)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col items-center gap-2 pb-2">
            <p role="status" className="text-[14px] text-muted">
              {t('sysAdmin.audit.showing', { shown: rows.length, total: Math.max(total, rows.length) })}
            </p>
            {moreError && (
              <p role="alert" className="text-[14px] text-alert">
                {t('sysAdmin.audit.error')}
              </p>
            )}
            {next && (
              <Button variant="secondary" onClick={() => void loadMore()} loading={more}>
                {moreError ? t('sysAdmin.audit.retry') : t('sysAdmin.audit.loadMore')}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
