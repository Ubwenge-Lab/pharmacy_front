'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { PlusIcon, EyeIcon, ArrowPathIcon, TrashIcon } from '@heroicons/react/24/outline';
import { getErrorMessage } from '@/lib/errorHandler';
import PageHeader from '@/components/shell/PageHeader';
import { Button, EmptyState, Panel, Table, Tag, Td, Th, Tr } from '@/components/ui';

const ROLE_COLORS: Record<string, string> = {
  CASHIER: 'bg-wash text-action',
  PHARMACIST: 'bg-canvas text-muted',
  NURSE: 'bg-accent-wash text-accent',
};

interface StaffMember {
  id: string;
  firstName: string;
  lastName: string;
  phone?: string;
  status: 'ACTIVE' | 'INACTIVE';
  user: { email: string; role: string };
  permissions?: { permissions: string[] };
}

export default function BranchStaffPage() {
  const { t }  = useTranslation();
  const router = useRouter();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchStaff = useCallback(async (signal: AbortSignal) => {
  const res = await api.get('/staff', { signal });
  return Array.isArray(res.data) ? res.data : [];
  }, []);

  const { data: staff, loading, error, refetch } = useFetch<StaffMember[]>(fetchStaff, []);

  useEffect(() => { if (error) toast.error(t('errors.failedToLoadStaff')); }, [error, t]);

  const handleDelete = async (id: string, name: string) => {
  if (!confirm(`Remove ${name} from the branch?`)) return;
  setDeletingId(id);
  try {
  await api.delete(`/staff/${id}`);
  toast.success(`${name} removed`);
  refetch();
  } catch (err: unknown) {
  toast.error(getErrorMessage(err));
  } finally {
  setDeletingId(null);
  }
  };

  if (loading) return <div className="flex justify-center py-20"><LoadingSpinner /></div>;

  const list = staff ?? [];

  const activeCount = list.filter((s) => s.status === 'ACTIVE').length;

  return (
    <div className="space-y-3">
      <PageHeader
        eyebrow="Branch - team"
        title={t('staffMgmt.staffManagement')}
        lede="Add staff, review their permissions and remove people who have left the branch."
        facts={[
          { label: 'Members', value: String(list.length) },
          { label: 'Active', value: String(activeCount) },
          { label: 'Inactive', value: String(list.length - activeCount) },
        ]}
        actions={
          <Button size="sm" onClick={() => router.push('/branch/staff/new')}>
            <PlusIcon className="h-4 w-4" aria-hidden />
            {t('staffMgmt.addStaff')}
          </Button>
        }
      />

      <Panel className="overflow-hidden">
        {list.length === 0 ? (
          <EmptyState title={t('staffMgmt.noStaffFound')} action={<Button size="sm" onClick={() => router.push('/branch/staff/new')}>{t('staffMgmt.addStaff')}</Button>} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  {['Name', 'Role', 'Phone', 'Permissions', 'Status', ''].map((h) => (
                    <Th key={h}>{h}</Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((s) => {
                  const permCount = s.permissions?.permissions?.length ?? 0;
                  const name = `${s.firstName} ${s.lastName}`;
                  return (
                    <Tr key={s.id}>
                      <Td>
                        <p className="text-[12px] font-semibold text-ink">{name}</p>
                        <p className="text-[10.5px] text-muted">{s.user.email}</p>
                      </Td>
                      <Td>
                        <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${ROLE_COLORS[s.user.role] ?? 'bg-canvas text-muted'}`}>
                          {s.user.role.charAt(0) + s.user.role.slice(1).toLowerCase()}
                        </span>
                      </Td>
                      <Td className="text-[11.5px] text-muted">{s.phone ?? '—'}</Td>
                      <Td className="text-[11.5px] tabular-nums text-muted">{permCount}</Td>
                      <Td>
                        <Tag tone={s.status === 'ACTIVE' ? 'positive' : 'neutral'}>{s.status === 'ACTIVE' ? 'Active' : 'Inactive'}</Tag>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => router.push(`/branch/staff/${s.id}`)}
                            className="grid h-8 w-8 place-items-center rounded-control border border-rule text-action hover:bg-wash"
                            title={t('common.view')}
                            aria-label={`View ${name}`}
                          >
                            <EyeIcon className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => router.push(`/branch/staff/${s.id}`)}
                            className="grid h-8 w-8 place-items-center rounded-control border border-rule text-muted hover:bg-canvas"
                            title={t('staffMgmt.resetPassword')}
                            aria-label={`Reset password for ${name}`}
                          >
                            <ArrowPathIcon className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(s.id, name)}
                            disabled={deletingId === s.id}
                            className="grid h-8 w-8 place-items-center rounded-control border border-rule text-accent hover:bg-accent-wash disabled:opacity-50"
                            title={t('staffMgmt.remove')}
                            aria-label={`Remove ${name}`}
                          >
                            <TrashIcon className="h-4 w-4" />
                          </button>
                        </div>
                      </Td>
                    </Tr>
                  );
                })}
              </tbody>
            </Table>
            <p className="border-t border-rule px-4 py-2 text-[10px] tabular-nums text-muted">End of staff - {list.length} of {list.length}</p>
          </>
        )}
      </Panel>
    </div>
  );
}
