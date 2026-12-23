// Guest (signed-out) medicine search client.
//
// Uses its own axios instance: no auth header, no cookies, no refresh/redirect
// interceptors (the public routes never need a login and a stray 401 must not
// bounce a guest to /login). The browser calls the API directly so the API sees
// the visitor's real IP for its per-IP throttle.
//
// Privacy: location is only ever a `lat`/`lng` pair on the GET /availability/public
// request, rounded to 3 decimals (~100 m). Nothing here reads or writes any
// storage, and nothing here logs queries.

import axios, { type AxiosInstance } from 'axios';
import { attachColdStart } from '@/lib/coldStart';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export const publicHttp: AxiosInstance = axios.create({
  baseURL: API_URL,
  withCredentials: false,
  timeout: 12000,
});
// Same cold-start tolerance as the app client (GETs wait up to 70 s, retried with backoff).
attachColdStart(publicHttp);

/** Central Kigali. Used only as the search origin when the visitor has not shared a location. */
export const KIGALI_CENTRE = { lat: -1.9441, lng: 30.0619 } as const;

export const SEARCH_RADIUS_KM = 15;
export const SEARCH_LIMIT = 20;

export interface PublicAvailabilityRow {
  medicationId: string;
  name: string;
  chemicalName?: string | null;
  price: number;
  requiresPrescription: boolean;
  pharmacyId: string | null;
  pharmacyName: string;
  branchId: string;
  branchName: string;
  address: string;
  phone?: string | null;
  distanceKm: number;
  inStock: boolean;
}

export interface PublicAvailabilityResult {
  results: PublicAvailabilityRow[];
  nearestOutsideRadius: PublicAvailabilityRow[];
}

export interface PublicBranch {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  latitude: number;
  longitude: number;
  status: 'OPEN' | 'CLOSED';
  hours: string | null;
}

export type FindErrorKind = 'rate-limited' | 'offline' | 'failed';
export class FindError extends Error {
  constructor(
    public kind: FindErrorKind,
    public retryAfterSec?: number,
  ) {
    super(kind);
  }
}

export function toFindError(err: unknown): FindError {
  const e = err as { response?: { status?: number; headers?: Record<string, string> }; code?: string };
  if (e?.response?.status === 429) {
    const ra = Number(e.response.headers?.['retry-after']);
    return new FindError('rate-limited', Number.isFinite(ra) && ra > 0 ? Math.min(ra, 300) : undefined);
  }
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (offline || (!e?.response && e?.code !== 'ECONNABORTED')) return new FindError('offline');
  return new FindError('failed');
}

export const isAbort = (err: unknown) =>
  axios.isCancel(err) || (err as { code?: string })?.code === 'ERR_CANCELED';

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** GET /availability/public. `where` is the only place coordinates are put on the wire. */
export async function searchPublicAvailability(
  q: string,
  where: { lat: number; lng: number },
  signal?: AbortSignal,
): Promise<PublicAvailabilityResult> {
  try {
    const res = await publicHttp.get('/availability/public', {
      params: {
        q: q.trim().slice(0, 60),
        lat: round3(where.lat),
        lng: round3(where.lng),
        radius: SEARCH_RADIUS_KM,
        limit: SEARCH_LIMIT,
      },
      signal,
    });
    const body = res.data?.data ?? res.data;
    return {
      results: Array.isArray(body?.results) ? body.results : [],
      nearestOutsideRadius: Array.isArray(body?.nearestOutsideRadius) ? body.nearestOutsideRadius : [],
    };
  } catch (err) {
    if (isAbort(err)) throw err;
    throw toFindError(err);
  }
}

/** GET /pharmacies/locations/public — every approved active branch (no per-branch route exists). */
export async function fetchPublicBranches(signal?: AbortSignal): Promise<PublicBranch[]> {
  try {
    const res = await publicHttp.get('/pharmacies/locations/public', { signal });
    const body = res.data?.data ?? res.data;
    return Array.isArray(body) ? body : [];
  } catch (err) {
    if (isAbort(err)) throw err;
    throw toFindError(err);
  }
}

/** Opens in the visitor's maps app / Google Maps in a new tab. No JS API, no key. */
export function mapsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

export function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
}
