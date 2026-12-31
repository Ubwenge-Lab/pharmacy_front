// frontend/src/components/shared/LeaveBalanceEditor.tsx
//
// Lets a branch manager (own branch staff) or a pharmacy owner (anyone in the
// pharmacy, including branch managers) set the number of leave days allocated
// to an employee for a given leave type and year.

'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { getErrorMessage } from '@/lib/errorHandler';
import { EmployeeLeaveBalances, LeaveType, LeaveTypeInfo } from '@/types/leave';
import { Button, Field, Input, Panel } from '@/components/ui';

interface LeaveBalanceEditorProps {
  employees: EmployeeLeaveBalances[];
  /** 'branch' -> PUT /leave/branch/balances, 'pharmacy' -> PUT /leave/pharmacy/balances */
  scope: 'branch' | 'pharmacy';
  year: number;
  onChanged?: () => void;
}

const selectClasses =
  'min-h-10 w-full rounded-control border border-rule-strong bg-tile px-3 py-2 text-sm text-ink ' +
  'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action/30';

export default function LeaveBalanceEditor({ employees, scope, year, onChanged }: LeaveBalanceEditorProps) {
  const { t } = useTranslation();
  const [types, setTypes] = useState<LeaveTypeInfo[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [leaveType, setLeaveType] = useState<LeaveType>('ANNUAL');
  const [allocatedDays, setAllocatedDays] = useState('18');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/leave/types')
      .then((res) => setTypes(res.data ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedUserId && employees.length > 0) setSelectedUserId(employees[0].userId);
  }, [employees, selectedUserId]);

  const selectedEmployee = employees.find((e) => e.userId === selectedUserId);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId) {
      toast.error(t('leave.selectEmployee', 'Choose an employee first.'));
      return;
    }
    const days = Number(allocatedDays);
    if (Number.isNaN(days) || days < 0) {
      toast.error(t('leave.invalidDays', 'Days must be zero or more.'));
      return;
    }
    setSaving(true);
    try {
      const endpoint = scope === 'branch' ? '/leave/branch/balances' : '/leave/pharmacy/balances';
      await api.put(endpoint, {
        userId: selectedUserId,
        year,
        leaveType,
        allocatedDays: days,
        notes: notes.trim() || undefined,
      });
      toast.success(t('leave.balanceUpdated', 'Allocation saved'));
      setNotes('');
      onChanged?.();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-2.5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start">
      <Panel className="p-3.5">
        <form onSubmit={handleSave} className="space-y-2.5">
          <div>
            <h2 className="font-display text-[14px] leading-tight text-ink">
              {t('leave.setLeaveDays', 'Set leave days')}
            </h2>
            <p className="mt-0.5 text-[12px] text-muted">
              {t('leave.setLeaveDaysHint', 'Allocation for the current leave year.')}
            </p>
          </div>

          <Field id="leave-employee" label={t('leave.employee', 'Employee')}>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className={selectClasses}
            >
              {employees.map((emp) => (
                <option key={emp.userId} value={emp.userId}>
                  {emp.name} — {emp.role.replace(/_/g, ' ')}
                  {emp.branchName ? ` (${emp.branchName})` : ''}
                </option>
              ))}
            </select>
          </Field>

          <div className="grid grid-cols-2 gap-2">
            <Field id="leave-type" label={t('leave.leaveType', 'Leave type')}>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveType)}
                className={selectClasses}
              >
                {types.map((ty) => (
                  <option key={ty.type} value={ty.type}>
                    {ty.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="leave-days" label={t('leave.allocatedDays', 'Days')}>
              <Input
                type="number"
                min={0}
                max={365}
                value={allocatedDays}
                onChange={(e) => setAllocatedDays(e.target.value)}
              />
            </Field>
          </div>

          <Field
            id="leave-notes"
            label={`${t('leave.notes', 'Note')} (${t('form.optional', 'optional')})`}
          >
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('leave.notesPlaceholder', 'Why this allocation changed')}
            />
          </Field>

          <Button type="submit" loading={saving} className="w-full">
            {saving ? t('leave.saving', 'Saving') : t('leave.saveAllocation', 'Save allocation')}
          </Button>
        </form>
      </Panel>

      {selectedEmployee && (
        <Panel className="p-3.5">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
            {selectedEmployee.name} · {t('leave.currentBalances', 'current balances')}
          </h3>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {selectedEmployee.balances.map((b) => (
              <div key={b.leaveType} className="rounded-control border border-rule bg-canvas px-2.5 py-2">
                <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">{b.label}</p>
                <p className="mt-0.5 text-[14px] font-semibold tabular-nums text-ink">
                  {b.remainingDays}
                  <span className="text-[12px] font-normal text-muted"> / {b.allocatedDays} {t('leave.days', 'days')}</span>
                </p>
              </div>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
