import * as React from 'react';
import { cn } from './cn';

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('ev-rise flex flex-col items-center px-6 py-12 text-center', className)}>
      <div aria-hidden className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-wash text-action">
        {icon ?? <span className="block h-2 w-2 rounded-full bg-brass" />}
      </div>
      <p className="font-display text-[18px] leading-tight text-ink">{title}</p>
      {description && <p className="mt-1 max-w-[44ch] text-[14px] leading-relaxed text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
