'use client';

import { useTranslation } from 'react-i18next';
import { statusLabel } from '@/lib/statusLabels';

export type StatusValue =
  | 'PENDING' | 'ACCEPTED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'READY_FOR_PICKUP'
  | 'DELIVERED' | 'COMPLETED' | 'CANCELLED'
  | 'APPROVED' | 'REJECTED' | 'CLOCKED_OUT'
  | 'ACTIVE' | 'INACTIVE'
  | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'
  | 'OPEN' | 'CLOSED';

interface StatusStyle {
  classes: string;
  dot: string;
}

const STATUS_STYLES: Record<string, StatusStyle> = {
  PENDING: { classes: 'bg-amber-wash text-amber border-amber/30', dot: 'bg-amber' },
  ACCEPTED: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  PREPARING: { classes: 'bg-amber-wash text-amber border-amber/30', dot: 'bg-amber' },
  OUT_FOR_DELIVERY: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  READY_FOR_PICKUP: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  DELIVERED: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  COMPLETED: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  CANCELLED: { classes: 'bg-accent-wash text-alert border-alert/30', dot: 'bg-alert' },
  REJECTED: { classes: 'bg-accent-wash text-alert border-alert/30', dot: 'bg-alert' },
  APPROVED: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  CLOCKED_OUT: { classes: 'bg-canvas text-muted border-rule', dot: 'bg-muted' },
  ACTIVE: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  INACTIVE: { classes: 'bg-canvas text-muted border-rule', dot: 'bg-muted' },
  IN_STOCK: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  LOW_STOCK: { classes: 'bg-amber-wash text-amber border-amber/30', dot: 'bg-amber' },
  OUT_OF_STOCK: { classes: 'bg-accent-wash text-alert border-alert/30', dot: 'bg-alert' },
  OPEN: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  CLOSED: { classes: 'bg-canvas text-muted border-rule', dot: 'bg-muted' },
  PAID: { classes: 'bg-wash text-action-press border-action/30', dot: 'bg-action' },
  UNPAID: { classes: 'bg-accent-wash text-alert border-alert/30', dot: 'bg-alert' },
  INSURANCE_PENDING: { classes: 'bg-amber-wash text-amber border-amber/30', dot: 'bg-amber' },
};

const DEFAULT_STYLE: StatusStyle = {
  classes: 'bg-canvas text-muted border-rule',
  dot:     'bg-muted',
};

interface StatusBadgeProps {
  /** Status string. Unknown values fall back to a neutral gray badge. */
  status: StatusValue | string;
  /** Optional human-readable label override. Defaults to the status with underscores stripped. */
  label?: string;
  /** Visual size — defaults to `sm`. */
  size?: 'sm' | 'md';
  /** Show the leading dot indicator. Defaults to true. */
  withDot?: boolean;
  /** Extra classes for outer span. */
  className?: string;
}

export default function StatusBadge({
  status,
  label,
  size = 'sm',
  withDot = true,
  className = '',
}: StatusBadgeProps) {
  const { t } = useTranslation();
  const style = STATUS_STYLES[status] ?? DEFAULT_STYLE;
  const sizeClasses = size === 'md' ? 'px-3 py-1 text-[14px]' : 'px-2.5 py-0.5 text-[14px]';
  const displayLabel = label ?? statusLabel(t, String(status));

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border ${sizeClasses} ${style.classes} ${className}`}
    >
      {withDot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />}
      <span>{displayLabel}</span>
    </span>
  );
}
