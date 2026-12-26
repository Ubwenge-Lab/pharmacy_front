'use client';

import { useTranslation } from 'react-i18next';
import * as React from 'react';
import { createPortal } from 'react-dom';
import { cn } from './cn';
import { isTopOverlay, popOverlay, pushOverlay } from './overlayStack';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

/** Right-hand review panel. Same contract as Dialog: Escape, scroll lock, focus in
 *  and back out. Used where the decision needs the full record on screen. */
export function Drawer({ open, onClose, title, subtitle, children, footer, className }: DrawerProps) {
  const { t } = useTranslation();
  const titleId = React.useId();
  const overlayId = React.useId();
  const panel = React.useRef<HTMLDivElement>(null);
  const restore = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!open) return;
    restore.current = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTopOverlay(overlayId)) {
        e.preventDefault();
        onClose();
      }
    };
    pushOverlay(overlayId);
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      popOverlay(overlayId);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
      restore.current?.focus?.();
    };
  }, [open, onClose, overlayId]);

  if (!open || typeof document === 'undefined') return null;

  // Portalled to <body>: a page block that is animating (transform) becomes the containing
  // block for position:fixed, which pushed the panel under the sticky top bar on phones.
  return createPortal(
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="ev-fade absolute inset-0 bg-[#0B1310]/40" onClick={onClose} aria-hidden />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'ev-slide-in relative flex h-full w-full max-w-[420px] flex-col border-l border-rule bg-tile outline-none',
          'shadow-[-24px_0_60px_-30px_rgba(11,19,16,0.45)]',
          className,
        )}
      >
        <header className="flex items-start justify-between gap-3 border-b border-rule px-4 py-3">
          <div className="min-w-0">
            <h2 id={titleId} className="font-display truncate text-[16px] leading-tight text-ink">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-[14px] text-muted">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label={t('lfDrawer.close', 'Close')}
            className="-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">{children}</div>
        {footer && <footer className="border-t border-rule px-4 py-3">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
}
