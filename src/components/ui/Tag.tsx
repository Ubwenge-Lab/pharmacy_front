import * as React from 'react';
import { cn } from './cn';

export type TagTone = 'neutral' | 'positive' | 'alert' | 'action';

const TONE: Record<TagTone, string> = {
  neutral: 'border-rule bg-canvas text-muted',
  positive: 'border-transparent bg-wash text-action-press',
  alert: 'border-transparent bg-accent-wash text-accent',
  action: 'border-transparent bg-action text-white',
};

export function Tag({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: TagTone;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold',
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
