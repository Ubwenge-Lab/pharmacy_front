'use client';

import { useTranslation } from 'react-i18next';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '@/lib/api';
import { PatientsScreen, type Patient } from '@/components/super-admin/PatientsScreen';

export default function SuperAdminPatientsPage() {
  const { t } = useTranslation();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/super-admin/patients');
      const raw = Array.isArray(res.data) ? res.data : res.data?.data;
      setPatients(Array.isArray(raw) ? raw : []);
    } catch (err) {
      setError(t('saPatients.couldNotLoadPatientsTry', 'Could not load patients. Try again.'));
      toast.error(t('saPatients.failedToLoadPatients', 'Failed to load patients'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <PatientsScreen
      patients={patients}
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
      onRefresh={load}
    />
  );
}
