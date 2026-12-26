'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { intlLocale, tr } from '@/lib/tr';
import api, { unwrapData } from '@/lib/api';
import { notifyError } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';
import PageHeader from '@/components/shell/PageHeader';
import { Panel } from '@/components/ui';
import { btnGhost, btnPrimary, field, label, ListFooter } from '@/components/hospital/portalKit';
import { useTranslation } from 'react-i18next';

interface StaffMessage {
  id: string;
  content: string;
  createdAt: string;
  sender?: { id?: string; firstName?: string; lastName?: string; role?: string } | null;
}

const formatTime = (ts: string) => {
  const d = new Date(ts);
  return Number.isNaN(d.getTime())
    ? tr('hosB.notRecorded', 'Not recorded')
    : d.toLocaleString(intlLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

export default function NurseMessagesPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();
  const [messages, setMessages] = useState<StaffMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => {
    if (!hospitalId) {
      setLoading(false);
      return;
    }
    api
      .get(`/hospitals/${hospitalId}/messages`)
      .then((res) => {
        setMessages(unwrapData<StaffMessage>(res.data));
        setError(false);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [hospitalId]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }); }, [messages]);

  const send = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || !hospitalId) return;
    setSending(true);
    try {
      await api.post(`/hospitals/${hospitalId}/messages`, { content: inputText });
      setInputText('');
      load();
    } catch (err) {
      notifyError(err, t('hosC.messageNotSent', 'Message could not be sent'));
    } finally {
      setSending(false);
    }
  };

  const last = messages[messages.length - 1];

  return (
    <div className="mx-auto max-w-4xl space-y-3">
      <PageHeader
        eyebrow={t('hosB.nurseTeam', 'Nurse - team')}
        title={t('hosB.messages', 'Messages')}
        lede={t('hosB.theStaffChannelForThis', 'The staff channel for this hospital. Everyone on duty can read what you post here.')}
        facts={[
          { label: t('hosB.channel', 'Channel'), value: 'All staff' },
          { label: t('hosB.messages', 'Messages'), value: loading ? '-' : String(messages.length) },
          { label: t('hosB.latest', 'Latest'), value: loading ? '-' : last ? formatTime(last.createdAt) : t('hosB.notRecorded', 'Not recorded') },
        ]}
      />

      <Panel className="flex flex-col overflow-hidden p-0">
        <div className="max-h-[56vh] min-h-[260px] flex-1 space-y-3 overflow-y-auto p-4">
          {loading ? (
            [0, 1, 2].map((k) => <div key={k} className="h-12 animate-pulse rounded-control bg-canvas" />)
          ) : error ? (
            <div className="py-8 text-center">
              <p className="text-[14px] text-ink">{t('hosB.messagesDidNotLoad', 'Messages did not load.')}</p>
              <button onClick={() => { setLoading(true); load(); }} className={`${btnGhost} mt-2`}>{t('hosB.tryAgain', 'Try again')}</button>
            </div>
          ) : messages.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-[14px] font-semibold text-ink">{t('hosB.noMessagesInTheStaff', 'No messages in the staff channel yet.')}</p>
              <p className="mt-1 text-[12px] text-muted">{t('hosB.postTheFirstMessageBelow', 'Post the first message below.')}</p>
            </div>
          ) : (
            messages.map((msg) => {
              const name = [msg.sender?.firstName, msg.sender?.lastName].filter(Boolean).join(' ') || t('hosB.staffMember', 'Staff member');
              return (
                <div key={msg.id} className="max-w-[85%]">
                  <p className="text-[12px] text-muted">
                    <span className="font-semibold text-ink">{name}</span>
                    {msg.sender?.role ? ` - ${msg.sender.role.toLowerCase().replace(/_/g, ' ')}` : ''} - {formatTime(msg.createdAt)}
                  </p>
                  <p className="mt-0.5 whitespace-pre-wrap rounded-control border border-rule bg-canvas px-3 py-2 text-[14px] leading-relaxed text-ink">
                    {msg.content}
                  </p>
                </div>
              );
            })
          )}
          <div ref={endRef} />
        </div>

        <form onSubmit={send} className="flex items-end gap-2 border-t border-rule p-3">
          <div className="min-w-0 flex-1">
            <label htmlFor="msg-input" className={label}>{t('hosB.message', 'Message')}</label>
            <input id="msg-input" value={inputText} onChange={(e) => setInputText(e.target.value)} placeholder={t('hosB.writeToAllStaff', 'Write to all staff')} className={field} />
          </div>
          <button type="submit" disabled={!inputText.trim() || sending} className={btnPrimary}>{sending ? t('hosB.sending', 'Sending...') : t('hosB.send', 'Send')}</button>
        </form>

        <div className="border-t border-rule px-3 py-2">
          <ListFooter noun="messages" shown={messages.length} total={messages.length} />
        </div>
      </Panel>
    </div>
  );
}
