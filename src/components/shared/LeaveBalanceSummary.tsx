// frontend/src/components/shared/LeaveBalanceSummary.tsx

'use client';

import { useTranslation } from 'react-i18next';
import { LeaveBalanceEntry } from '@/types/leave';

interface LeaveBalanceSummaryProps {
  balances: LeaveBalanceEntry[];
}

export default function LeaveBalanceSummary({ balances }: LeaveBalanceSummaryProps) {
  const { t } = useTranslation();

  if (balances.length === 0) return null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {balances.map((b) => (
        <div key={b.leaveType} className="bg-tile rounded-control border border-rule shadow-sm p-4">
          <p className="text-xs font-semibold text-muted uppercase tracking-wide">{b.label}</p>
          <p className="font-display text-[19px] tracking-[-0.01em] text-ink mt-1">
            {b.remainingDays}
            <span className="text-sm font-medium text-muted"> / {b.allocatedDays}</span>
          </p>
          <p className="text-xs text-muted mt-0.5">{t('leave.daysRemaining')}</p>
          {!b.isCustom && (
            <p className="text-[10px] text-muted/60 mt-1">{t('leave.defaultAllocation')}</p>
          )}
        </div>
      ))}
    </div>
  );
}
