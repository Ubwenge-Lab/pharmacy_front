'use client';

import { useTranslation } from 'react-i18next';
import { useEffect, useRef, useState } from 'react';
import { PaperAirplaneIcon } from '@heroicons/react/24/outline';
import { currentUserId, useChatRoom, type ChatStatus } from '@/lib/chat';

const STATUS_LABEL: Record<ChatStatus, string> = {
  connecting: 'Connecting',
  live: 'Live',
  offline: 'Reconnecting',
  closed: 'Closed',
};

/**
 * Message thread for one appointment. Shared by the doctor and patient portals:
 * history comes from the API, new messages arrive over the chat socket, and the
 * sender is whoever holds the signed-in token.
 */
export default function ChatThread({
  appointmentId,
  title,
  subtitle,
  onBack,
}: {
  appointmentId: string;
  title: string;
  subtitle?: string;
  onBack?: () => void;
}) {
  const { t } = useTranslation();
  const { messages, status, loading, closedReason, sendError, send } = useChatRoom(appointmentId);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const me = currentUserId();

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [messages.length]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    const ok = await send(draft);
    if (ok) setDraft('');
    setSending(false);
  };

  const canSend = status === 'live' && !sending && draft.trim().length > 0;

  return (
    <section className="flex min-h-0 flex-1 flex-col" aria-label={`Conversation: ${title}`}>
      <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
        {onBack && (
          <button type="button" onClick={onBack} className="min-h-[44px] pr-2 text-[12px] font-semibold text-action lg:hidden">
            {t('lfChatThread.back', 'Back')}
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-display text-[19px] leading-tight text-ink">{title}</h2>
          {subtitle && <p className="truncate text-[12px] text-muted">{subtitle}</p>}
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${status === 'live' ? 'bg-wash text-action' : 'bg-canvas text-muted'}`}
          data-testid="chat-status"
        >
          {STATUS_LABEL[status]}
        </span>
      </div>

      <div className="min-h-[240px] flex-1 space-y-2 overflow-y-auto bg-canvas/50 p-4" data-testid="chat-messages">
        {loading && <p className="text-[12px] text-muted">{t('lfChatThread.loadingMessages', 'Loading messages...')}</p>}
        {!loading && closedReason && (
          <p role="status" className="rounded-control border border-rule bg-tile px-3 py-2 text-[12px] text-muted">{closedReason}</p>
        )}
        {!loading && !closedReason && messages.length === 0 && (
          <p className="py-8 text-center text-[14px] text-muted">{t('lfChatThread.noMessagesYetSayHello', 'No messages yet. Say hello below.')}</p>
        )}
        {messages.map((m) => {
          const mine = m.senderId === me;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[78%] rounded-tile px-3 py-2 text-[14px] leading-relaxed ${mine ? 'bg-action text-white' : 'border border-rule bg-tile text-ink'}`}>
                <p className="whitespace-pre-wrap break-words">{m.content}</p>
                <p className={`mt-1 text-[12px] tabular-nums ${mine ? 'text-white/70' : 'text-muted'}`}>
                  {new Date(m.createdAt).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="border-t border-rule p-3">
        {sendError && <p role="alert" className="mb-2 text-[12px] text-alert">{sendError}</p>}
        <div className="flex items-end gap-2">
          <label htmlFor="chat-draft" className="sr-only">{t('lfChatThread.message', 'Message')}</label>
          <textarea
            id="chat-draft"
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void submit(e as unknown as React.FormEvent); } }}
            disabled={status === 'closed'}
            placeholder={status === 'closed' ? t('lfChatThread.chatIsClosed', 'Chat is closed') : t('lfChatThread.writeAMessage', 'Write a message')}
            className="max-h-32 min-h-[44px] flex-1 resize-none rounded-control border border-rule bg-tile px-3 py-2.5 text-[14px] text-ink placeholder:text-muted focus:border-action focus:outline-none focus:ring-2 focus:ring-action/30 disabled:opacity-50 disabled:cursor-not-allowed"
          />
          <button
            type="submit"
            disabled={!canSend}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-control bg-action text-white transition-colors duration-100 hover:bg-action-press active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            aria-label={t('lfChatThread.sendMessage', 'Send message')}
          >
            <PaperAirplaneIcon className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </form>
    </section>
  );
}
