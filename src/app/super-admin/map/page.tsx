// src/app/super-admin/map/page.tsx
// Super Admin Global Pharmacy Triangulation Map
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import dynamic from 'next/dynamic';
import {
  BuildingStorefrontIcon,
  CheckCircleIcon,
  XCircleIcon,
  MapPinIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
} from '@heroicons/react/24/outline';
import { fetchPharmacyLocations } from '@/services/pharmacies';
import { PharmacyLocation } from '@/features/map/pharmacyData';
import { MapSkeleton } from '@/components/map/MapStates';
import MapLayout from '@/components/map/MapLayout';
import { Button, Input, Panel, PanelBody, Skeleton, Tag } from '@/components/ui';
import PageHeader from '@/components/shell/PageHeader';

const MapView = dynamic(() => import('@/components/map/MapView'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

// Rwanda-wide: zoom out enough to see all provinces
const RWANDA_CENTER: [number, number] = [-1.9403, 29.8739];
const RWANDA_ZOOM = 8;

type FilterStatus = 'all' | 'open' | 'closed';
type FilterActive = 'all' | 'active' | 'inactive';

export default function SuperAdminMapPage() {
  const router = useRouter();
  const { t } = useTranslation();
  const [allPharmacies, setAllPharmacies] = useState<PharmacyLocation[]>([]);
  const [filtered, setFiltered] = useState<PharmacyLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedPharmacy, setSelectedPharmacy] = useState<PharmacyLocation | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [activeFilter, setActiveFilter] = useState<FilterActive>('all');

  useEffect(() => {
    (async () => {
      try {
        const data = await fetchPharmacyLocations();
        setAllPharmacies(data);
        setFiltered(data);
      } catch {
        setAllPharmacies([]);
        setFiltered([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    let result = allPharmacies;
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q) ||
          p.region.toLowerCase().includes(q)
      );
    }
    if (statusFilter !== 'all')
      result = result.filter((p) => (statusFilter === 'open' ? p.status === 'OPEN' : p.status === 'CLOSED'));
    if (activeFilter !== 'all')
      result = result.filter((p) => (activeFilter === 'active' ? p.isActive : !p.isActive));
    setFiltered(result);
  }, [search, statusFilter, activeFilter, allPharmacies]);

  const handleSelectPharmacy = useCallback((p: PharmacyLocation) => {
    setSelectedId(p.id);
    setSelectedPharmacy(p);
  }, []);

  const stats = {
    total: allPharmacies.length,
    active: allPharmacies.filter((p) => p.isActive).length,
    inactive: allPharmacies.filter((p) => !p.isActive).length,
    open: allPharmacies.filter((p) => p.status === 'OPEN').length,
  };

  // ── Sidebar content for MapLayout ──
  const sidebarContent = (
    <div className="flex flex-col gap-4 h-full">
      {/* Detail panel or placeholder */}
      {selectedPharmacy ? (
        <DetailsPanel
          pharmacy={selectedPharmacy}
          onViewDetails={(id) => router.push(`/super-admin/pharmacies/${id}`)}
          onClose={() => { setSelectedId(null); setSelectedPharmacy(null); }}
        />
      ) : (
        <SelectPrompt />
      )}

      {/* Pharmacy index list */}
      <div className="flex-1 overflow-y-auto rounded-tile border border-rule bg-tile" style={{ maxHeight: 300 }}>
        <div className="sticky top-0 z-10 border-b border-rule bg-tile px-3 py-2">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
            {t('saMap.pharmacyIndex', 'Pharmacy index')}
            <span className="ml-2 tabular-nums normal-case tracking-normal">{filtered.length} shown</span>
          </p>
        </div>
        <div className="divide-y divide-rule">
          {loading
            ? [1, 2, 3, 4].map((i) => (
                <div key={i} className="flex gap-3 p-3">
                  <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))
            : filtered.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleSelectPharmacy(p)}
                  className={`flex min-h-14 w-full items-center gap-3 p-3 text-left transition-colors hover:bg-canvas ${
                    selectedId === p.id ? 'bg-accent-wash/60' : ''
                  }`}
                >
                  <span
                    aria-hidden
                    className={`font-display grid h-7 w-7 shrink-0 place-items-center rounded-full text-[12px] ${
                      p.isActive ? 'bg-wash text-action' : 'bg-canvas text-muted'
                    }`}
                  >
                    {p.name?.charAt(0)?.toUpperCase() || 'P'}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold text-ink">{p.name}</p>
                    <p className="truncate text-[12px] text-muted">{p.region}</p>
                  </div>
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${p.status === 'OPEN' ? 'bg-action' : 'bg-muted'}`}
                    aria-label={p.status === 'OPEN' ? t('saMap.openNow', 'Open now') : 'Closed'}
                  />
                </button>
              ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={t('saMap.platform', 'Platform')}
        title={t('saMap.globalPharmacyMap', 'Global pharmacy map')}
        lede={t('saMap.everyRegisteredPharmacyOnThe', 'Every registered pharmacy on the platform, and whether it is open right now.')}
      />

      {/* Counts — four numbers, no per-card rainbow */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { label: t('saMap.pharmacies', 'Pharmacies'), value: stats.total },
          { label: t('saMap.active', 'Active'), value: stats.active },
          { label: t('saMap.inactive', 'Inactive'), value: stats.inactive },
          { label: t('saMap.openNow', 'Open now'), value: stats.open },
        ].map((stat) => (
          <Panel key={stat.label}>
            <PanelBody className="py-2.5">
              <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{stat.label}</p>
              <p className="font-display mt-1 text-[22px] leading-none tabular-nums text-ink">{stat.value}</p>
            </PanelBody>
          </Panel>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <MagnifyingGlassIcon
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <Input
            type="search"
            placeholder={t('saMap.searchPharmacyAreaRegion', 'Search pharmacy, area, region')}
            aria-label={t('saMap.searchPharmacies', 'Search pharmacies')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex rounded-control border border-rule p-0.5" role="group" aria-label={t('saMap.openNow', 'Open now')}>
          {(['all', 'open', 'closed'] as FilterStatus[]).map((v) => (
            <button
              key={v}
              onClick={() => setStatusFilter(v)}
              aria-pressed={statusFilter === v}
              className={
                statusFilter === v
                  ? 'min-h-11 rounded-[2px] bg-wash px-3.5 text-[14px] font-semibold capitalize text-action'
                  : 'min-h-11 rounded-[2px] px-3.5 text-[14px] capitalize text-muted transition-colors hover:text-ink'
              }
            >
              {v}
            </button>
          ))}
        </div>

        <div className="flex rounded-control border border-rule p-0.5" role="group" aria-label={t('saMap.activeState', 'Active state')}>
          {(['all', 'active', 'inactive'] as FilterActive[]).map((v) => (
            <button
              key={v}
              onClick={() => setActiveFilter(v)}
              aria-pressed={activeFilter === v}
              className={
                activeFilter === v
                  ? 'min-h-11 rounded-[2px] bg-wash px-3.5 text-[14px] font-semibold capitalize text-action'
                  : 'min-h-11 rounded-[2px] px-3.5 text-[14px] capitalize text-muted transition-colors hover:text-ink'
              }
            >
              {v}
            </button>
          ))}
        </div>

        <span className="ml-auto text-[14px] tabular-nums text-muted" aria-live="polite">
          {filtered.length} of {allPharmacies.length}
        </span>
      </div>

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted" aria-label={t('saMap.mapLegend', 'Map legend')}>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-action" />{t('saMap.openNow', 'Open now')}
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-muted" />{t('saMap.closedOrInactive', 'Closed or inactive')}
        </li>
        <li>{t('saMap.selectAMarkerOrA', 'Select a marker or a list entry for details.')}</li>
      </ul>

      {/* Map + sidebar via MapLayout */}
      <MapLayout
        mapHeightMobile={360}
        mapHeightTablet={440}
        mapHeightDesktop={540}
        map={
          loading ? (
            <MapSkeleton />
          ) : (
            <MapView
              pharmacies={filtered}
              center={RWANDA_CENTER}
              zoom={RWANDA_ZOOM}
              selectedId={selectedId}
              onSelectPharmacy={handleSelectPharmacy}
              onViewDetails={(id) => router.push(`/super-admin/pharmacies/${id}`)}
              className="h-full"
            />
          )
        }
        sidebar={sidebarContent}
      />
    </div>
  );
}

function SelectPrompt() {
  const { t } = useTranslation();
  return (
    <div className="rounded-tile border border-rule bg-tile p-5 text-center">
      <div className="mx-auto mb-2 grid h-9 w-9 place-items-center rounded-control bg-wash text-action">
        <BuildingStorefrontIcon className="h-4 w-4" aria-hidden />
      </div>
      <p className="text-[14px] font-semibold text-ink">{t('saMap.selectAPharmacy', 'Select a pharmacy')}</p>
      <p className="mt-0.5 text-[12px] text-muted">{t('saMap.clickAMapMarkerOr', 'Click a map marker or an entry in the list.')}</p>
    </div>
  );
}

function DetailsPanel({
  pharmacy,
  onViewDetails,
  onClose,
}: {
  pharmacy: PharmacyLocation;
  onViewDetails: (id: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isOpen = pharmacy.status === 'OPEN';
  return (
    <div className="overflow-hidden rounded-tile border border-rule bg-tile">
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <p className="font-display truncate text-[14px] text-ink">{pharmacy.name}</p>
        <button
          onClick={onClose}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink"
          aria-label={t('saMap.closeDetails', 'Close details')}
        >
          ×
        </button>
      </div>
      <div className="space-y-2.5 px-3 pb-3 text-[14px]">
        <Tag tone={isOpen ? 'positive' : 'neutral'}>
          {isOpen ? t('saMap.openNow', 'Open now') : 'Closed'} · {pharmacy.isActive ? 'Active' : 'Inactive'}
        </Tag>
        {[
          ['Address',     pharmacy.address],
          ['Region',      pharmacy.region],
          ['Phone',       pharmacy.phone],
          ['Hours',       pharmacy.hours],
          ['Rating',      pharmacy.rating ? `${pharmacy.rating} / 5` : '\u2014'],
          ['Coordinates', `${pharmacy.latitude.toFixed(4)}, ${pharmacy.longitude.toFixed(4)}`],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <span className="shrink-0 text-[12px] font-semibold uppercase tracking-[0.1em] text-muted">{label}</span>
            <span className="break-words text-right text-[14px] text-ink">{value}</span>
          </div>
        ))}
        <Button className="mt-1 w-full" onClick={() => onViewDetails(pharmacy.id)}>
          {t('saMap.openFullProfile', 'Open full profile')}
        </Button>
      </div>
    </div>
  );
}
