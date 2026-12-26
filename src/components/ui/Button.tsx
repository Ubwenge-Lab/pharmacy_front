'use client';

import * as React from 'react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'inverse';
export type ButtonSize = 'sm' | 'md';

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'ev-fill border-transparent bg-action text-white',
  secondary: 'border-rule-strong bg-tile text-action enabled:hover:border-action enabled:hover:bg-wash',
  quiet: 'border-transparent bg-transparent text-muted enabled:hover:bg-canvas enabled:hover:text-ink',
  danger: 'border-alert/50 bg-tile text-alert enabled:hover:bg-accent-wash',
  // for buttons that sit on an inverted (action-press) surface
  inverse: 'border-on-invert/35 bg-transparent text-on-invert enabled:hover:bg-on-invert/10',
};

const SIZE: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3 text-[14px] pointer-coarse:min-h-11',
  md: 'min-h-11 px-4 text-sm',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'primary', size = 'md', loading = false, className, children, disabled, onClick, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={rest.type ?? 'button'}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={disabled || loading || undefined}
      onClick={(event) => {
        if (loading) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-control border font-semibold transition-[background-color,border-color,color,transform] duration-[150ms]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action enabled:active:scale-[0.98] motion-reduce:active:scale-100',
        'disabled:cursor-not-allowed disabled:opacity-50',
        loading && 'cursor-progress',
        VARIANT[variant],
        SIZE[size],
        className,
      )}
      {...rest}
    >
      {loading && (
        <span
          aria-hidden
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
});
