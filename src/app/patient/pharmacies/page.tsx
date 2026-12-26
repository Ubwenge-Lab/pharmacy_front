// frontend/src/app/patient/pharmacies/page.tsx

'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { BuildingStorefrontIcon, MapPinIcon, PhoneIcon } from '@heroicons/react/24/outline';
import { PageHeading } from '@/components/patient/PatientShell';
import { EmptyState, Input, Panel, SkeletonRows, Tag } from '@/components/ui';

/**
 * Pharmacies the patient can order from.
 *
 * Three things were wrong beyond the paint:
 *
 *  1. The status chip printed the raw enum ("APPROVED") and defaulted to it when
 *     the API said nothing - so an unknown status was shown as approved.
 *  2. The arrow beside "View details" was the literal characters "<>".
 *  3. The Search button did nothing: the list filters as you type, so the button
 *     was a control with no effect.
 */

interface Pharmacy {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  status?: string;
  pharmacyStatus?: string;
  _count?: { medications: number };
}

export default function BrowsePharmaciesPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    api
      .get('/pharmacies')
      .then((res) => {
        const body = res.data?.data ?? res.data;
        setPharmacies(Array.isArray(body) ? body : []);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return pharmacies;
    return pharmacies.filter(
      (p) =>
        (p.name ?? '').toLowerCase().includes(q) ||
        (p.address ?? '').toLowerCase().includes(q),
    );
  }, [pharmacies, query]);

  if (loading) {
    return (
      <div className="space-y-3">
        <SkeletonRows rows={5} />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <PageHeading
        title={t('patient.browsePharmacies', 'Pharmacies')}
        lede={t('patient.findPharmaciesNearYou', 'Every pharmacy approved to dispense through E-Vuze.')}
      />

      <div className="relative">
        <BuildingStorefrontIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('patient.searchPharmacies', 'Search by name or address')}
          aria-label={t('patient.searchPharmacies', 'Search pharmacies')}
          className="pl-8"
        />
      </div>

      <p className="text-[12px] text-muted">
        {filtered.length === 1 ? t('ptPharmacies.onePharmacy', '1 pharmacy') : t('ptPharmacies.manyPharmacies', '{{count}} pharmacies', { count: filtered.length })}
        {query && ` · ${t('ptPharmacies.matching', 'matching “{{query}}”', { query })}`}
      </p>

      {failed ? (
        <Panel>
          <EmptyState
            title={t('patient.pharmaciesUnavailable', 'Could not load pharmacies')}
            description={t('patient.pharmaciesUnavailableHint', 'Pull to refresh, or try again in a moment.')}
          />
        </Panel>
      ) : filtered.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<BuildingStorefrontIcon className="h-7 w-7" aria-hidden />}
            title={
              query
                ? t('patient.noPharmaciesMatch', 'No pharmacy matches that')
                : t('patient.noPharmaciesAvailable', 'No pharmacies are listed yet')
            }
            description={
              query
                ? t('patient.noPharmaciesMatchHint', 'Try a different name or the area it is in.')
                : t('patient.noPharmaciesAvailableHint', 'Approved pharmacies appear here.')
            }
          />
        </Panel>
      ) : (
        <ul className="space-y-2">
          {filtered.map((pharmacy) => {
            const status = pharmacy.pharmacyStatus ?? pharmacy.status;
            const open = status?.toUpperCase() === 'APPROVED';
            return (
              <li key={pharmacy.id}>
                <button
                  onClick={() => router.push(`/patient/pharmacies/${pharmacy.id}`)}
                  className="w-full rounded-tile border border-rule bg-tile p-3.5 text-left transition-colors hover:border-muted"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="min-w-0 text-[14px] font-semibold text-ink">{pharmacy.name}</p>
                    {status && <Tag tone={open ? 'positive' : 'neutral'}>{open ? 'open' : status.toLowerCase()}</Tag>}
                  </div>

                  <p className="mt-1 flex items-start gap-1.5 text-[14px] text-muted">
                    <MapPinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                    <span>{pharmacy.address || t('ptPharmacies.noAddress', 'no address recorded')}</span>
                  </p>

                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-[14px] text-muted">
                      <PhoneIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      <span>{pharmacy.phone || t('ptPharmacies.noPhone', 'no phone recorded')}</span>
                    </p>
                    {typeof pharmacy._count?.medications === 'number' && (
                      <span className="shrink-0 text-[12px] text-muted">
                        {pharmacy._count.medications} medications
                      </span>
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
