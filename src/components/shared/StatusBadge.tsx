'use client';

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
  PENDING:          { classes: 'bg-accent-wash text-accent border-accent/30',       dot: 'bg-accent-wash'   },
  ACCEPTED:         { classes: 'bg-wash text-action border-action/30',          dot: 'bg-wash'    },
  PREPARING:        { classes: 'bg-canvas text-muted border-rule',    dot: 'bg-canvas'  },
  OUT_FOR_DELIVERY: { classes: 'bg-wash text-action border-action/30',          dot: 'bg-wash'    },
  READY_FOR_PICKUP: { classes: 'bg-wash text-action border-action/30', dot: 'bg-wash' },
  DELIVERED:        { classes: 'bg-wash text-action border-action/30', dot: 'bg-wash' },
  COMPLETED:        { classes: 'bg-wash text-action border-action/30', dot: 'bg-wash' },
  CANCELLED:        { classes: 'bg-accent-wash text-accent border-accent/30',             dot: 'bg-accent-wash'     },
  REJECTED:         { classes: 'bg-accent-wash text-accent border-accent/30',             dot: 'bg-accent-wash'     },
  APPROVED:         { classes: 'bg-wash text-action border-action/30', dot: 'bg-wash' },
  CLOCKED_OUT:      { classes: 'bg-wash text-action border-action/30',          dot: 'bg-wash'    },
  ACTIVE:           { classes: 'bg-wash text-action border-action/30', dot: 'bg-wash' },
  INACTIVE:         { classes: 'bg-canvas text-muted border-rule',         dot: 'bg-muted'    },
  IN_STOCK:         { classes: 'bg-wash text-action border-action/30', dot: 'bg-wash' },
  LOW_STOCK:        { classes: 'bg-accent-wash text-accent border-accent/30',       dot: 'bg-accent-wash'   },
  OUT_OF_STOCK:     { classes: 'bg-accent-wash text-accent border-accent/30',             dot: 'bg-accent-wash'     },
  OPEN:             { classes: 'bg-wash text-action border-action/30', dot: 'bg-wash' },
  CLOSED:           { classes: 'bg-accent-wash text-accent border-accent/30',             dot: 'bg-accent-wash'     },
  // Finance / Invoice statuses
  PAID:              { classes: 'bg-wash text-action border-action/30', dot: 'bg-wash' },
  UNPAID:            { classes: 'bg-accent-wash text-accent border-accent/30',             dot: 'bg-accent-wash'     },
  INSURANCE_PENDING: { classes: 'bg-wash text-action border-action/30',          dot: 'bg-wash'    },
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
  const style = STATUS_STYLES[status] ?? DEFAULT_STYLE;
  const sizeClasses = size === 'md' ? 'px-3 py-1 text-sm' : 'px-2 py-0.5 text-xs';
  const displayLabel = label ?? String(status).replace(/_/g, ' ').toLowerCase();

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border ${sizeClasses} ${style.classes} ${className}`}
    >
      {withDot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />}
      <span className="capitalize whitespace-nowrap">{displayLabel}</span>
    </span>
  );
}
