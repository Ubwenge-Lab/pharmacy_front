'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { MapPinIcon } from '@heroicons/react/24/outline';
import MedicineSearchBox from '@/components/patient/MedicineSearchBox';
import GuestShell from '@/components/find/GuestShell';
import { PopularSearches, ResultsSkeleton } from '@/components/find/FindBits';
import { Button, EmptyState, Panel, Tag } from '@/components/ui';
import { formatCurrency } from '@/lib/currency';
import { withNext } from '@/lib/safeNext';
import { CENTRAL_KIGALI, DEFAULT_AREA_ID, KIGALI_AREA_GROUPS, areaById, loadAreaId, saveAreaId } from '@/lib/kigaliAreas';
import {
  FindError,
  SEARCH_RADIUS_KM,
  formatDistance,
  isAbort,
  searchPublicAvailability,
  type PublicAvailabilityResult,
  type PublicAvailabilityRow,
} from '@/lib/publicFind';

type Where = { lat: number; lng: number; kind: 'kigali' | 'area' | 'you'; areaName?: string };
const DEFAULT_COOLDOWN_SEC = 30;

/**
 * Guest medicine search. No account; the only storage is the chosen area id in sessionStorage (never coordinates):
 * - the visitor's location lives only in this component's state and goes out
 *   only as lat/lng on the search request (never to storage or anywhere else);
 * - one in-flight request at a time (older ones are aborted), no polling;
 * - the page URL never carries the query or coordinates.
 */
export default function FindClient() {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [where, setWhere] = useState<Where>({ lat: CENTRAL_KIGALI.lat, lng: CENTRAL_KIGALI.lng, kind: 'kigali' });
  const [areaId, setAreaId] = useState<string>(DEFAULT_AREA_ID);
  const [data, setData] = useState<PublicAvailabilityResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<FindError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [coolingDown, setCoolingDown] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  const lastTerm = useRef('');
  const resultsRef = useRef<HTMLHeadingElement | null>(null);
  const cooldownTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore only the remembered area NAME/id for this browser session (never coordinates).
  useEffect(() => {
    const saved = loadAreaId();
    const a = saved ? areaById(saved) : undefined;
    if (a && a.id !== DEFAULT_AREA_ID) {
      setAreaId(a.id);
      setWhere({ lat: a.lat, lng: a.lng, kind: 'area', areaName: a.name });
    }
  }, []);

  useEffect(
    () => () => {
      ctrl.current?.abort();
      if (cooldownTimer.current) clearTimeout(cooldownTimer.current);
    },
    [],
  );

  const run = useCallback(
    async (term: string, at: Where) => {
      const q = term.trim();
      if (q.length < 2) {
        setNotice(t('find.typeMore'));
        return;
      }
      lastTerm.current = q;
      ctrl.current?.abort(); // stale request: drop it
      const c = new AbortController();
      ctrl.current = c;
      setLoading(true);
      setError(null);
      setNotice(null);
      try {
        const res = await searchPublicAvailability(q, at, c.signal);
        if (ctrl.current !== c) return;
        setData(res);
        // Move focus to the results so keyboard and screen-reader users land on them.
        requestAnimationFrame(() => resultsRef.current?.focus({ preventScroll: false }));
      } catch (err) {
        if (isAbort(err) || ctrl.current !== c) return;
        setData(null);
        const fe = err instanceof FindError ? err : new FindError('failed');
        setError(fe);
        if (fe.kind === 'rate-limited') {
          setCoolingDown(true);
          cooldownTimer.current = setTimeout(() => setCoolingDown(false), (fe.retryAfterSec ?? DEFAULT_COOLDOWN_SEC) * 1000);
        }
      } finally {
        if (ctrl.current === c) setLoading(false);
      }
    },
    [t],
  );

  const chooseArea = (id: string) => {
    const a = areaById(id);
    if (!a) return;
    setAreaId(id);
    saveAreaId(id);
    const next: Where =
      id === DEFAULT_AREA_ID
        ? { lat: a.lat, lng: a.lng, kind: 'kigali' }
        : { lat: a.lat, lng: a.lng, kind: 'area', areaName: a.name };
    setWhere(next);
    setNotice(null);
    const term = lastTerm.current || query;
    if (term.trim().length >= 2 && !coolingDown) void run(term, next);
  };

  const useMyLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNotice(t('find.geoUnsupported'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const next: Where = { lat: pos.coords.latitude, lng: pos.coords.longitude, kind: 'you' };
        setWhere(next);
        setAreaId(DEFAULT_AREA_ID);
        setNotice(null);
        if (lastTerm.current || query.trim().length >= 2) void run(lastTerm.current || query, next);
      },
      () => {
        setLocating(false);
        setNotice(t('find.geoDenied'));
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 0 },
    );
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coolingDown) void run(query, where);
  };

  const errorText =
    error?.kind === 'rate-limited'
      ? error.retryAfterSec
        ? t('find.errRateWait', { sec: error.retryAfterSec })
        : t('find.errRate')
      : error?.kind === 'offline'
        ? t('find.errOffline')
        : error
          ? t('find.errFailed')
          : null;

  const rows = data?.results ?? [];
  const nearest = data && rows.length === 0 ? data.nearestOutsideRadius : [];

  return (
    <GuestShell next="/find">
      <h1 className="font-display text-3xl leading-tight tracking-tight text-ink">{t('find.title')}</h1>
      <p className="mt-2 text-base text-muted">{t('find.lede')}</p>

      <Panel className="mt-5 p-3">
        <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
          <MedicineSearchBox
            className="min-w-[160px] flex-1"
            value={query}
            onChange={setQuery}
            onSelect={(text) => {
              if (!coolingDown) void run(text, where);
            }}
            placeholder={t('find.placeholder')}
            ariaLabel={t('find.searchLabel')}
          />
          <Button type="submit" className="min-h-11 min-w-[7.5rem] shrink-0" disabled={loading || coolingDown}>
            {loading ? t('find.searching') : t('find.search')}
          </Button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-rule pt-3">
          <label htmlFor="find-area" className="text-sm font-semibold text-ink">
            {t('find.chooseArea')}
          </label>
          <select
            id="find-area"
            value={where.kind === 'you' ? '' : areaId}
            onChange={(e) => chooseArea(e.target.value)}
            className="min-h-11 min-w-[200px] rounded-control border border-rule-strong bg-tile px-3 text-sm text-ink"
          >
            {where.kind === 'you' && <option value="">{t('find.areaYourLocation')}</option>}
            <option value={CENTRAL_KIGALI.id}>{t('find.areaCentral')}</option>
            {KIGALI_AREA_GROUPS.map((g) => (
              <optgroup key={g.district} label={g.district}>
                {g.areas.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule pt-3 text-xs text-muted">
          <MapPinIcon className="h-4 w-4 shrink-0 text-action" aria-hidden />
          <span className="min-w-0 flex-1">
            {where.kind === 'you'
              ? t('find.aroundYou')
              : where.kind === 'area'
                ? t('find.aroundArea', { area: where.areaName })
                : t('find.aroundKigali')}{' '}
            {t('find.locationNote')}
          </span>
          <button
            type="button"
            onClick={useMyLocation}
            disabled={locating}
            className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-action underline-offset-2 hover:underline disabled:opacity-60"
          >
            {locating ? t('find.locating') : t('find.useLocation')}
          </button>
        </div>
      </Panel>

      {notice && (
        <p role="status" className="mt-3 text-sm text-muted">
          {notice}
        </p>
      )}

      {errorText && (
        <div role="alert" className="mt-4 rounded-tile border border-rule bg-accent-wash p-3 text-sm text-ink">
          <p>{errorText}</p>
          {error?.kind !== 'rate-limited' && (
            <Button variant="secondary" className="mt-2 min-h-11" onClick={() => void run(lastTerm.current || query, where)}>
              {t('find.retry')}
            </Button>
          )}
        </div>
      )}

      {loading && <ResultsSkeleton />}

      {!loading && !data && !error && (
        <PopularSearches
          disabled={coolingDown}
          onPick={(term) => {
            setQuery(term);
            if (!coolingDown) void run(term, where);
          }}
        />
      )}

      {!loading && data && !error && (
        <section className="mt-5" aria-live="polite">
          {rows.length > 0 ? (
            <>
              <h2 ref={resultsRef} tabIndex={-1} className="font-display text-xl text-ink outline-none">
                {t('find.resultsCount', { count: rows.length })}
              </h2>
              <ul className="ev-stagger mt-3 space-y-3">
                {rows.map((r) => (
                  <ResultRow key={`${r.branchId}-${r.medicationId}`} row={r} showDistance={where.kind === 'you'} />
                ))}
              </ul>
            </>
          ) : (
            <>
              <h2 ref={resultsRef} tabIndex={-1} className="sr-only">
                {t('find.noResults')}
              </h2>
              <EmptyState title={t('find.noResults')} description={t('find.noResultsHint')} className="rounded-tile border border-rule bg-tile py-8" />
              {nearest.length > 0 && (
                <>
                  <p className="mt-4 text-sm text-muted">{t('find.nearestOutside', { km: SEARCH_RADIUS_KM })}</p>
                  <ul className="ev-stagger mt-3 space-y-3">
                    {nearest.map((r) => (
                      <ResultRow key={`${r.branchId}-${r.medicationId}`} row={r} showDistance={where.kind === 'you'} />
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </section>
      )}

      <Panel className="mt-8 bg-wash p-4">
        <p className="text-sm text-ink">{t('find.needAccount')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href={withNext('/login', '/find')}
            className="inline-flex min-h-11 items-center rounded-control bg-action px-4 text-sm font-semibold text-white hover:bg-action-press"
          >
            {t('find.signInToOrder')}
          </Link>
          <Link
            href={withNext('/signup', '/find')}
            className="inline-flex min-h-11 items-center rounded-control border border-rule-strong bg-tile px-4 text-sm font-semibold text-action hover:bg-canvas"
          >
            {t('find.createAccount')}
          </Link>
        </div>
      </Panel>
    </GuestShell>
  );
}

function ResultRow({ row, showDistance }: { row: PublicAvailabilityRow; showDistance: boolean }) {
  const { t } = useTranslation();
  return (
    <li className="ev-card rounded-tile border border-rule bg-tile p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-base font-semibold text-ink">{row.name}</p>
          <p className="text-sm text-ink">
            {row.pharmacyName}
            {row.branchName && row.branchName !== row.pharmacyName ? ` · ${row.branchName}` : ''}
          </p>
          <p className="text-sm text-muted">{row.address}</p>
        </div>
        <div className="text-right">
          <p className="text-base font-semibold text-ink">{formatCurrency(row.price)}</p>
          {showDistance && Number.isFinite(row.distanceKm) && (
            <p className="text-sm text-muted">{t('find.away', { distance: formatDistance(row.distanceKm) })}</p>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Tag className="text-xs" tone={row.inStock ? 'positive' : 'neutral'}>{row.inStock ? t('find.inStock') : t('find.notInStock')}</Tag>
        {row.requiresPrescription && <Tag className="text-xs" tone="alert">{t('find.rxNeeded')}</Tag>}
        <Link
          href={`/find/branch/${encodeURIComponent(row.branchId)}`}
          className="ml-auto inline-flex min-h-11 items-center px-2 text-sm font-semibold text-action underline-offset-2 hover:underline"
        >
          {t('find.branchDetails')}
        </Link>
      </div>
    </li>
  );
}
