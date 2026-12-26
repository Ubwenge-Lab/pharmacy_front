'use client';

/**
 * Branch Manager — Localized Map View
 * Route: /branch/map
 *
 * APIs used:
 *  GET /triangulation/manager  → { managerBranch, sisterBranches[] with distance }
 *  GET /triangulation/competitors → PharmacyLocationDto[] (within 3 km, competitor branches)
 */

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  MapPin, Navigation, GitBranch, RefreshCw,
  AlertCircle, Building2, Eye, EyeOff, Users,
} from 'lucide-react';
import dynamic from 'next/dynamic';
import api from '@/lib/api';
import type { MapMarker } from '@/components/map/BaseMap';
import { MapSkeleton } from '@/components/map/MapStates';
import PageHeader from '@/components/shell/PageHeader';

const NAVY = 'var(--color-action)';
const TEAL = 'var(--color-action)';
const RED  = 'var(--color-alert)';
const AMBER = 'var(--color-amber)';

const BaseMap = dynamic(() => import('@/components/map/BaseMap'), { ssr: false });

// ── Helpers ─────────────────────────────────────────────────────────────────

function fmtKm(km: number) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}

// ── Sister Branch Card ───────────────────────────────────────────────────────

function SisterCard({
  branch,
  active,
  onClick,
}: {
  branch: any;
  active: boolean;
  onClick: () => void;
}) {
  return (
  <button
  onClick={onClick}
  className="w-full text-left rounded-control p-3.5 border transition-all duration-150"
  style={{
  backgroundColor: active ? 'var(--color-wash)' : 'var(--color-tile)',
  borderColor:  active ? AMBER : 'var(--color-rule)',
  }}
  >
  <div className="flex items-center gap-2.5">
  <div
  className="w-8 h-8 rounded-control flex items-center justify-center shrink-0"
  style={{ backgroundColor: active ? 'var(--color-wash)' : 'var(--color-canvas)' }}
  >
  <GitBranch size={14} style={{ color: active ? AMBER : 'var(--color-muted)' }} />
  </div>
  <div className="min-w-0 flex-1">
  <p className="font-semibold text-ink text-sm truncate">{branch.displayName}</p>
  <p className="text-xs text-muted truncate">{branch.address || '—'}</p>
  </div>
  {branch.distance != null && (
  <span
  className="shrink-0 text-[12px] font-semibold px-2 py-0.5 rounded-full"
  style={{ backgroundColor: 'var(--color-amber-wash)', color: 'var(--color-amber)' }}
  >
  {fmtKm(branch.distance)}
  </span>
  )}
  </div>
  </button>
  );
}

// ── Competitor Card ──────────────────────────────────────────────────────────

function CompetitorCard({
  branch,
  active,
  onClick,
}: {
  branch: any;
  active: boolean;
  onClick: () => void;
}) {
  return (
  <button
  onClick={onClick}
  className="w-full text-left rounded-control p-3.5 border transition-all duration-150"
  style={{
  backgroundColor: active ? 'var(--color-accent-wash)' : 'var(--color-tile)',
  borderColor:  active ? RED : 'var(--color-rule)',
  }}
  >
  <div className="flex items-center gap-2.5">
  <div
  className="w-8 h-8 rounded-control flex items-center justify-center shrink-0"
  style={{ backgroundColor: active ? 'var(--color-accent-wash)' : 'var(--color-canvas)' }}
  >
  <Building2 size={14} style={{ color: active ? RED : 'var(--color-accent)' }} />
  </div>
  <div className="min-w-0 flex-1">
  <p className="font-semibold text-ink text-sm truncate">{branch.name}</p>
  <p className="text-xs text-muted truncate">{branch.address || '—'}</p>
  </div>
  {branch.distance != null && (
  <span
  className="shrink-0 text-[12px] font-semibold px-2 py-0.5 rounded-full"
  style={{ backgroundColor: 'var(--color-accent-wash)', color: 'var(--color-ink)' }}
  >
  {fmtKm(branch.distance)}
  </span>
  )}
  </div>
  </button>
  );
}

// ── Quick stat pill ──────────────────────────────────────────────────────────


// ── Page ─────────────────────────────────────────────────────────────────────

export default function BranchMapPage() {
  const { t } = useTranslation();

  const [managerBranch, setManagerBranch]  = useState<any | null>(null);
  const [sisterBranches, setSisterBranches]  = useState<any[]>([]);
  const [competitors, setCompetitors]  = useState<any[]>([]);
  const [loading, setLoading]  = useState(true);
  const [error, setError]  = useState(false);
  const [showSisters, setShowSisters]  = useState(true);
  const [showCompetitors, setShowCompetitors] = useState(false);
  const [selectedMarker, setSelectedMarker]  = useState<MapMarker | null>(null);
  const [activeCard, setActiveCard]  = useState<string | null>(null);

  const load = async () => {
  setLoading(true);
  setError(false);
  try {
  const [triRes, compRes] = await Promise.allSettled([
  api.get('/triangulation/manager'),
  api.get('/triangulation/competitors'),
  ]);

  if (triRes.status === 'fulfilled') {
  const data = triRes.value.data;
  setManagerBranch(data?.managerBranch ?? null);
  setSisterBranches(Array.isArray(data?.sisterBranches) ? data.sisterBranches : []);
  }

  if (compRes.status === 'fulfilled') {
  const data = compRes.value.data;
  setCompetitors(Array.isArray(data) ? data : []);
  }

  } catch {
  setError(true);
  } finally {
  setLoading(false);
  }
  };

  useEffect(() => { load(); }, []);

  // ── Build markers ──────────────────────────────────────────────────────────

  const markers: MapMarker[] = [];

  if (managerBranch?.latitude != null) {
  markers.push({
  id:  managerBranch.id ?? 'my-branch',
  lat:  managerBranch.latitude,
  lng:  managerBranch.longitude,
  label:  managerBranch.displayName ?? managerBranch.name ?? t('bPg.myBranch', 'My Branch'),
  sublabel: managerBranch.address,
  type: 'own',
  status: 'My Branch',
  });
  }

  if (showSisters) {
  sisterBranches
  .filter(b => b.latitude != null && b.longitude != null)
  .forEach(b =>
  markers.push({
  id:  b.id,
  lat:  b.latitude,
  lng:  b.longitude,
  label:  b.displayName ?? b.name,
  sublabel: b.address,
  type: 'sibling',
  status:  b.distance != null ? t('brC.sisterKm', { defaultValue: 'Sister · {{km}}', km: fmtKm(b.distance) }) : t('bPg.sisterBranch', 'Sister Branch'),
  meta:  { distance: b.distance },
  })
  );
  }

  if (showCompetitors) {
  competitors
  .filter(c => c.latitude != null && c.longitude != null)
  .forEach(c =>
  markers.push({
  id:  c.id,
  lat:  c.latitude,
  lng:  c.longitude,
  label:  c.name,
  sublabel: c.address,
  type: 'competitor',
  status:  c.distance != null ? t('brC.competitorKm', { defaultValue: 'Competitor · {{km}}', km: fmtKm(c.distance) }) : t('bPg.competitor', 'Competitor'),
  meta:  { distance: c.distance, phone: c.phone, hours: c.hours },
  })
  );
  }

  // ── Derived counts ─────────────────────────────────────────────────────────

  const sistersWithCoords  = sisterBranches.filter(b => b.latitude != null);
  const sistersNoCoords  = sisterBranches.filter(b => b.latitude == null);
  const competitorsWithCoords = competitors.filter(c => c.latitude != null);

  // ── Triangulation: draw lines from managerBranch → each sister (star pattern) ──
  // We pass triangulate=true only when own + sisters are shown; BaseMap draws mesh.
  // The "star" feel comes naturally since managerBranch is always marker[0].
  const doTriangulate = showSisters && sistersWithCoords.length > 0 && managerBranch?.latitude != null;


  return (
  <div className="space-y-3">

  <PageHeader
  eyebrow={t('bPg.branchNetwork', 'Branch - network')}
  title={t('bPg.networkMap', 'Network map')}
  lede={t('bPg.yourBranchSisterBranchesAnd', 'Your branch, sister branches and nearby competitors.')}
  facts={[
  { label: t('bPg.sisterBranches', 'Sister branches'), value: String(sisterBranches.length) },
  { label: t('bPg.onMap', 'On map'), value: String(sistersWithCoords.length) },
  { label: t('bPg.competitorsNearby', 'Competitors nearby'), value: String(competitorsWithCoords.length) },
  ]}
  actions={
  <button onClick={load} disabled={loading} aria-label={t('bPg.refreshMapData', 'Refresh map data')} title={t('bPg.refresh', 'Refresh')}
  className="grid h-8 w-8 place-items-center rounded-control border border-rule text-muted hover:bg-canvas hover:text-ink disabled:opacity-50">
  <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
  </button>
  }
  />

  {error ? (
  <div className="flex items-center justify-center h-64 rounded-tile border border-rule bg-canvas">
  <div className="text-center space-y-2">
  <AlertCircle size={28} className="mx-auto text-muted" />
  <p className="text-sm text-muted">{t('bPg.failedToLoadMapData', 'Failed to load map data.')}</p>
  <button onClick={load} className="text-xs font-medium underline" style={{ color: TEAL }}>
  {t('bPg.tryAgain', 'Try again')}
  </button>
  </div>
  </div>
  ) : (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

  {/* Map column */}
  <div className="lg:col-span-2 space-y-3">

  {/* Layer toggles */}
  <div className="flex items-center gap-2 flex-wrap">
  <span className="text-xs font-semibold text-muted uppercase tracking-wide mr-1">{t('bPg.layers', 'Layers')}</span>

  {/* Sister branches */}
  <button
  onClick={() => setShowSisters(v => !v)}
  className="flex min-h-11 items-center gap-1.5 px-3 py-1.5 rounded-control border text-xs font-medium transition-all"
  style={
  showSisters
  ? { backgroundColor: 'var(--color-wash)', borderColor: AMBER, color: 'var(--color-ink)' }
  : { backgroundColor: 'var(--color-tile)',  borderColor: 'var(--color-rule)', color: 'var(--color-muted)' }
  }
  >
  {showSisters ? <Eye size={12} /> : <EyeOff size={12} />}
  {t('bPg.sisterBranches2', 'Sister Branches')}
  </button>

  {/* Competitors — now live */}
  <button
  onClick={() => setShowCompetitors(v => !v)}
  className="flex min-h-11 items-center gap-1.5 px-3 py-1.5 rounded-control border text-xs font-medium transition-all"
  style={
  showCompetitors
  ? { backgroundColor: 'var(--color-accent-wash)', borderColor: RED, color: RED }
  : { backgroundColor: 'var(--color-tile)',  borderColor: 'var(--color-rule)', color: 'var(--color-muted)' }
  }
  >
  {showCompetitors ? <Eye size={12} /> : <EyeOff size={12} />}
  <Users size={12} />
  {t('bPg.competitors', 'Competitors')}
  {competitorsWithCoords.length > 0 && (
  <span
  className="ml-1 px-1.5 py-0.5 rounded-full text-[12px] font-semibold"
  style={{ backgroundColor: 'var(--color-accent-wash)', color: 'var(--color-ink)' }}
  >
  {competitorsWithCoords.length}
  </span>
  )}
  </button>
  </div>

  {/* Map canvas */}
  {loading ? (
  <div style={{ height: '480px' }}><MapSkeleton /></div>
  ) : markers.length === 0 ? (
  <div
  className="flex flex-col items-center justify-center rounded-tile border border-dashed border-rule bg-canvas gap-3"
  style={{ height: '480px' }}
  >
  <MapPin size={32} className="text-muted" />
  <p className="text-sm text-muted">{t('bPg.noLocationDataAvailable', 'No location data available.')}</p>
  <p className="text-xs text-muted text-center max-w-xs">
  {t('bPg.askYourPharmacyOwnerTo', 'Ask your Pharmacy Owner to add coordinates to this branch.')}
  </p>
  </div>
  ) : (
  <BaseMap
  markers={markers}
  triangulate={doTriangulate}
  height="480px"
  onMarkerClick={m => {
  setSelectedMarker(m);
  setActiveCard(m.id);
  }}
  className="shadow-sm"
  />
  )}
  </div>

  {/* Sidebar */}
  <div className="space-y-4">

  {/* My branch info */}
  {managerBranch && (
  <div
  className="rounded-tile border p-4 space-y-3"
  style={{ borderColor: TEAL, backgroundColor: 'var(--color-wash)' }}
  >
  <div className="flex items-center gap-2">
  <div
  className="w-8 h-8 rounded-control flex items-center justify-center"
  style={{ backgroundColor: TEAL }}
  >
  <Navigation size={14} className="text-white" />
  </div>
  <div>
  <p className="font-bold text-ink text-sm">{managerBranch.displayName ?? managerBranch.name}</p>
  <p className="text-xs text-muted">{t('bPg.myBranch', 'My Branch')}</p>
  </div>
  </div>
  <div className="space-y-1.5 text-xs">
  <div className="flex gap-2">
  <span className="text-muted w-14 shrink-0">{t('bPg.address', 'Address')}</span>
  <span className="text-ink font-medium">{managerBranch.address || '—'}</span>
  </div>
  <div className="flex gap-2">
  <span className="text-muted w-14 shrink-0">{t('bPg.coords', 'Coords')}</span>
  <span className="font-mono text-[12px] text-muted">
  {managerBranch.latitude != null
  ? `${managerBranch.latitude.toFixed(4)}, ${managerBranch.longitude.toFixed(4)}`
  : <span className="text-alert">{t('bPg.notSet', 'Not set')}</span>
  }
  </span>
  </div>
  </div>
  </div>
  )}

  {/* Sister branches list */}
  <div>
  <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">
  {t('bPg.sisterBranchesLength', { defaultValue: 'Sister Branches ({{length}})', length: sisterBranches.length })}
  </p>
  <div className="space-y-2 overflow-y-auto pr-1" style={{ maxHeight: '240px' }}>
  {loading ? (
  [...Array(3)].map((_, i) => (
  <div key={i} className="h-16 rounded-control bg-canvas animate-pulse" />
  ))
  ) : sisterBranches.length === 0 ? (
  <p className="text-xs text-muted text-center py-6">{t('bPg.noSisterBranchesFound', 'No sister branches found.')}</p>
  ) : (
  sisterBranches.map(b => (
  <SisterCard
  key={b.id}
  branch={b}
  active={activeCard === b.id}
  onClick={() => setActiveCard(prev => prev === b.id ? null : b.id)}
  />
  ))
  )}
  </div>
  </div>

  {/* Competitors list (only shown when layer is on) */}
  {showCompetitors && (
  <div>
  <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">
  {t('bPg.nearbyCompetitorsLength', { defaultValue: 'Nearby Competitors ({{length}})', length: competitors.length })}
  </p>
  <div className="space-y-2 overflow-y-auto pr-1" style={{ maxHeight: '200px' }}>
  {competitors.length === 0 ? (
  <p className="text-xs text-muted text-center py-4">
  {t('bPg.noCompetitorBranchesWithin3', 'No competitor branches within 3 km.')}
  </p>
  ) : (
  competitors.map(c => (
  <CompetitorCard
  key={c.id}
  branch={c}
  active={activeCard === c.id}
  onClick={() => setActiveCard(prev => prev === c.id ? null : c.id)}
  />
  ))
  )}
  </div>
  </div>
  )}

  {/* Missing coords warning */}
  {sistersNoCoords.length > 0 && (
  <div className="rounded-control border border-accent/30 bg-accent-wash p-3">
  <div className="flex items-start gap-2">
  <AlertCircle size={14} className="text-alert mt-0.5 shrink-0" />
  <div>
  <p className="text-xs font-semibold text-alert">
  {t('bPg.lengthBranchVMissingCoordinates', { defaultValue: '{{length}} branch{{v}} missing coordinates', length: sistersNoCoords.length, v: sistersNoCoords.length > 1 ? 'es' : '' })}
  </p>
  <p className="text-xs text-alert mt-0.5">
  {t('bPg.vAskThePharmacyOwner', { defaultValue: '{{v}} - ask the pharmacy owner to update them.', v: sistersNoCoords.map(b => b.displayName ?? b.name).join(', ') })}
  </p>
  </div>
  </div>
  </div>
  )}

  {/* Selected marker detail */}
  {selectedMarker && (
  <div className="rounded-tile bg-tile border border-rule p-4 shadow-sm space-y-2">
  <div className="flex items-center gap-2">
  <Building2
  size={14}
  style={{
  color: selectedMarker.type === 'competitor' ? RED
  : selectedMarker.type === 'sibling'  ? AMBER
  : TEAL,
  }}
  />
  <p className="font-bold text-ink text-sm">{selectedMarker.label}</p>
  </div>
  {selectedMarker.sublabel && (
  <p className="text-xs text-muted">{selectedMarker.sublabel}</p>
  )}
  <div className="flex flex-wrap gap-2">
  <span
  className="inline-block text-[12px] font-semibold px-2 py-0.5 rounded-full"
  style={
  selectedMarker.type === 'competitor'
  ? { backgroundColor: 'var(--color-accent-wash)', color: 'var(--color-ink)' }
  : selectedMarker.type === 'sibling'
  ? { backgroundColor: 'var(--color-amber-wash)', color: 'var(--color-amber)' }
  : { backgroundColor: `${TEAL}22`, color: TEAL }
  }
  >
  {selectedMarker.status}
  </span>
  </div>
  {selectedMarker.meta?.hours && (
  <p className="text-[12px] text-muted">{t('bPg.hoursHours', { defaultValue: 'Hours: {{hours}}', hours: selectedMarker.meta.hours })}</p>
  )}
  {selectedMarker.meta?.phone && (
  <p className="text-[12px] text-muted">{t('bPg.phonePhone', { defaultValue: 'Phone: {{phone}}', phone: selectedMarker.meta.phone })}</p>
  )}
  <p className="text-[12px] font-mono text-muted">
  {selectedMarker.lat.toFixed(5)}, {selectedMarker.lng.toFixed(5)}
  </p>
  </div>
  )}

  </div>
  </div>
  )}
  </div>
  );
}
