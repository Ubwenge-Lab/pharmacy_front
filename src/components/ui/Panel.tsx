import * as React from 'react';
import { cn } from './cn';

export function Panel({ className, children, ...rest }: React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={cn('rounded-tile border border-rule bg-tile', className)} {...rest}>
      {children}
    </section>
  );
}

export function PanelHeader({
  title,
  action,
  id,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'flex min-h-11 items-center justify-between gap-3 border-b border-rule px-4',
        className,
      )}
    >
      <h2 id={id} className="font-display text-[15px] leading-tight tracking-[-0.01em] text-ink">
        {title}
      </h2>
      {action}
    </header>
  );
}

export function PanelBody({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('p-4', className)}>{children}</div>;
}
