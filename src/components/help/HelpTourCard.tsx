'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { TOUR_KEY, tourHref, type HelpRole } from './helpTasks';

/**
 * First-visit "60 second tour" card for a dashboard. Sits inline at the top (never a modal, never blocks anything),
 * can be dismissed, and the choice is remembered in this browser only (localStorage).
 */
export default function HelpTourCard({ role }: { role: HelpRole }) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      setShow(localStorage.getItem(TOUR_KEY(role)) !== 'done');
    } catch {
      setShow(false);
    }
  }, [role]);

  if (!show) return null;

  const done = () => {
    try {
      localStorage.setItem(TOUR_KEY(role), 'done');
    } catch {
      /* private mode: it will simply show again next time */
    }
    setShow(false);
  };

  return (
    <section
      aria-labelledby={`tour-${role}`}
      className="flex flex-col gap-3 rounded-control border border-rule border-t-2 border-t-action bg-tile p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <h2 id={`tour-${role}`} className="font-display text-[16px] leading-tight text-ink">
          {t('help.tourTitle')}
        </h2>
        <p className="mt-1 text-[14px] text-muted">{role === 'superAdmin' || role === 'systemAdmin' ? t('help.tourBodyAdmin') : t('help.tourBody')}</p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Link
          href={tourHref(role)}
          onClick={done}
          className="inline-flex min-h-[44px] items-center rounded-control bg-action px-4 text-[14px] font-semibold text-white hover:bg-action-press focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
        >
          {t('help.tourStart')}
        </Link>
        <button
          type="button"
          onClick={done}
          className="inline-flex min-h-[44px] items-center rounded-control px-3 text-[14px] font-semibold text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
        >
          {t('help.tourDismiss')}
        </button>
      </div>
    </section>
  );
}
