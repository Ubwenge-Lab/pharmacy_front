'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Cookies from 'js-cookie';
import { jwtDecode } from 'jwt-decode';
import { io, type Socket } from 'socket.io-client';
import { api } from '@/lib/api';

export interface ChatMessage {
  id: string;
  content: string;
  senderId: string;
  createdAt: string;
  isRead?: boolean;
}

export type ChatStatus = 'connecting' | 'live' | 'offline' | 'closed';

/** Socket origin: the API URL without its trailing /api path. */
export function chatSocketOrigin(): string {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
  return apiUrl.replace(/\/api\/?$/, '');
}

/** The signed-in user's id, read from the access token (the id chat messages carry as senderId). */
export function currentUserId(): string | null {
  const token = Cookies.get('accessToken');
  if (!token) return null;
  try {
    return (jwtDecode(token) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}

/** Keep messages unique by id and ordered oldest first. */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map<string, ChatMessage>();
  for (const m of [...current, ...incoming]) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

/**
 * One appointment's chat: history over REST, live messages over the /chat socket.
 * The gateway enforces who may join; a refusal comes back as `closedReason`.
 */
export function useChatRoom(appointmentId: string | null) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>('connecting');
  const [loading, setLoading] = useState(false);
  const [closedReason, setClosedReason] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    setMessages([]);
    setClosedReason(null);
    setSendError(null);
    if (!appointmentId) return;

    let cancelled = false;
    setLoading(true);
    setStatus('connecting');

    api
      .get<ChatMessage[]>(`/chat/${appointmentId}/history`)
      .then((res) => {
        if (!cancelled) setMessages((prev) => mergeMessages(prev, Array.isArray(res.data) ? res.data : []));
      })
      .catch((err) => {
        if (cancelled) return;
        setClosedReason(err?.response?.data?.message ?? 'Messages could not be loaded.');
        setStatus('closed');
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    const socket = io(`${chatSocketOrigin()}/chat`, {
      // A function, so a reconnect picks up the token after a refresh.
      auth: (cb) => cb({ token: Cookies.get('accessToken') }),
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    const join = () => {
      socket.emit('join_room', { appointmentId }, (ack: { status: string; message?: string }) => {
        if (cancelled) return;
        if (ack?.status === 'success') { setStatus('live'); setClosedReason(null); }
        else { setStatus('closed'); setClosedReason(ack?.message ?? 'This chat is not available.'); }
      });
    };
    // The gateway authenticates after it has already acknowledged the connection, so
    // an immediate join_room can arrive before the user is attached to the socket
    // and get the socket dropped. Give it a moment, and reconnect if it still drops.
    let retries = 0;
    socket.on('connect', () => { setTimeout(() => { if (!cancelled && socket.connected) join(); }, 300); });
    socket.on('disconnect', (reason) => {
      if (cancelled) return;
      setStatus((s) => (s === 'closed' ? s : 'offline'));
      if (reason === 'io server disconnect' && retries < 4) {
        retries += 1;
        setTimeout(() => { if (!cancelled) socket.connect(); }, 600 * retries);
      }
    });
    socket.on('connect_error', () => { if (!cancelled) setStatus((s) => (s === 'closed' ? s : 'offline')); });
    socket.on('receive_message', (m: ChatMessage & { appointmentId?: string }) => {
      if (cancelled || (m.appointmentId && m.appointmentId !== appointmentId)) return;
      setMessages((prev) => mergeMessages(prev, [m]));
    });

    return () => {
      cancelled = true;
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [appointmentId]);

  const send = useCallback(
    (content: string): Promise<boolean> =>
      new Promise((resolve) => {
        const text = content.trim();
        const socket = socketRef.current;
        if (!text || !socket || !socket.connected || !appointmentId) {
          setSendError('You are offline. Try again in a moment.');
          return resolve(false);
        }
        setSendError(null);
        socket.timeout(8000).emit('send_message', { appointmentId, content: text }, (err: unknown, ack?: { status: string; message?: string }) => {
          if (err || ack?.status !== 'success') {
            setSendError(ack?.message ?? 'The message was not sent.');
            return resolve(false);
          }
          resolve(true);
        });
      }),
    [appointmentId],
  );

  return { messages, status, loading, closedReason, sendError, send };
}
