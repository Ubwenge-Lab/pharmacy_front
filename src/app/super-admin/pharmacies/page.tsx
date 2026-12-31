'use client';

import { useTranslation } from 'react-i18next';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/errorHandler';
import { useFetch } from '@/hooks/useFetch';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import { PharmaciesScreen, type Pharmacy } from '@/components/super-admin/PharmaciesScreen';

function PharmaciesContent() {
  const { t } = useTranslation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState(searchParams.get('filter')?.toUpperCase() || 'ALL');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [actionId, setActionId] = useState<string | null>(null);

  const { data, loading, error, refetch } = useFetch<Pharmacy[]>(
    async (signal) => {
      const url =
        filter === 'ALL' ? '/super-admin/pharmacies' : `/super-admin/pharmacies?status=${filter}`;
      const read = (d: unknown) => {
        const raw = Array.isArray(d) ? d : (d as { data?: unknown } | null)?.data;
        return Array.isArray(raw) ? (raw as Pharmacy[]) : [];
      };
      if (filter === 'PENDING') {
        // The pending queue also carries documentCompleteness per row. If it is unavailable, use the plain list.
        try {
          const res = await api.get('/super-admin/pharmacies/pending', { signal });
          return read(res.data);
        } catch (err) {
          if (signal?.aborted) throw err;
        }
      }
      const res = await api.get(url, { signal });
      return read(res.data);
    },
    [filter],
  );

  const approve = async (id: string) => {
    setActionId(id);
    try {
      await api.patch(`/super-admin/pharmacies/${id}/approve`);
      toast.success(t('saPharmacies.pharmacyApproved', 'Pharmacy approved'));
      refetch();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    } finally {
      setActionId(null);
    }
  };

  const reject = async (id: string, reason: string) => {
    setActionId(id);
    try {
      await api.patch(`/super-admin/pharmacies/${id}/reject`, { reason });
      toast.success(t('saPharmacies.applicationRejected', 'Application rejected'));
      refetch();
      return true;
    } catch (err) {
      toast.error(getErrorMessage(err));
      return false;
    } finally {
      setActionId(null);
    }
  };

  return (
    <PharmaciesScreen
      pharmacies={data ?? []}
      loading={loading}
      error={error}
      filter={filter}
      onFilterChange={(id) => {
        setFilter(id);
        setPage(1);
      }}
      query={query}
      onQueryChange={(value) => {
        setQuery(value);
        setPage(1);
      }}
      page={page}
      onPageChange={setPage}
      actionId={actionId}
      onApprove={approve}
      onReject={reject}
      onOpenRecord={(id) => router.push(`/super-admin/pharmacies/${id}`)}
      onRefresh={() => refetch()}
    />
  );
}

export default function PharmaciesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-20">
          <LoadingSpinner />
        </div>
      }
    >
      <PharmaciesContent />
    </Suspense>
  );
}
