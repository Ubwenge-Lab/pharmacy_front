'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Clock, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui';
import { formatCountdown, formatLocalTime, formatUtcTime, type RoomError } from '@/lib/telemedicine';

type Props = {
  error: RoomError;
  backHref: string;
  onRetry: () => void;
  retrying?: boolean;
};

/** Everything that can stop the room from opening: not open yet (live countdown), closed, signed out, offline. */
export default function RoomGate({ error, backHref, onRetry, retrying }: Props) {
  const { t, i18n } = useTranslation();
  const opensMs = error.opensAt ? new Date(error.opensAt).getTime() : NaN;
  const [now, setNow] = useState(() => Date.now());
  const waiting = error.kind === 'not_open' && Number.isFinite(opensMs);

  useEffect(() => {
    if (!waiting) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [waiting]);

  // Open the room as soon as the window starts; if the server clock disagrees, ask again every few seconds.
  useEffect(() => {
    if (!waiting) return;
    const ms = opensMs - Date.now();
    const id = window.setTimeout(onRetry, ms > 0 ? ms + 300 : 5000);
    return () => window.clearTimeout(id);
  }, [waiting, opensMs, onRetry]);

  const card = 'w-full max-w-md rounded-tile border border-rule bg-tile p-6 text-center';
  const back = (
    <Link
      href={backHref}
      className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-control border border-rule text-[14px] font-semibold text-action hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
    >
      <ArrowLeft size={14} aria-hidden /> {t('room.backToAppointments')}
    </Link>
  );

  let body: React.ReactNode;
  if (waiting) {
    const left = opensMs - now;
    body = (
      <>
        <Clock className="mx-auto mb-3 text-muted" size={28} aria-hidden />
        <h1 className="font-display text-[22px] leading-tight text-ink">{t('room.gate.notOpenTitle')}</h1>
        <p className="mt-1 text-[14px] text-muted">{t('room.gate.notOpenBody')}</p>
        <p className="mt-4 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('room.gate.opensIn')}</p>
        <p role="timer" aria-label={t('room.gate.opensIn')} className="font-display text-[40px] leading-none tabular-nums text-ink">
          {formatCountdown(left)}
        </p>
        <p className="mt-3 text-[14px] text-ink">
          {t('room.gate.opensAt')}{' '}
          <time dateTime={error.opensAt} title={formatUtcTime(error.opensAt as string)} tabIndex={0} className="font-semibold underline decoration-brass decoration-dotted underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
            {formatLocalTime(error.opensAt as string, i18n.language)}
          </time>
        </p>
        <p className="mt-1 text-[12px] text-muted">{t('room.gate.utcNote', { utc: formatUtcTime(error.opensAt as string) })}</p>
        <p className="mt-3 text-[14px] text-muted" aria-live="polite">{left <= 0 ? t('room.gate.opening') : t('room.gate.autoOpen')}</p>
        {back}
      </>
    );
  } else {
    const key = error.kind === 'not_open' ? 'closed' : error.kind;
    const retryable = error.kind === 'network' || error.kind === 'other';
    body = (
      <>
        <ShieldAlert className="mx-auto mb-3 text-alert" size={28} aria-hidden />
        <h1 className="font-display text-[22px] leading-tight text-ink">{t(`room.gate.${key}Title`)}</h1>
        <p className="mt-1 text-[14px] text-muted">{error.kind === 'other' && error.message ? error.message : t(`room.gate.${key}Body`)}</p>
        <div className="mt-4 flex flex-col gap-2">
          {retryable && (
            <Button onClick={onRetry} loading={retrying}>
              {t('room.gate.retry')}
            </Button>
          )}
          {error.kind === 'unauthorized' ? (
            <Link href="/login" className="inline-flex min-h-11 w-full items-center justify-center rounded-control bg-action text-[14px] font-semibold text-white hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              {t('room.gate.signIn')}
            </Link>
          ) : (
            back
          )}
        </div>
      </>
    );
  }

  return (
    <div className="ev-page flex min-h-screen flex-col items-center justify-center bg-canvas p-6">
      <div className={card} role={waiting ? undefined : "alert"}>
        {body}
      </div>
    </div>
  );
}
