'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import {
  PaperAirplaneIcon,
  MagnifyingGlassIcon,
  ChatBubbleLeftRightIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  ClockIcon,
} from '@heroicons/react/24/outline';
import api from '@/lib/api';
import { notifyError } from '@/lib/notify';
import { useHospitalId } from '@/lib/hospital';

const NAVY = 'var(--color-action-press)';

const formatTime = (ts: string) => {
  const d = new Date(ts);
  return isNaN(d.getTime()) ? ts : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

interface StaffMessage {
  id: string;
  content: string;
  createdAt: string;
  sender: { id: string; firstName?: string; lastName?: string; role?: string };
}

interface Channel {
  id: string;
  name: string;
  role: string;
  initials: string;
  lastMessage: string;
  timestamp: string;
}

export default function NurseMessagesPage() {
  const { t } = useTranslation();
  const hospitalId = useHospitalId();

  const [messages,  setMessages]  = useState<StaffMessage[]>([]);
  const [activeId,  setActiveId]  = useState<string | null>('staff-broadcast');
  const [inputText,  setInputText]  = useState('');
  const [search,  setSearch]  = useState('');
  const [sending,  setSending]  = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(() => {
  if (!hospitalId) return;
  api.get<any[]>(`/hospitals/${hospitalId}/messages`)
  .then((res) => setMessages(Array.isArray(res.data) ? res.data : []))
  .catch(() => {});
  }, [hospitalId]);

  useEffect(() => { loadMessages(); }, [loadMessages]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const handleSendMessage = async (e?: React.FormEvent) => {
  if (e) e.preventDefault();
  if (!inputText.trim() || !hospitalId) return;
  setSending(true);
  try {
  await api.post(`/hospitals/${hospitalId}/messages`, { content: inputText });
  setInputText('');
  loadMessages();
  } catch (err) {
  notifyError(err, 'Message could not be sent');
  } finally {
  setSending(false);
  }
  };

  const channels: Channel[] = [
  {
  id: 'staff-broadcast',
  name: 'Staff Channel',
  role: 'All Staff',
  initials: 'SC',
  lastMessage: messages.length > 0 ? messages[messages.length - 1].content : 'No messages yet',
  timestamp: messages.length > 0 ? messages[messages.length - 1].createdAt : new Date().toISOString(),
  },
  ];

  const filteredChannels = channels.filter((c) =>
  c.name.toLowerCase().includes(search.toLowerCase()) ||
  c.role.toLowerCase().includes(search.toLowerCase())
  );

  const activeChannel = channels.find((c) => c.id === activeId) ?? null;

  return (
  <div className="max-w-7xl mx-auto h-[calc(100vh-112px)] flex flex-col gap-4">
  {/* Page Hero */}
  <div className="rounded-tile px-6 sm:px-10 py-8 sm:py-10 flex items-center justify-between shrink-0" style={{ background: 'var(--color-wash)' }}>
  <div>
  <h1 className="text-3xl sm:font-display text-[30px] tracking-[-0.02em]" style={{ color: NAVY }}>{t('hospital.messages')}</h1>
  <p className="mt-2 text-sm sm:text-base" style={{ color: 'var(--color-action)' }}>{t('hospital.messagesSubtitle')}</p>
  </div>
  <div className="opacity-20 shrink-0" style={{ color: NAVY }}>
  <ChatBubbleLeftRightIcon className="w-16 h-16 sm:w-20 sm:h-20" />
  </div>
  </div>

  <div className="flex-1 flex gap-6 overflow-hidden min-h-0">
  {/* Left Panel: Channel List */}
  <div className="w-80 lg:w-96 bg-tile rounded-tile border border-rule shadow-sm flex flex-col overflow-hidden">
  <div className="p-5 border-b border-rule bg-canvas/50">
  <div className="relative">
  <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
  <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
  placeholder={t('hospital.searchConversations')}
  className="w-full pl-10 pr-4 py-2.5 rounded-control border border-rule bg-tile text-sm focus:outline-none focus:ring-2 focus:ring-action/30/20 transition-all" />
  </div>
  </div>
  <div className="flex-1 overflow-y-auto">
  {filteredChannels.length === 0 ? (
  <div className="p-8 text-center text-sm text-muted">{t('hospital.noConversations')}</div>
  ) : (
  <ul className="divide-y divide-rule">
  {filteredChannels.map((ch) => (
  <li key={ch.id} onClick={() => setActiveId(ch.id)}
  className={`p-4 cursor-pointer transition-all hover:bg-canvas group ${activeId === ch.id ? 'bg-canvas' : ''}`}>
  <div className="flex items-start gap-4">
  <div className="w-12 h-12 rounded-tile bg-canvas  flex items-center justify-center text-action font-bold text-lg shadow-inner shrink-0 group-hover:scale-105 transition-transform">
  {ch.initials}
  </div>
  <div className="flex-1 min-w-0">
  <div className="flex justify-between items-center mb-0.5">
  <h3 className="text-sm font-bold text-ink truncate">{ch.name}</h3>
  <span className="text-[10px] font-medium text-muted">{formatTime(ch.timestamp)}</span>
  </div>
  <p className="text-xs font-semibold text-action mb-1">{ch.role}</p>
  <p className="text-xs text-muted truncate">{ch.lastMessage}</p>
  </div>
  </div>
  </li>
  ))}
  </ul>
  )}
  </div>
  </div>

  {/* Right Panel: Message Thread */}
  <div className="flex-1 bg-tile rounded-tile border border-rule shadow-sm flex flex-col overflow-hidden">
  {!activeChannel ? (
  <div className="flex-1 flex flex-col items-center justify-center text-center px-8">
  <div className="w-20 h-20 rounded-full bg-wash flex items-center justify-center mb-5">
  <ChatBubbleOvalLeftEllipsisIcon className="w-10 h-10 text-action" />
  </div>
  <h2 className="text-lg font-bold text-ink">{t('hospital.yourMessages')}</h2>
  <p className="text-sm text-muted mt-1 max-w-xs">{t('hospital.searchMessages')}</p>
  </div>
  ) : (
  <>
  {/* Header */}
  <div className="px-6 py-4 border-b border-rule flex items-center justify-between">
  <div className="flex items-center gap-4">
  <div className="w-10 h-10 rounded-control bg-wash flex items-center justify-center text-action font-bold">
  {activeChannel.initials}
  </div>
  <div>
  <h2 className="text-base font-bold text-ink">{activeChannel.name}</h2>
  <p className="text-xs font-medium text-muted">{activeChannel.role}</p>
  </div>
  </div>
  <div className="flex items-center gap-2">
  <span className="w-2 h-2 rounded-full bg-wash" />
  <span className="text-xs font-medium text-muted">{messages.length} messages</span>
  </div>
  </div>

  {/* Messages */}
  <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-canvas/30">
  {messages.length === 0 ? (
  <div className="h-full flex flex-col items-center justify-center text-center gap-2">
  <ChatBubbleLeftRightIcon className="w-12 h-12 text-muted/60" />
  <p className="text-sm font-semibold text-muted">{t('hospital.noConversations')}</p>
  <p className="text-xs text-muted">{t('hospital.sendMessages')}</p>
  </div>
  ) : (
  <>
  {messages.map((msg) => {
  const senderName = [msg.sender?.firstName, msg.sender?.lastName].filter(Boolean).join(' ') || 'Staff';
  return (
  <div key={msg.id} className="flex justify-start">
  <div className="max-w-[70%] group flex flex-col items-start">
  <p className="text-[10px] font-semibold text-muted mb-1 ml-1">{senderName}</p>
  <div className="px-5 py-3 rounded-tile shadow-sm text-sm leading-relaxed bg-tile text-ink border border-rule rounded-tl-none">
  {msg.content}
  </div>
  <div className="flex items-center gap-1 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
  <ClockIcon className="w-3 h-3 text-muted" />
  <span className="text-[10px] font-medium text-muted">{formatTime(msg.createdAt)}</span>
  </div>
  </div>
  </div>
  );
  })}
  <div ref={messagesEndRef} />
  </>
  )}
  </div>

  {/* Input */}
  <div className="p-4 border-t border-rule">
  <form onSubmit={handleSendMessage}
  className="flex items-center gap-3 bg-canvas p-2 rounded-tile border border-rule focus-within:ring-2 focus-within:ring-action/30/20 focus-within:border-action/30/50 transition-all">
  <input value={inputText} onChange={(e) => setInputText(e.target.value)}
  placeholder={t('hospital.typeMessage')}
  className="flex-1 bg-transparent border-none focus:ring-0 text-sm py-2 px-4 placeholder:text-muted text-ink font-medium" />
  <button type="submit" disabled={!inputText.trim() || sending}
  className="p-3 bg-wash text-white rounded-control shadow-sm shadow-blue-500/30 hover:bg-wash transition-all active:scale-95 disabled:opacity-50">
  <PaperAirplaneIcon className="w-5 h-5 -rotate-45 -translate-y-0.5 translate-x-0.5" />
  </button>
  </form>
  </div>
  </>
  )}
  </div>
  </div>
  </div>
  );
}
