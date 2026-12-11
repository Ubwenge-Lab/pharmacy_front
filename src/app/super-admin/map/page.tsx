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
import { Panel, PanelBody } from '@/components/ui';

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
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-y-auto flex-1" style={{ maxHeight: 300 }}>
        <div className="p-4 border-b border-gray-100 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10">
          <h3 className="font-bold text-gray-800 dark:text-gray-100 text-sm">
            Pharmacy Index
            <span className="ml-2 text-xs font-normal text-gray-400">
              {filtered.length} shown
            </span>
          </h3>
        </div>
        <div className="divide-y divide-gray-50 dark:divide-gray-700">
          {loading
            ? [1, 2, 3, 4].map((i) => (
                <div key={i} className="p-3 flex gap-3 animate-pulse">
                  <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-lg shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-3/4" />
                    <div className="h-2.5 bg-gray-100 dark:bg-gray-600 rounded w-1/2" />
                  </div>
                </div>
              ))
            : filtered.map((p) => (
                <button
                  key={p.id}
                  onClick={() => handleSelectPharmacy(p)}
                  className={`w-full text-left p-3 flex items-center gap-3 transition-all hover:bg-gray-50 dark:hover:bg-gray-700/50 ${
                    selectedId === p.id ? 'bg-blue-50 dark:bg-blue-900/20' : ''
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm shrink-0 ${p.isActive ? 'bg-brand-teal/10' : 'bg-gray-100'}`}
                  >
                    🏥
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-gray-800 dark:text-gray-100 truncate">{p.name}</p>
                    <p className="text-xs text-gray-400 truncate">{p.region}</p>
                  </div>
                  <span
                    className={`shrink-0 w-2 h-2 rounded-full ${p.status === 'OPEN' ? 'bg-emerald-400' : 'bg-gray-300'}`}
                  />
                </button>
              ))}
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[22px] leading-tight tracking-[-0.02em] text-ink">
            Global pharmacy map
          </h1>
          <p className="mt-0.5 text-[11.5px] text-muted">
            Every registered pharmacy on the platform, and whether it is open right now.
          </p>
        </div>
      </div>

      {/* Counts — four numbers, no per-card rainbow */}
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {[
          { label: 'Pharmacies', value: stats.total },
          { label: 'Active', value: stats.active },
          { label: 'Inactive', value: stats.inactive },
          { label: 'Open now', value: stats.open },
        ].map((stat) => (
          <Panel key={stat.label}>
            <PanelBody className="py-2.5">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">{stat.label}</p>
              <p className="font-display mt-1 text-[22px] leading-none tabular-nums text-ink">{stat.value}</p>
            </PanelBody>
          </Panel>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <MagnifyingGlassIcon
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            aria-hidden
          />
          <input
            type="text"
            placeholder="Search pharmacy, area, region"
            aria-label="Search pharmacies"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 w-full rounded-control border border-rule bg-tile pl-8 pr-2.5 text-[12px] text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
          />
        </div>

        <div className="flex rounded-control border border-rule p-0.5" role="group" aria-label="Open now">
          {(['all', 'open', 'closed'] as FilterStatus[]).map((v) => (
            <button
              key={v}
              onClick={() => setStatusFilter(v)}
              aria-pressed={statusFilter === v}
              className={
                statusFilter === v
                  ? 'rounded-[2px] bg-wash px-2.5 py-1 text-[10.5px] font-semibold capitalize text-action'
                  : 'rounded-[2px] px-2.5 py-1 text-[10.5px] capitalize text-muted transition-colors hover:text-ink'
              }
            >
              {v}
            </button>
          ))}
        </div>

        <div className="flex rounded-control border border-rule p-0.5" role="group" aria-label="Active state">
          {(['all', 'active', 'inactive'] as FilterActive[]).map((v) => (
            <button
              key={v}
              onClick={() => setActiveFilter(v)}
              aria-pressed={activeFilter === v}
              className={
                activeFilter === v
                  ? 'rounded-[2px] bg-wash px-2.5 py-1 text-[10.5px] font-semibold capitalize text-action'
                  : 'rounded-[2px] px-2.5 py-1 text-[10.5px] capitalize text-muted transition-colors hover:text-ink'
              }
            >
              {v}
            </button>
          ))}
        </div>

        <span className="ml-auto text-[10.5px] tabular-nums text-muted">
          {filtered.length} of {allPharmacies.length}
        </span>
      </div>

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
  return (
    <div className="rounded-tile border border-rule bg-tile p-5 text-center">
      <div className="mx-auto mb-2 grid h-9 w-9 place-items-center rounded-control bg-wash text-action">
        <BuildingStorefrontIcon className="h-4 w-4" aria-hidden />
      </div>
      <p className="text-[12px] font-semibold text-ink">Select a pharmacy</p>
      <p className="mt-0.5 text-[10.5px] text-muted">Click a map marker or an entry in the list.</p>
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
  const isOpen = pharmacy.status === 'OPEN';
  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl overflow-hidden">
      <div
        className="px-5 py-4 flex items-center justify-between text-white"
        style={{ background: 'linear-gradient(135deg, var(--color-brand-navy), var(--color-brand-navy-dark))' }}
      >
        <p className="font-bold text-sm truncate">{pharmacy.name}</p>
        <button 
          onClick={onClose} 
          className="text-white/70 hover:text-white text-xl leading-none ml-2 shrink-0"
          aria-label="Close"
        >
          ×
        </button>
      </div>
      <div className="p-4 space-y-3 text-sm">
        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
            isOpen ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-400' : 'bg-red-50 text-red-600'
          }`}
        >
          <span className={`w-2 h-2 rounded-full ${isOpen ? 'bg-emerald-400' : 'bg-red-400'}`} />
          {isOpen ? 'Open Now' : 'Closed'} · {pharmacy.isActive ? 'Active' : 'Inactive'}
        </span>
        {[
          ['Address',     pharmacy.address],
          ['Region',      pharmacy.region],
          ['Phone',       pharmacy.phone],
          ['Hours',       pharmacy.hours],
          ['Rating',      pharmacy.rating ? `${pharmacy.rating} / 5` : '—'],
          ['Coordinates', `${pharmacy.latitude.toFixed(4)}, ${pharmacy.longitude.toFixed(4)}`],
        ].map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 text-xs">
            <span className="text-gray-400 font-medium shrink-0">{label}</span>
            <span className="text-gray-700 dark:text-gray-200 text-right">{value}</span>
          </div>
        ))}
        <button
          onClick={() => onViewDetails(pharmacy.id)}
          className="w-full mt-1 py-2.5 rounded-xl text-white font-semibold text-sm transition-all hover:opacity-90"
          style={{ background: 'linear-gradient(135deg, var(--color-brand-teal), #207a6c)' }}
        >
          Open Full Profile →
        </button>
      </div>
    </div>
  );
}
