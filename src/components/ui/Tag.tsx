import * as React from 'react';
import { cn } from './cn';

export type TagTone = 'neutral' | 'positive' | 'alert' | 'action' | 'caution' | 'brass';

const TONE: Record<TagTone, string> = {
  neutral: 'border-rule bg-canvas text-muted',
  positive: 'border-transparent bg-wash text-action-press',
  alert: 'border-transparent bg-accent-wash text-alert',
  caution: 'border-transparent bg-amber-wash text-amber',
  brass: 'border-brass/40 bg-brass-wash text-ink',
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
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-semibold',
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
