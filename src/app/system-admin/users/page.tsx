'use client';

import { useTranslation } from 'react-i18next';
import { tr } from '@/lib/tr';
import { useCallback, useEffect, useMemo, useState } from 'react';
import api from '@/lib/api';
import { Button, Input, Tag } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';
import DataTable, { type Column } from '@/components/table/DataTable';
import { normalizeUsers, type SysUser } from '@/lib/systemAdmin';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';

const roleLabel = (role: string) =>
  role ? role.toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : tr('syUsers.noRole', 'No role');

export default function UserManagementPage() {
  const { t } = useTranslation();
  const [users, setUsers] = useState<SysUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const { data } = await api.get('/system-admin/users');
      setUsers(normalizeUsers(data));
    } catch {
      setUsers([]);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const roles = useMemo(() => Array.from(new Set(users.map((u) => u.role).filter(Boolean))).sort(), [users]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        (!role || u.role === role) &&
        (!q || [u.email, u.firstName, u.lastName].some((f) => f.toLowerCase().includes(q))),
    );
  }, [users, query, role]);

  const columns: Column<SysUser>[] = [
    {
      key: 'name',
      header: t('syUsers.name', 'Name'),
      sortValue: (u) => `${u.firstName} ${u.lastName}`.trim().toLowerCase(),
      cell: (u) => <span className="font-medium text-ink">{`${u.firstName} ${u.lastName}`.trim() || '\u2014'}</span>,
    },
    { key: 'email', header: t('syUsers.email', 'Email'), sortValue: (u) => u.email.toLowerCase(), cell: (u) => <span className="break-all text-muted">{u.email || '\u2014'}</span> },
    { key: 'role', header: t('syUsers.role', 'Role'), sortValue: (u) => u.role, cell: (u) => <Tag tone="neutral">{roleLabel(u.role)}</Tag> },
    {
      key: 'status',
      header: t('syUsers.status', 'Status'),
      cell: (u) => <Tag tone={u.isActive ? 'positive' : 'alert'}>{u.isActive ? 'Active' : 'Inactive'}</Tag>,
    },
    {
      key: 'joined',
      header: t('syUsers.joined', 'Joined'),
      sortValue: (u) => u.createdAt ?? '',
      cell: (u) => (
        <span className="whitespace-nowrap tabular-nums text-muted">
          {u.createdAt && !Number.isNaN(new Date(u.createdAt).getTime()) ? new Date(u.createdAt).toLocaleDateString() : '\u2014'}
        </span>
      ),
    },
  ];

  const filtering = Boolean(query.trim() || role);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('syUsers.platform', 'Platform')}
        title={t('syUsers.userManagement', 'User management')}
        lede={t('syUsers.platformUsersTheirRolesAnd', 'Platform users, their roles and whether the account is active. Read only.')}
        facts={[
          { label: t('syUsers.users', 'Users'), value: loading ? '\u2026' : String(users.length) },
          { label: t('syUsers.showing', 'Showing'), value: loading ? '\u2026' : String(rows.length) },
        ]}
        actions={
          <Button variant="secondary" onClick={() => void load()} disabled={loading}>
            {t('syUsers.refresh', 'Refresh')}
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
          <MagnifyingGlassIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input
            type="search"
            aria-label={t('syUsers.searchUsers', 'Search users')}
            placeholder={t('syUsers.nameOrEmail', 'Name or email')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        <select
          aria-label={t('syUsers.filterByRole', 'Filter by role')}
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="min-h-11 rounded-control border border-rule-strong bg-tile px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
        >
          <option value="">{t('syUsers.allRoles', 'All roles')}</option>
          {roles.map((r) => (
            <option key={r} value={r}>
              {roleLabel(r)}
            </option>
          ))}
        </select>
      </div>

      {failed && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-accent/30 bg-accent-wash px-4 py-3">
          <p className="text-sm text-alert">{t('syUsers.usersCouldNotBeLoaded', 'Users could not be loaded.')}</p>
          <Button variant="secondary" onClick={() => void load()}>
            {t('syUsers.tryAgain', 'Try again')}
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-tile border border-rule bg-tile">
        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(u) => u.id}
          loading={loading}
          emptyTitle={filtering ? t('syUsers.noUserMatches', 'No user matches') : t('syUsers.noUsersFound', 'No users found.')}
          emptyBody={filtering ? t('syUsers.tryADifferentNameEmail', 'Try a different name, email or role.') : t('syUsers.accountsAppearHereAsPeople', 'Accounts appear here as people sign up.')}
          emptyAction={
            filtering ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery('');
                  setRole('');
                }}
              >
                {t('syUsers.clearFilters', 'Clear filters')}
              </Button>
            ) : undefined
          }
        />
      </div>
    </div>
  );
}
