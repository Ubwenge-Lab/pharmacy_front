'use client';

import { useEffect, useState } from 'react';
import Cookies from 'js-cookie';
import { chatSocketOrigin } from '@/lib/chat';
import { parseConsentCodeEvent, type ConsentCodeEvent } from '@/lib/patientConsent';
import ConsentCodeCard from './ConsentCodeCard';

/**
 * Listens on the notifications socket for `patientConsentCode` and shows the code card.
 * The socket client is imported lazily (after first paint, never on the server), connects
 * with the same access token as the HTTP API, and is closed when the patient leaves.
 * A failed connection is silent: the in-app notification still says a request was made,
 * and the hospital can resend once the patient has the app open.
 */
export default function ConsentCodeListener() {
  const [request, setRequest] = useState<ConsentCodeEvent | null>(null);

  useEffect(() => {
    let cancelled = false;
    let socket: { on: (e: string, cb: (p: unknown) => void) => unknown; removeAllListeners: () => unknown; disconnect: () => unknown } | null = null;

    import('socket.io-client')
      .then(({ io }) => {
        if (cancelled) return;
        socket = io(`${chatSocketOrigin()}/notifications`, {
          // A function, so a reconnect picks up the token after a refresh.
          auth: (cb) => cb({ token: Cookies.get('accessToken') }),
          transports: ['websocket', 'polling'],
        });
        socket.on('patientConsentCode', (raw) => {
          const event = parseConsentCodeEvent(raw);
          if (event) setRequest(event); // the newest request replaces an older one
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      socket?.removeAllListeners();
      socket?.disconnect();
      socket = null;
    };
  }, []);

  if (!request) return null;
  return <ConsentCodeCard key={request.challengeId} request={request} onClose={() => setRequest(null)} />;
}
