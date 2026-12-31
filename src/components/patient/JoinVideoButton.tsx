'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
import { formatCountdown, formatLocalTime, joinWindow } from '@/lib/telemedicine';

/**
 * "Join video visit" for an online appointment. The window comes from the server when the
 * appointment carries `telemedicine: { opensAt, closesAt }`, else the 15/90 minute default. It is
 * only a hint; the room endpoint decides when it opens.
 */
export default function JoinVideoButton({
  appointmentId,
  date,
  startsAt,
  telemedicine,
}: {
  appointmentId: string;
  /** As stored (Kigali wall clock labelled UTC). */
  date: string;
  /** The real start instant when the API sends it. */
  startsAt?: string | null;
  telemedicine?: { opensAt?: string | null; closesAt?: string | null } | null;
}) {
  const { t, i18n } = useTranslation();
  const win = joinWindow({ date, startsAt }, telemedicine);
  const [now, setNow] = useState(() => Date.now());
  const opens = win ? new Date(win.opensAt).getTime() : 0;
  const closes = win ? new Date(win.closesAt).getTime() : 0;
  const left = opens - now;

  useEffect(() => {
    if (!win || now >= opens) return;
    const id = window.setInterval(() => setNow(Date.now()), left < 3_600_000 ? 1000 : 30_000);
    return () => window.clearInterval(id);
  }, [win, now, opens, left]);

  if (!win || now > closes) return null;
  const open = left <= 0;
  const hintId = `join-hint-${appointmentId}`;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
      {open ? (
        <Link
          href={`/patient/consultation/${appointmentId}`}
          className="ev-fill inline-flex min-h-11 items-center justify-center rounded-control bg-action px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
        >
          {t('room.visit.join')}
        </Link>
      ) : (
        <Button disabled aria-describedby={hintId}>
          {t('room.visit.join')}
        </Button>
      )}
      <p id={hintId} className="text-[14px] text-muted">
        {open ? (
          t('room.visit.open')
        ) : (
          <>
            {t('room.visit.opensIn')} <span className="font-semibold tabular-nums text-ink">{formatCountdown(left)}</span>
            {' · '}
            <time dateTime={win.opensAt}>{formatLocalTime(win.opensAt, i18n.language)}</time> <span className="text-[12px]">({t('time.kigali', 'Kigali time')})</span>
          </>
        )}
      </p>
    </div>
  );
}
