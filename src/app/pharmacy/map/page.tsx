'use client';

/**
 * Pharmacy Owner — Branch Triangulation Map
 * Route: /pharmacy/map
 *
 * Shows all branches owned by this pharmacy on a unified map
 * with triangulation lines connecting them and info-cards.
 *
 * API: GET /branches/my-branches
 * Returns: { id, name, address, branchStatus, isActive, manager, latitude?, longitude? }
 */

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BuildingOffice2Icon, MapPinIcon, UsersIcon, ArrowPathIcon, ExclamationCircleIcon, CheckCircleIcon, ClockIcon } from '@heroicons/react/24/outline';
import dynamic from 'next/dynamic';
import { api, unwrapData } from '@/lib/api';
import { Button } from '@/components/ui';
import type { MapMarker } from '@/components/map/BaseMap';
import { MapSkeleton } from '@/components/map/MapStates';

// Dynamic import — Leaflet must not run on the server
const BaseMap = dynamic(() => import('@/components/map/BaseMap'), { ssr: false });

// ── Helpers ────────────────────────────────────────────────────────────────

function statusBadge(status: string, t: (key: string, def: string) => string) {
  switch (status) {
    case 'APPROVED': return { cls: 'bg-wash text-action-press',   label: t('pOwn.mapActive', 'Active'),           icon: CheckCircleIcon };
    case 'INVITED':  return { cls: 'bg-accent-wash text-alert',  label: t('pOwn.mapPendingSetup', 'Pending Setup'),    icon: ClockIcon };
    case 'PENDING':  return { cls: 'bg-canvas text-muted',        label: t('pOwn.mapPendingApproval', 'Pending Approval'), icon: ClockIcon };
    default:         return { cls: 'bg-canvas text-muted',        label: status ?? '—',      icon: ExclamationCircleIcon };
  }
}

// ── Branch Info Card ───────────────────────────────────────────────────────

function BranchCard({ branch, active, onClick }: { branch: any; active: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  const st = statusBadge(branch.branchStatus, t);
  const StatusIcon = st.icon;
  const hasCoords = branch.latitude != null && branch.longitude != null;

  return (
    <button
      onClick={onClick}
      className={
        'w-full text-left rounded-tile p-4 border transition-all duration-150 ' +
        (active ? 'border-action bg-wash' : 'border-rule bg-tile hover:border-muted')
      }
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <p className="font-semibold text-ink text-sm leading-tight">{branch.name}</p>
        <span
          className={'shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] font-semibold ' + st.cls}
        >
          <StatusIcon className="w-[10px] h-[10px]" />
          {st.label}
        </span>
      </div>

      <div className="flex items-start gap-1.5 text-xs text-muted mb-1">
        <MapPinIcon className="w-3 h-3 shrink-0 mt-0.5 text-action" />
        <span className="line-clamp-2">{branch.address || '—'}</span>
      </div>

      {branch.manager?.email && (
        <div className="flex items-center gap-1.5 text-xs text-ink">
          <UsersIcon className="w-3 h-3" />
          <span className="truncate">{branch.manager.email}</span>
        </div>
      )}

      {!hasCoords && (
        <p className="mt-2 flex items-center gap-1 text-[12px] text-alert">
          <ExclamationCircleIcon className="w-[11px] h-[11px]" />
          {t('pOwn.noCoordinatesWonTAppear', 'No coordinates - won\'t appear on map')}
        </p>
      )}
    </button>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function PharmacyMapPage() {
  const { t } = useTranslation();

  const [branches, setBranches]           = useState<any[]>([]);
  const [loading, setLoading]             = useState(true);
  const [error, setError]                 = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<any | null>(null);
  const [triangulate, setTriangulate]     = useState(true);
  const [filterStatus, setFilterStatus]   = useState<string>('ALL');

  const load = async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await api.get('/branches/my-branches');
      const data = unwrapData(res.data);
      setBranches(data);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Build map markers from branches that have coordinates
  const mappableBranches = branches.filter(b =>
    b.latitude != null && b.longitude != null &&
    (filterStatus === 'ALL' || b.branchStatus === filterStatus)
  );

  const markers: MapMarker[] = mappableBranches.map(b => ({
    id:       b.id,
    lat:      b.latitude,
    lng:      b.longitude,
    label:    b.name,
    sublabel: b.address,
    type:     'own',
    status:   statusBadge(b.branchStatus, t).label,
  }));

  const filteredList = branches.filter(b =>
    filterStatus === 'ALL' || b.branchStatus === filterStatus
  );

  const handleMarkerClick = (marker: MapMarker) => {
    const branch = branches.find(b => b.id === marker.id);
    if (branch) setSelectedBranch(branch);
  };

  // Stats
  const totalActive   = branches.filter(b => b.branchStatus === 'APPROVED').length;
  const totalPending  = branches.filter(b => b.branchStatus !== 'APPROVED').length;
  const totalMapped   = branches.filter(b => b.latitude != null).length;

  return (
    <div className="space-y-6">
      {/* Toolbar — the topbar already names the screen; this states the network's state */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[14px] text-muted">
          <span className="font-semibold text-ink">{branches.length}</span>{' '}
          {branches.length === 1 ? 'branch' : 'branches'} ·{' '}
          <span className="font-semibold text-ink">{totalActive}</span> {t('pOwn.active', 'active')}
          {totalPending > 0 && (
            <>
              {' · '}
              <span className="font-semibold text-alert">{totalPending}</span> {t('pOwn.pendingSetup', 'pending setup')}
            </>
          )}
          {' · '}
          <span className="font-semibold text-ink">{totalMapped}</span> {t('pOwn.onTheMap', 'on the map')}
        </p>
        <Button size="sm" variant="secondary" onClick={load} loading={loading}>
          <ArrowPathIcon className="h-3.5 w-3.5" aria-hidden />
          {t('pOwn.refresh', 'Refresh')}
        </Button>
      </div>

      {error ? (
        <div className="flex items-center justify-center h-64 rounded-tile border border-rule bg-canvas">
          <div className="text-center space-y-2">
            <ExclamationCircleIcon className="w-7 h-7 mx-auto text-muted" />
            <p className="text-sm text-muted">{t('pOwn.failedToLoadBranches', 'Failed to load branches.')}</p>
            <button onClick={load} className="text-xs font-medium underline text-action">{t('pOwn.tryAgain', 'Try again')}</button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Map panel */}
          <div className="lg:col-span-2 space-y-3">
            {/* Map controls */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              {/* Status filter */}
              <div className="flex bg-canvas rounded-tile p-0.5 text-xs font-semibold gap-0.5">
                {['ALL', 'APPROVED', 'INVITED', 'PENDING'].map(s => (
                  <button
                    key={s}
                    onClick={() => setFilterStatus(s)}
                    className={
                      'px-3 py-1.5 rounded-control transition-all ' +
                      (filterStatus === s ? 'bg-tile text-ink shadow-sm' : 'text-muted')
                    }
                  >
                    {s === 'ALL' ? t('pOwn.all', 'All') : s === 'APPROVED' ? t('pOwn.active2', 'Active') : s === 'INVITED' ? t('pOwn.invited', 'Invited') : t('pOwn.pending', 'Pending')}
                  </button>
                ))}
              </div>

              {/* Triangulation toggle */}
              <button
                onClick={() => setTriangulate(v => !v)}
                className={
                  'flex items-center gap-2 px-3 py-1.5 rounded-control border text-xs font-medium transition-all ' +
                  (triangulate ? 'border-action bg-wash text-action' : 'border-rule bg-tile text-muted')
                }
              >
                <BuildingOffice2Icon className="w-[13px] h-[13px]" />
                {t('pOwn.triangulation', 'Triangulation')} {triangulate ? 'On' : t('pOwn.off', 'Off')}
              </button>
            </div>

            {/* Map */}
            {loading ? (
              <div style={{ height: '520px' }}><MapSkeleton /></div>
            ) : mappableBranches.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center rounded-tile border border-dashed border-rule bg-canvas gap-3"
                style={{ height: '520px' }}
              >
                <MapPinIcon className="w-8 h-8 text-muted" />
                <p className="text-sm text-muted">{t('pOwn.noBranchesWithCoordinatesTo', 'No branches with coordinates to display.')}</p>
                <p className="text-xs text-muted">{t('pOwn.addLatitudeLongitudeWhenCreating', 'Add latitude/longitude when creating branches.')}</p>
              </div>
            ) : (
              <BaseMap
                markers={markers}
                triangulate={triangulate}
                height="520px"
                onMarkerClick={handleMarkerClick}
                className="shadow-sm"
              />
            )}
          </div>

          {/* Branch list panel */}
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-muted uppercase tracking-wide">
                {t(filteredList.length === 1 ? 'pOwn.branchCountOne' : 'pOwn.branchCountMany', { count: filteredList.length })}
              </p>
              {selectedBranch && (
                <button
                  onClick={() => setSelectedBranch(null)}
                  className="text-xs text-muted hover:text-muted"
                >
                  {t('pOwn.clearSelection', 'Clear selection')}
                </button>
              )}
            </div>

            <div className="space-y-2 overflow-y-auto pr-1" style={{ maxHeight: '520px' }}>
              {loading ? (
                [...Array(4)].map((_, i) => (
                  <div key={i} className="h-24 rounded-tile bg-canvas animate-pulse" />
                ))
              ) : filteredList.length === 0 ? (
                <p className="text-sm text-muted text-center py-8">{t('pOwn.noBranchesFound', 'No branches found.')}</p>
              ) : (
                filteredList.map(b => (
                  <BranchCard
                    key={b.id}
                    branch={b}
                    active={selectedBranch?.id === b.id}
                    onClick={() => setSelectedBranch((prev: any) => prev?.id === b.id ? null : b)}
                  />
                ))
              )}
            </div>

            {/* Selected branch detail card */}
            {selectedBranch && (
              <div className="rounded-tile border border-action p-4 bg-tile space-y-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="w-7 h-7 rounded-control flex items-center justify-center bg-wash">
                    <BuildingOffice2Icon className="w-[14px] h-[14px] text-action" />
                  </div>
                  <p className="font-bold text-ink text-sm">{selectedBranch.name}</p>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex gap-2">
                    <span className="text-muted w-16 shrink-0">{t('pOwn.address', 'Address')}</span>
                    <span className="text-ink font-medium">{selectedBranch.address || '—'}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="text-muted w-16 shrink-0">{t('pOwn.manager', 'Manager')}</span>
                    <span className="font-medium truncate text-ink">{selectedBranch.manager?.email || t('pOwn.unassigned', 'Unassigned')}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="text-muted w-16 shrink-0">{t('pOwn.phone', 'Phone')}</span>
                    <span className="text-ink font-medium">{selectedBranch.phone || '—'}</span>
                  </div>
                  <div className="flex gap-2">
                    <span className="text-muted w-16 shrink-0">{t('pOwn.coords', 'Coords')}</span>
                    <span className="text-muted font-mono text-[12px]">
                      {selectedBranch.latitude != null
                        ? `${selectedBranch.latitude.toFixed(4)}, ${selectedBranch.longitude.toFixed(4)}`
                        : t('pOwn.notSet', 'Not set')}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
