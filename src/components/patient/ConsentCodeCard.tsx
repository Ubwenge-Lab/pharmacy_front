'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Dialog } from '@/components/ui';
import { formatClock, secondsUntil, type ConsentCodeEvent } from '@/lib/patientConsent';

/**
 * The patient's side of consent: a hospital asked to register them and this shows the
 * one-time code to read out. The code arrives only over the live socket (the server stores
 * no copy), lives in this component's props and is never written anywhere.
 */
export default function ConsentCodeCard({ request, onClose }: { request: ConsentCodeEvent; onClose: () => void }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [request.challengeId]);

  const left = secondsUntil(request.expiresAt, now);
  const expired = left === 0;
  const hospital = request.hospitalName || t('consent.card.unknownHospital');
  const digits = request.code.split('');

  return (
    <Dialog
      open
      onClose={onClose}
      title={t('consent.card.title')}
      description={t('consent.card.body', { hospital })}
      footer={<Button onClick={onClose}>{t('consent.card.close')}</Button>}
    >
      <p role="status" className="sr-only">{t('consent.card.announce')}</p>
      <div className="rounded-tile border border-rule border-t-brass bg-canvas px-3 py-4 text-center">
        <p className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{t('consent.card.code')}</p>
        {expired ? (
          <p role="alert" className="mt-2 text-[14px] font-medium text-alert">{t('consent.card.expired')}</p>
        ) : (
          <>
            <p
              className="mt-2 flex justify-center gap-1.5 font-display text-[40px] font-semibold leading-none tabular-nums text-ink"
              role="img"
              aria-label={t('consent.card.codeSpoken', { digits: digits.join(' ') })}
              data-testid="consent-card-code"
            >
              {digits.map((d, i) => (
                <span key={i} aria-hidden className="grid h-14 w-10 place-items-center rounded-control border border-rule-strong bg-tile">{d}</span>
              ))}
            </p>
            <p className="mt-3 text-[14px] tabular-nums text-muted" data-testid="consent-card-expiry">
              {t('consent.card.expiresIn', { time: formatClock(left) })}
            </p>
          </>
        )}
      </div>
      <p className="mt-3 flex gap-2 text-[14px] font-medium leading-relaxed text-ink">
        <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
        {t('consent.card.warn')}
      </p>
      <p className="mt-2 text-[14px] leading-relaxed text-muted">{t('consent.card.notYou')}</p>
    </Dialog>
  );
}
