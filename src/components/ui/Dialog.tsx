'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { cn } from './cn';
import { isTopOverlay, popOverlay, pushOverlay } from './overlayStack';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

/** A confirmation surface. Escape closes, the page behind cannot scroll, and
 *  focus moves into the dialog on open and back to the trigger on close. */
export function Dialog({ open, onClose, title, description, children, footer, className }: DialogProps) {
  const titleId = React.useId();
  const overlayId = React.useId();
  const descId = React.useId();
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

  // Portalled to <body>: any ancestor with a transform, filter or backdrop-filter
  // becomes the containing block for position:fixed, which parked this panel off
  // the top of the viewport when it was mounted inside the blurred topbar.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="ev-fade absolute inset-0 bg-forest/50" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          'ev-pop relative w-full rounded-t-tile border border-rule bg-tile p-4 outline-none',
          'max-h-[calc(100dvh-1rem)] overflow-y-auto overscroll-contain',
          'sm:max-w-[440px] sm:max-h-[min(90dvh,44rem)] sm:rounded-tile',
          'shadow-[0_24px_60px_-24px_rgba(11,19,16,0.5)]',
          className,
        )}
      >
        <h2 id={titleId} className="font-display text-[20px] leading-tight text-ink">
          {title}
        </h2>
        {description && (
          <p id={descId} className="mt-1.5 text-[14px] leading-relaxed text-muted">
            {description}
          </p>
        )}
        {children && <div className="mt-3">{children}</div>}
        {footer && <div className="mt-4 flex justify-end gap-2">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
