'use client';

import { tr, uiLang } from '@/lib/tr';
import { appointmentInstant, formatKigaliDate, type AppointmentTimeFields } from '@/lib/time';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { MagnifyingGlassIcon, ChatBubbleLeftRightIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { api, unwrapData } from '@/lib/api';
import PageHeader from '@/components/shell/PageHeader';
import ChatThread from '@/components/chat/ChatThread';
import Link from 'next/link';
import { EmptyState, Skeleton, Tag } from '@/components/ui';

// Conversations are per appointment: the doctor and the patient on a booking can
// message each other (GET /chat/:appointmentId/history + the /chat socket).

interface BackendAppointment extends AppointmentTimeFields {
  id: string;
  date: string;
  status: string;
  reason?: string;
  doctor?: { firstName?: string | null; lastName?: string | null; specialization?: string | null };
}

interface Conversation {
  id: string;
  name: string;
  reason: string;
  date: string;
  status: string;
}

function toConversation(a: BackendAppointment): Conversation {
  return {
    id: a.id,
    name: `${a.doctor?.firstName ?? ''} ${a.doctor?.lastName ?? ''}`.trim() || tr('ptMessages.yourDoctor', 'Your doctor'),
    reason: a.reason ?? a.doctor?.specialization ?? tr('ptMessages.appointmentFallback', 'Appointment'),
    // a real instant (startsAt first), shown in Kigali time: the stored `date` digits depend on the storage mode
    date: appointmentInstant(a)?.toISOString() ?? a.date,
    status: a.status,
  };
}

function formatDate(value: string, withYear = false) {
  return formatKigaliDate(value, uiLang(), { year: withYear });
}

function PatientMessagesInner() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useSearchParams();
  const activeId = params.get('appointment');

  const [items, setItems] = useState<Conversation[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/appointments');
      const raw = unwrapData<BackendAppointment>(res.data);
      const usable = raw
        .filter((a) => a.status !== 'CANCELLED' && a.status !== 'NO_SHOW')
        .sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime());
      setItems(usable.map(toConversation));
    } catch (err: any) {
      setError(err?.response?.data?.message ?? err?.message ?? 'Could not load conversations.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? items.filter((c) => c.name.toLowerCase().includes(q) || c.reason.toLowerCase().includes(q)) : items;
  }, [items, search]);

  // One heading per doctor, newest conversation first inside and between groups.
  const groups = useMemo(() => {
    const byDoctor = new Map<string, Conversation[]>();
    for (const c of [...filtered].sort((a, b) => +new Date(b.date) - +new Date(a.date))) {
      byDoctor.set(c.name, [...(byDoctor.get(c.name) ?? []), c]);
    }
    return Array.from(byDoctor, ([name, list]) => ({ name, items: list }));
  }, [filtered]);

  const active = items.find((c) => c.id === activeId) ?? null;
  const select = (id: string | null) =>
    router.replace(id ? `/patient/messages?appointment=${id}` : '/patient/messages', { scroll: false });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('chat.eyebrowPatient', 'Patient - Messages')}
        title={t('chat.pageTitle', 'Messages')}
        lede={t('chat.pageLede', 'Message the doctor on an appointment you have booked.')}
        facts={[
          { label: t('chat.conversations', 'Conversations'), value: loading ? '-' : String(items.length) },
          { label: t('chat.open', 'Open'), value: active ? active.name : 'None' },
        ]}
      />

      <div className="flex min-h-[520px] overflow-hidden rounded-tile border border-rule bg-tile lg:h-[calc(100vh-300px)]">
        <aside className={`${active ? 'hidden lg:flex' : 'flex'} w-full shrink-0 flex-col border-r border-rule lg:w-80`}>
          <div className="border-b border-rule p-3">
            <div className="relative">
              <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('chat.search', 'Search doctors')}
                aria-label={t('ptMessages.searchConversations', 'Search conversations')}
                className="h-11 w-full rounded-control border border-rule bg-tile pl-9 pr-3 text-[14px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 sm:h-9"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <div className="divide-y divide-rule" role="status" aria-label={t('common.loading', 'Loading')}>
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-start justify-between gap-3 px-4 py-3">
                    <div className="flex-1 space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
                    <Skeleton className="h-5 w-16 rounded-full" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="space-y-2 p-5 text-center">
                <p className="text-[14px] text-muted">{error}</p>
                <button onClick={load} className="mx-auto flex min-h-[44px] items-center gap-1.5 text-[12px] font-semibold text-action">
                  <ArrowPathIcon className="h-4 w-4" aria-hidden /> {t('common.retry', 'Retry')}
                </button>
              </div>
            ) : filtered.length === 0 ? (
              items.length === 0 ? (
                <EmptyState
                  title={t('ptMessages.noConversationsYet', 'No conversations yet')}
                  description={t('ptMessages.bookAnAppointmentToStart', 'Book an appointment to start a conversation with a doctor.')}
                  action={
                    <Link href="/patient/appointments" className="inline-flex min-h-11 items-center rounded-control border border-rule-strong bg-tile px-4 text-[14px] font-semibold text-action hover:border-action hover:bg-wash">
                      {t('ptMessages.bookAnAppointment', 'Book an appointment')}
                    </Link>
                  }
                />
              ) : (
                <p className="px-5 py-8 text-center text-[14px] text-muted">{t('ptMessages.noConversationMatchesThatSearch', 'No conversation matches that search.')}</p>
              )
            ) : (
              <div>
                {groups.map((group) => (
                  <section key={group.name} aria-label={group.name}>
                    <h3 className="sticky top-0 z-10 flex items-baseline justify-between border-b border-rule bg-canvas px-4 py-1.5 text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">
                      <span className="truncate">{group.name}</span>
                      <span className="shrink-0 pl-2 normal-case tracking-normal">{group.items.length}</span>
                    </h3>
                    <ul className="divide-y divide-rule">
                      {group.items.map((c) => (
                        <li key={c.id}>
                          <button
                            type="button"
                            onClick={() => select(c.id)}
                            aria-current={c.id === activeId ? 'true' : undefined}
                            className={`flex min-h-[56px] w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors duration-100 hover:bg-canvas ${c.id === activeId ? 'bg-wash shadow-[inset_2px_0_0_var(--color-brass)]' : ''}`}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-[14px] font-semibold text-ink">{c.reason}</span>
                              <span className="block truncate text-[12px] text-muted">
                                {formatDate(c.date, true)} · {c.name}
                              </span>
                            </span>
                            <Tag tone={c.status === 'SCHEDULED' ? 'positive' : 'neutral'} className="shrink-0 !px-2 !text-[12px] capitalize">{c.status.toLowerCase().replace(/_/g, ' ')}</Tag>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
          </div>
          {!loading && !error && (
            <p className="border-t border-rule px-4 py-2 text-[12px] text-muted">{t('ptMessages.endOfConversations', 'End of conversations -')} {filtered.length} of {items.length}</p>
          )}
        </aside>

        <div className={`${active ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 flex-col`}>
          {active ? (
            <ChatThread
              key={active.id}
              appointmentId={active.id}
              title={active.name}
              subtitle={`${active.reason} - ${formatDate(active.date, true)}`}
              onBack={() => select(null)}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
              <div className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-wash">
                <ChatBubbleLeftRightIcon className="h-6 w-6 text-action" aria-hidden />
              </div>
              <h3 className="font-display text-[19px] text-ink">{t('chat.chooseTitle', 'Choose a conversation')}</h3>
              <p className="mt-1 max-w-xs text-[14px] leading-relaxed text-muted">
                {t('chat.chooseHint', 'Pick a doctor on the left to read and send messages.')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PatientMessagesPage() {
  return (
    <Suspense fallback={null}>
      <PatientMessagesInner />
    </Suspense>
  );
}
