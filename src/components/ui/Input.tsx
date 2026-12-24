'use client';

import * as React from 'react';
import { cn } from './cn';

export const inputClasses = [
  'w-full min-h-11 rounded-control border border-rule-strong bg-tile px-3 py-2 text-sm text-ink',
  'placeholder:text-muted hover:border-muted transition-[border-color,box-shadow] duration-[150ms]',
  'focus-visible:border-action focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_rgba(31,93,76,0.2)]',
  'disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted',
  'aria-[invalid=true]:border-alert aria-[invalid=true]:shadow-[0_0_0_1px_var(--color-alert)] aria-[invalid=true]:focus-visible:shadow-[0_0_0_3px_rgba(163,59,42,0.22)]',
].join(' ');

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...rest }, ref) {
    return <input ref={ref} className={cn(inputClasses, className)} {...rest} />;
  },
);

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 3, ...rest }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(inputClasses, 'resize-none', className)} {...rest} />;
  },
);

export interface FieldProps {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Wires label, hint and error to the control it wraps, so no screen has to
 * remember aria-describedby or aria-invalid by hand.
 */
export function Field({ id, label, hint, error, className, children }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  const control = React.isValidElement(children)
    ? React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
      })
    : children;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-[13px] text-muted">
          {hint}
        </p>
      )}
      {control}
      {error && (
        <p id={errorId} role="alert" className="text-[13px] font-medium text-alert">
          {error}
        </p>
      )}
    </div>
  );
}
