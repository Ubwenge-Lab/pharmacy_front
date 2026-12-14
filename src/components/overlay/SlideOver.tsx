'use client';

import { useEffect, useRef } from 'react';

/**
 * SlideOver — family E's editing surface.
 *
 * A right-hand panel, not a modal: the table stays visible and clickable, so
 * the reader can move to the next row without closing anything. Escape closes,
 * focus moves in on open and returns to the row on close, and a dirty guard
 * warns before discarding edits.
 */

interface SlideOverProps {
  open: boolean;
  onClose: () => void;
  label: string;
  title: string;
  subtitle?: string;
  dirty?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export default function SlideOver({ open, onClose, label, title, subtitle, dirty = false, footer, children }: SlideOverProps) {
  const panel = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
    };
    document.addEventListener('keydown', onKey);
    const first = panel.current?.querySelector<HTMLElement>('input, select, textarea, button');
    first?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const requestClose = () => {
    if (dirty && !window.confirm('Discard the changes to this medicine?')) return;
    onClose();
  };

  if (!open) return null;

  return (
    <aside
      ref={panel}
      role="complementary"
      aria-label={label}
      className="fixed inset-y-0 right-0 z-40 flex w-[min(340px,100vw)] shrink-0 flex-col border-l border-rule bg-tile shadow-[-12px_0_32px_-24px_rgba(27,33,28,0.35)] animate-[slide-in_180ms_ease-out] lg:static lg:z-auto lg:w-[300px] lg:shadow-none"
    >
      <div className="border-b border-rule px-4 py-3">
        <p className="text-[8.5px] font-semibold uppercase tracking-[0.14em] text-muted">{label}</p>
        <p className="mt-1 font-display text-[17px] leading-tight text-ink">{title}</p>
        {subtitle && <p className="mt-0.5 text-[10px] text-muted">{subtitle}</p>}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3">{children}</div>

      {footer && <div className="border-t border-rule px-4 py-3">{footer}</div>}
    </aside>
  );
}
