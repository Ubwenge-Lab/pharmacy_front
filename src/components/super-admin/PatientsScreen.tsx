'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  Drawer,
  EmptyState,
  Input,
  SkeletonRows,
  Panel,
  Pagination,
  Tabs,
  Tag,
} from '@/components/ui';
import DataTable, { type Column } from '@/components/table/DataTable';
import PageHeader from '@/components/shell/PageHeader';
import { MagnifyingGlassIcon, UserGroupIcon } from '@heroicons/react/24/outline';

export const PAGE_SIZE = 20;

export interface Patient {
  id: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  address?: string;
  dateOfBirth?: string;
  gender?: string;
  createdAt?: string;
  // the API nests these under user, and reports activity as _count.orders
  user?: { email?: string; isVerified?: boolean };
  _count?: { orders?: number };
}

const emailOf = (p: Patient) => p.user?.email;
const isVerified = (p: Patient) => Boolean(p.user?.isVerified);
const ordersOf = (p: Patient) => p._count?.orders ?? 0;

function age(dob?: string) {
  if (!dob) return undefined;
  const born = new Date(dob);
  if (Number.isNaN(born.getTime())) return undefined;
  const now = new Date();
  let years = now.getFullYear() - born.getFullYear();
  const m = now.getMonth() - born.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < born.getDate())) years -= 1;
  return `${years}`;
}

function initials(p: Patient) {
  const a = (p.firstName ?? '').trim().charAt(0);
  const b = (p.lastName ?? '').trim().charAt(0);
  return (a + b).toUpperCase() || 'P';
}

function Record({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-rule py-1.5 last:border-0">
      <span className="shrink-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</span>
      <span className="max-w-[62%] break-words text-right text-[14px] text-ink">{value || '\u2014'}</span>
    </div>
  );
}

export interface PatientsScreenProps {
  patients: Patient[];
  loading: boolean;
  error: string | null;
  filter: string;
  onFilterChange: (id: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  onRefresh: () => void;
}

export function PatientsScreen({
  patients,
  loading,
  error,
  filter,
  onFilterChange,
  query,
  onQueryChange,
  page,
  onPageChange,
  onRefresh,
}: PatientsScreenProps) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<Patient | null>(null);

  const byFilter = useMemo(() => {
    if (filter === 'VERIFIED') return patients.filter(isVerified);
    if (filter === 'UNVERIFIED') return patients.filter((p) => !isVerified(p));
    return patients;
  }, [patients, filter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return byFilter;
    return byFilter.filter((p) =>
      [p.firstName, p.lastName, emailOf(p), p.phone, p.address]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(q)),
    );
  }, [byFilter, query]);

  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const verifiedCount = patients.filter(isVerified).length;

  const tabs = [
    { id: 'ALL', label: t('saPatientsScreen.allCount', 'All ({{count}})', { count: patients.length }) },
    { id: 'VERIFIED', label: t('saPatientsScreen.verifiedCount', 'Verified ({{count}})', { count: verifiedCount }) },
    { id: 'UNVERIFIED', label: t('saPatientsScreen.unverifiedCount', 'Unverified ({{count}})', { count: patients.length - verifiedCount }) },
  ];

  const columns: Column<Patient>[] = [
    {
      key: 'patient',
      header: t('saPatientsScreen.patient', 'Patient'),
      cell: (p) => (
        <div className="flex items-center gap-2.5">
          <span aria-hidden className="font-display grid h-8 w-8 shrink-0 place-items-center rounded-full bg-wash text-[12px] text-action">
            {initials(p)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-ink">{[p.firstName, p.lastName].filter(Boolean).join(' ') || 'Unnamed'}</p>
            <p className="truncate text-[12px] text-muted">{emailOf(p) || 'no email on file'}</p>
          </div>
        </div>
      ),
    },
    { key: 'phone', header: t('saPatientsScreen.phone', 'Phone'), cell: (p) => <span className="whitespace-nowrap tabular-nums text-ink">{p.phone || '\u2014'}</span> },
    { key: 'loc', header: t('saPatientsScreen.location', 'Location'), hideMdToXl: true, cell: (p) => <p className="max-w-[26ch] truncate text-muted" title={p.address}>{p.address || '\u2014'}</p> },
    { key: 'orders', header: t('saPatientsScreen.orders', 'Orders'), numeric: true, cell: (p) => <span className="tabular-nums text-ink">{ordersOf(p)}</span> },
    { key: 'joined', header: t('saPatientsScreen.joined', 'Joined'), cell: (p) => <span className="whitespace-nowrap text-[12px] tabular-nums text-muted">{p.createdAt ? new Date(p.createdAt).toLocaleDateString() : '\u2014'}</span> },
    { key: 'status', header: t('saPatientsScreen.status', 'Status'), cell: (p) => <Tag tone={isVerified(p) ? 'positive' : 'neutral'}>{isVerified(p) ? 'Verified' : 'Unverified'}</Tag> },
  ];

  if (error) {
    return (
      <Panel>
        <div className="p-4">
          <p className="text-[14px] text-alert">{error}</p>
        </div>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('saPatientsScreen.platform', 'Platform')}
        title={t('superAdmin.patients', 'Patients')}
        lede={t('saPatientsScreen.identityOnlyThisRoleSees', 'Identity only. This role sees no clinical records.')}
        facts={[
          { label: t('saPatientsScreen.registered', 'Registered'), value: String(patients.length) },
          { label: t('saPatientsScreen.verified', 'Verified'), value: String(verifiedCount) },
        ]}
        actions={
          <>
            <div className="relative">
              <MagnifyingGlassIcon
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <Input
                type="search"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder={t('saPatientsScreen.nameEmailPhone', 'Name, email, phone')}
                aria-label={t('saPatientsScreen.searchPatients', 'Search patients')}
                className="w-full pl-9 sm:w-[260px]"
              />
            </div>
            <Button variant="secondary" onClick={onRefresh}>
              {t('saPatientsScreen.refresh', 'Refresh')}
            </Button>
          </>
        }
      />

      <Tabs items={tabs} value={filter} onChange={onFilterChange} />

      <Panel className="overflow-hidden">
        {loading ? (
          <SkeletonRows rows={6} className="p-3" />
        ) : pageRows.length === 0 ? (
          <EmptyState
            icon={<UserGroupIcon className="h-7 w-7" aria-hidden />}
            title={t('patients.noPatientsFound', 'No patients found')}
            description={
              query
                ? t('saPatientsScreen.nothingMatchesThatSearchTry', 'Nothing matches that search. Try a name, an email or a phone number.')
                : t('saPatientsScreen.noPatientsHaveRegisteredUnder', 'No patients have registered under this filter.')
            }
            action={
              query ? (
                <Button size="sm" variant="secondary" onClick={() => onQueryChange('')}>
                  {t('saPatientsScreen.clearSearch', 'Clear search')}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={pageRows}
              rowKey={(p) => p.id}
              onRowClick={setSelected}
              activeKey={selected?.id}
            />
            <Pagination page={page} pageSize={PAGE_SIZE} total={filtered.length} onChange={onPageChange} />
          </>
        )}
      </Panel>

      <Drawer
        open={!!selected}
        onClose={() => setSelected(null)}
        title={[selected?.firstName, selected?.lastName].filter(Boolean).join(' ') || 'Patient'}
        subtitle={selected ? emailOf(selected) : undefined}
        footer={
          <p className="text-[12px] leading-relaxed text-muted">
            {t('saPatientsScreen.platformAdministrationSeesIdentityAnd', 'Platform administration sees identity and contact details only. Clinical records stay inside the organisation that holds them.')}
          </p>
        }
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Tag tone={isVerified(selected) ? 'positive' : 'neutral'}>
                {isVerified(selected) ? 'Verified' : 'Unverified'}
              </Tag>
              {selected.createdAt && (
                <span className="text-[12px] text-muted">
                  joined {new Date(selected.createdAt).toLocaleDateString()}
                </span>
              )}
            </div>

            <section>
              <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('saPatientsScreen.contact', 'Contact')}</h3>
              <Record label={t('saPatientsScreen.email', 'Email')} value={emailOf(selected)} />
              <Record label={t('saPatientsScreen.phone', 'Phone')} value={selected.phone} />
              <Record label={t('saPatientsScreen.address', 'Address')} value={selected.address} />
            </section>

            <section>
              <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('saPatientsScreen.person', 'Person')}</h3>
              <Record label={t('saPatientsScreen.dateOfBirth', 'Date of birth')} value={selected.dateOfBirth ? new Date(selected.dateOfBirth).toLocaleDateString() : undefined} />
              <Record label={t('saPatientsScreen.age', 'Age')} value={age(selected.dateOfBirth)} />
              <Record label={t('saPatientsScreen.gender', 'Gender')} value={selected.gender} />
            </section>

            <section>
              <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('saPatientsScreen.account', 'Account')}</h3>
              <Record label={t('saPatientsScreen.joined', 'Joined')} value={selected.createdAt ? new Date(selected.createdAt).toLocaleDateString() : undefined} />
              <Record label={t('saPatientsScreen.orders', 'Orders')} value={String(ordersOf(selected))} />
              <Record label={t('saPatientsScreen.status', 'Status')} value={isVerified(selected) ? 'Verified' : 'Unverified'} />
              <Record label={t('saPatientsScreen.patientId', 'Patient ID')} value={selected.id} />
            </section>
          </div>
        )}
      </Drawer>
    </div>
  );
}
