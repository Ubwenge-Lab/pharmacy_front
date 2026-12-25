'use client';

import api from '@/lib/api';
import { useFetch } from '@/hooks/useFetch';
import PendingApplicationsScreen from './PendingApplicationsScreen';
import { PENDING_KINDS, readRows } from '@/lib/pendingApplications';

export default function PendingApplicationsPage({ kind }: { kind: 'BRANCH' | 'HOSPITAL' }) {
  const cfg = PENDING_KINDS[kind];
  const { data, loading, error, refetch } = useFetch(
    async (signal) => {
      const res = await api.get(cfg.endpoint, { signal });
      return readRows(res.data).map(cfg.normalize);
    },
    [kind],
  );
  return (
    <PendingApplicationsScreen kind={kind} rows={data ?? []} loading={loading} error={error} onRefresh={() => refetch()} />
  );
}
