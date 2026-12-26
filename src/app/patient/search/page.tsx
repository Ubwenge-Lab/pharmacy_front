// src/app/patient/search/page.tsx
'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { useCart } from '@/context/CartContext';
import toast from 'react-hot-toast';
import {
  MagnifyingGlassIcon,
  MapPinIcon,
  MapIcon,
  ListBulletIcon,
} from '@heroicons/react/24/outline';
import dynamic from 'next/dynamic';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import NearbyPharmacyList from '@/components/map/NearbyPharmacyList';
import MapLayout from '@/components/map/MapLayout';
import { LocationDeniedState, OfflineState, MapSkeleton } from '@/components/map/MapStates';
import { fetchNearbyPharmacies, fetchPharmacyLocations } from '@/services/pharmacies';
import { PharmacyLocation, DEFAULT_CENTER, DEFAULT_ZOOM } from '@/features/map/pharmacyData';
import { useGeolocation } from '@/hooks/useGeolocation';
import { Medication } from '@/types';
import { PageHeading } from '@/components/patient/PatientShell';
import MedicineSearchBox from '@/components/patient/MedicineSearchBox';
import { rememberSearch } from '@/lib/recentMedicineSearches';
import { Button, Input, Panel, Tabs } from '@/components/ui';

// Leaflet must never touch SSR – dynamic import is mandatory
const MapView = dynamic(() => import('@/components/map/MapView'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

export default function SearchPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const { addToCart } = useCart();

  const [activeTab, setActiveTab] = useState<'pharmacies' | 'medications'>('pharmacies');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [medications, setMedications] = useState<Medication[]>([]);
  const [medLoading, setMedLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  // Map state
  const [allPharmacies, setAllPharmacies] = useState<PharmacyLocation[]>([]);
  const [mapPharmacies, setMapPharmacies] = useState<PharmacyLocation[]>([]);
  const [mapLoading, setMapLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>(DEFAULT_CENTER);

  const { status: geoStatus, coords, requestLocation } = useGeolocation();

  // Load all pharmacies on mount
  useEffect(() => {
    if (activeTab === 'pharmacies') loadPharmacies();
  }, [activeTab]);

  const loadPharmacies = async () => {
    setMapLoading(true);
    try {
      const data = await fetchPharmacyLocations();
      setAllPharmacies(data ?? []);
      setMapPharmacies(data ?? []);
    } catch {
      toast.error(t('ptSearch.failedToLoadPharmacies', 'Failed to load pharmacies.'));
    } finally {
      setMapLoading(false);
    }
  };

  // Reload nearby when location granted
  useEffect(() => {
    if (geoStatus === 'success' && coords) {
      setMapCenter(coords);
      (async () => {
        setMapLoading(true);
        const nearby = await fetchNearbyPharmacies(coords[0], coords[1]);
        setMapPharmacies(nearby ?? []);
        setMapLoading(false);
      })();
    }
  }, [geoStatus, coords]);

  // Compute routes from user to the 3 nearest pharmacies
  const routes = (geoStatus === 'success' && coords && mapPharmacies.length > 0)
    ? mapPharmacies.slice(0, 3).filter(p => p.latitude && p.longitude).map(p => ({
        points: [coords, [p.latitude!, p.longitude!]] as [number, number][],
        color: 'var(--color-action)',
        weight: 3,
        dashed: true
      }))
    : [];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(searchQuery);
  };

  const runSearch = async (term: string) => {
    const q = term.trim();
    if (!q) return;

    if (activeTab === 'pharmacies') {
      const q2 = q.toLowerCase();
      const filtered = allPharmacies.filter(
        (p) =>
          (p.name ?? '').toLowerCase().includes(q2) ||
          (p.address ?? '').toLowerCase().includes(q2),
      );
      // Showing the full list when nothing matched told the patient their search
      // had worked. An empty result is an answer.
      setMapPharmacies(filtered);
      if (!filtered.length) toast.error(t('search.noPharmaciesMatched', 'No pharmacy matches that search.'));
      setViewMode('list');
      return;
    }

    setMedLoading(true);
    setSearched(true);
    try {
      rememberSearch(q);
      const res = await api.get(`/medications/search?query=${encodeURIComponent(q)}`);
      setMedications(res.data);
      if (!res.data.length) toast.error(t('errors.noMedicationsFound'));
    } catch {
      toast.error(t('errors.searchFailed'));
    } finally {
      setMedLoading(false);
    }
  };

  const handleSelectPharmacy = useCallback((p: PharmacyLocation) => {
    setSelectedId(p.id);
  }, []);

  const handleViewDetails = useCallback(
    (id: string) => router.push(`/patient/pharmacies/${id}`),
    [router]
  );

  const handleAddToCart = (med: Medication) => {
    addToCart({
      medicationId: med.id,
      name: med.name,
      price: med.price,
      quantity: 1,
      pharmacyId: med.pharmacyId || med.pharmacy?.id || '',
      branchId: med.branchId || med.branch?.id || '',
      pharmacyName: med.pharmacy?.name || '',
      requiresPrescription: med.requiresPrescription,
      imageUrl: med.imageUrl,
    });
    toast.success(t('ptSearch.addedToCart', '{{name}} added to cart!', { name: med.name }));
  };

  // ── Header slot for MapLayout ──
  const mapHeader = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h3 className="text-lg font-bold text-ink ">
        {geoStatus === 'success' ? t('search.pharmaciesNearYou') : t('search.allPharmacies')}
        <span
          className="ml-2 text-sm font-normal px-2 py-0.5 rounded-full bg-wash text-action"
        >
          {mapPharmacies.length}
        </span>
      </h3>
      {/* Map / List toggle */}
      <div className="flex gap-2">
        <button
          onClick={() => setViewMode('map')}
          title={t('ptSearch.mapView', 'Map view')}
          className={`p-2.5 rounded-control transition-all ${viewMode === 'map' ? 'bg-action text-white' : 'bg-canvas text-muted'}`}
        >
          <MapIcon className="w-5 h-5" />
        </button>
        <button
          onClick={() => setViewMode('list')}
          title={t('ptSearch.listView', 'List view')}
          className={`p-2.5 rounded-control transition-all ${viewMode === 'list' ? 'bg-action text-white' : 'bg-canvas text-muted'}`}
        >
          <ListBulletIcon className="w-5 h-5" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      <PageHeading
        eyebrow={t('ptSearch.patientCare', 'Patient - Care')}
        facts={[
          { label: t('ptSearch.pharmacies', 'Pharmacies'), value: mapLoading ? '-' : String(allPharmacies.length) },
          { label: t('ptSearch.onTheMap', 'On the map'), value: mapLoading ? '-' : String(mapPharmacies.length) },
          { label: t('ptSearch.yourLocation', 'Your location'), value: geoStatus === 'success' ? t('ptSearch.sharedThisVisit', 'Shared this visit') : geoStatus === 'denied' ? 'Blocked' : t('ptSearch.notShared', 'Not shared') },
        ]}
        title={t('patient.findPharmacyAndMedicine', 'Find a pharmacy or medicine')}
        lede={t('search.searchNearby', 'Search your area, or browse every pharmacy on E-Vuze.')}
      />

      {/* Search bar */}
      <Panel className="p-2.5">
        <form onSubmit={handleSearch} className="flex gap-2">
          {activeTab === 'medications' ? (
            <MedicineSearchBox
              className="flex-1"
              value={searchQuery}
              onChange={setSearchQuery}
              onSelect={(text) => void runSearch(text)}
              placeholder={t('search.searchPlaceholder', 'Medicine name')}
              ariaLabel={t('common.search', 'Search')}
            />
          ) : (
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'pharmacies'
                  ? t('search.searchPharmaciesPlaceholder', 'Pharmacy name or area')
                  : t('search.searchPlaceholder', 'Medicine name')
              }
              aria-label={t('common.search', 'Search')}
              className="pl-8"
            />
          </div>
          )}
          <Button type="submit" className="shrink-0">
            {t('common.search', 'Search')}
          </Button>
        </form>
      </Panel>

      <Tabs
        items={[
          { id: 'pharmacies', label: t('pharmacies.pharmacies', 'Pharmacies') },
          { id: 'medications', label: t('medications.medications', 'Medicines') },
        ]}
        value={activeTab}
        onChange={(id) => setActiveTab(id as 'pharmacies' | 'medications')}
      />

      {/* ── PHARMACIES TAB ── */}
      {activeTab === 'pharmacies' && (
        <>
          {/* State banners */}
          {geoStatus === 'denied' && (
            <LocationDeniedState onManual={() => setViewMode('list')} />
          )}
          {typeof navigator !== 'undefined' && !navigator.onLine && <OfflineState />}

          {/* "Find Near Me" prompt */}
          {geoStatus !== 'success' && geoStatus !== 'denied' && (
            <div
              className="flex flex-col items-start justify-between gap-3 rounded-tile border border-rule bg-wash p-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3">
                <MapPinIcon className="h-6 w-6 shrink-0 text-action" aria-hidden />
                <div>
                  <p className="text-[14px] font-semibold text-ink">{t('search.findNearMe')}</p>
                  <p className="text-[14px] text-muted">
                    {t('search.locationAccessDesc')}
                  </p>
                </div>
              </div>
              <button
                onClick={requestLocation}
                disabled={geoStatus === 'loading'}
                className="shrink-0 px-6 py-2.5 bg-tile font-bold text-sm rounded-control transition-all hover:bg-canvas disabled:opacity-60 text-action"
              >
                {geoStatus === 'loading' ? t('search.locating') : t('search.useMyLocation')}
              </button>
            </div>
          )}

          {/* MAP view – uses MapLayout for responsive breakpoints */}
          {viewMode === 'map' && (
            <MapLayout
              header={mapHeader}
              mapHeightMobile={320}
              mapHeightTablet={420}
              mapHeightDesktop={520}
              map={
                <MapView
                  pharmacies={mapPharmacies}
                  center={mapCenter}
                  zoom={14}
                  selectedId={selectedId}
                  routes={routes}
                  onSelectPharmacy={handleSelectPharmacy}
                  onViewDetails={handleViewDetails}
                  userLocation={coords}
                  className="h-full"
                />
              }
              sidebar={
                <NearbyPharmacyList
                  pharmacies={mapPharmacies}
                  selectedId={selectedId}
                  onSelect={handleSelectPharmacy}
                  onViewDetails={handleViewDetails}
                  loading={mapLoading}
                />
              }
            />
          )}

          {/* LIST-ONLY view */}
          {viewMode === 'list' && (
            <div>
              {mapHeader}
              <div className="mt-4">
                <NearbyPharmacyList
                  pharmacies={mapPharmacies}
                  selectedId={selectedId}
                  onSelect={handleSelectPharmacy}
                  onViewDetails={handleViewDetails}
                  loading={mapLoading}
                />
              </div>
            </div>
          )}
        </>
      )}

      {/* ── MEDICATIONS TAB ── */}
      {activeTab === 'medications' && (
        <>
          {medLoading && (
            <div className="flex justify-center py-12">
              <LoadingSpinner />
            </div>
          )}
          {!medLoading && searched && medications.length > 0 && (
            <Panel className="overflow-hidden p-0">
              <div className="flex items-baseline justify-between border-b border-rule px-3 py-2">
                <span className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('medications.medications', 'Medicines')}</span>
                <span className="text-[12px] tabular-nums text-muted">{medications.length}</span>
              </div>
              <div className="divide-y divide-rule">
                {medications.map((med) => (
                  <div key={med.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">{med.name}</p>
                      <p className="truncate text-[12px] text-muted">{t('search.availableAt', 'Available at')} {med.pharmacy?.name}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[14px] font-semibold tabular-nums text-ink">RWF {med.price?.toLocaleString()}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[12px] font-semibold ${med.quantity > 0 ? 'bg-wash text-action' : 'bg-accent-wash text-alert'}`}>
                        {med.quantity > 0 ? `${t('inventory.inStock', 'In stock')} (${med.quantity})` : t('inventory.outOfStock', 'Out of stock')}
                      </span>
                      <Button size="sm" onClick={() => handleAddToCart(med)} disabled={med.quantity === 0} className="min-h-[44px] sm:min-h-0">
                        {t('medications.addToCart', 'Add to cart')}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <p className="border-t border-rule px-3 py-2 text-[12px] tabular-nums text-muted">{t('ptSearch.endOfResults', 'End of results -')} {medications.length} of {medications.length}</p>
            </Panel>
          )}
          {!medLoading && searched && medications.length === 0 && (
            <Panel className="p-6 text-center">
              <p className="text-[14px] font-semibold text-ink">{t('search.noMedicationsFound', 'No medicines found')}</p>
              <p className="mt-1 text-[12px] text-muted">{t('ptSearch.checkTheSpellingOrTry', 'Check the spelling, or try the generic name.')}</p>
            </Panel>
          )}
          {!searched && (
            <Panel className="p-6 text-center">
              <p className="text-[14px] font-semibold text-ink">{t('search.enterMedicationName', 'Enter a medicine name')}</p>
              <p className="mt-1 text-[12px] text-muted">{t('ptSearch.searchAboveToSeeWhich', 'Search above to see which pharmacies stock it.')}</p>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
