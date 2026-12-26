'use client';

import { appointmentInstant, formatKigaliDate } from '@/lib/time';
import { tr, uiLang } from '@/lib/tr';
import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { MagnifyingGlassIcon, ChatBubbleLeftRightIcon, ArrowPathIcon } from '@heroicons/react/24/outline';
import { api, unwrapData } from '@/lib/api';
import PageHeader from '@/components/shell/PageHeader';
import ChatThread from '@/components/chat/ChatThread';

// Conversations are per appointment: the doctor and the patient on a booking can
// message each other (GET /chat/:appointmentId/history + the /chat socket).

interface BackendAppointment {
  id: string;
  date: string;
  status: string;
  reason?: string;
  patient?: { firstName?: string; lastName?: string };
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
    name: `${a.patient?.firstName ?? ''} ${a.patient?.lastName ?? ''}`.trim() || tr('hosB.patient', 'Patient'),
    reason: a.reason ?? tr('hosB.appointment', 'Appointment'),
    date: a.date,
    status: a.status,
  };
}

function MessagesInner() {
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
      setError(err?.response?.data?.message ?? err?.message ?? t('hosB.couldNotLoadConversations', 'Could not load conversations.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? items.filter((c) => c.name.toLowerCase().includes(q) || c.reason.toLowerCase().includes(q)) : items;
  }, [items, search]);

  const active = items.find((c) => c.id === activeId) ?? null;
  const select = (id: string | null) =>
    router.replace(id ? `/hospital/doctor/messages?appointment=${id}` : '/hospital/doctor/messages', { scroll: false });

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 lg:p-6">
      <PageHeader
        eyebrow={t('chat.eyebrowDoctor', 'Doctor - Messages')}
        title={t('chat.pageTitle', 'Messages')}
        lede={t('chat.pageLedeDoctor', 'Talk with a patient about an appointment you share.')}
        facts={[
          { label: t('chat.conversations', 'Conversations'), value: loading ? '-' : String(items.length) },
          { label: t('chat.open', 'Open'), value: active ? active.name : t('hosB.none', 'None') },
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
                placeholder={t('chat.searchPatients', 'Search patients')}
                aria-label={t('hosB.searchConversations', 'Search conversations')}
                className="h-11 w-full rounded-control border border-rule bg-tile pl-9 pr-3 text-[14px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 sm:h-9"
              />
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <div className="space-y-3 p-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="animate-pulse space-y-1.5">
                    <div className="h-3 w-32 rounded bg-rule" />
                    <div className="h-2.5 w-48 rounded bg-rule" />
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
              <p className="px-5 py-8 text-center text-[14px] text-muted">
                {items.length === 0 ? t('hosB.noAppointmentsYetSoNo', 'No appointments yet, so no conversations to open.') : t('hosB.noConversationMatchesThatSearch', 'No conversation matches that search.')}
              </p>
            ) : (
              <ul className="divide-y divide-rule">
                {filtered.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => select(c.id)}
                      aria-current={c.id === activeId ? 'true' : undefined}
                      className={`flex min-h-[56px] w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors duration-100 hover:bg-canvas ${c.id === activeId ? 'bg-wash shadow-[inset_2px_0_0_var(--color-action)]' : ''}`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold text-ink">{c.name}</span>
                        <span className="block truncate text-[12px] text-muted">{c.reason}</span>
                      </span>
                      <span className="shrink-0 text-[12px] text-muted">
                        {formatKigaliDate(appointmentInstant(c), uiLang(), { year: false })}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {!loading && !error && (
            <p className="border-t border-rule px-4 py-2 text-[12px] text-muted">{t('hosB.endOfConversationsLengthOf', { defaultValue: 'End of conversations - {{length}} of {{length2}}', length: filtered.length, length2: items.length })}</p>
          )}
        </aside>

        <div className={`${active ? 'flex' : 'hidden lg:flex'} min-w-0 flex-1 flex-col`}>
          {active ? (
            <ChatThread
              key={active.id}
              appointmentId={active.id}
              title={active.name}
              subtitle={`${active.reason} - ${formatKigaliDate(appointmentInstant(active))}`}
              onBack={() => select(null)}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
              <div className="mb-4 grid h-14 w-14 place-items-center rounded-full bg-wash">
                <ChatBubbleLeftRightIcon className="h-6 w-6 text-action" aria-hidden />
              </div>
              <h3 className="font-display text-[19px] text-ink">{t('chat.chooseTitle', 'Choose a conversation')}</h3>
              <p className="mt-1 max-w-xs text-[14px] leading-relaxed text-muted">
                {t('chat.chooseHintDoctor', 'Pick a patient on the left to read and send messages.')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DoctorMessagesPage() {
  return (
    <Suspense fallback={null}>
      <MessagesInner />
    </Suspense>
  );
}
