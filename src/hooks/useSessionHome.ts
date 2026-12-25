'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { getUserFromToken } from '@/lib/auth';
import { roleHome, roleTrack, type HomeUser } from '@/lib/roleHome';
import type { TrackId } from '@/lib/tutorial/tracks';

const noop = () => () => {};
const server = () => '';
const client = () => {
  const u = getUserFromToken();
  if (!u?.role) return '';
  return JSON.stringify({ role: u.role, hospitalId: u.hospitalId ?? null, pharmacyStatus: u.pharmacyStatus ?? null, hospitalStatus: u.hospitalStatus ?? null });
};

/**
 * Who is signed in, for public pages that stay static. The server (and the prerendered HTML) always gets the
 * signed-out answer; the browser then reads the existing session cookies once. Nothing is fetched and nothing
 * sensitive is rendered: only the role's home path and guide track.
 */
export function useSessionHome(): { home: string; track: TrackId } | null {
  const raw = useSyncExternalStore(noop, client, server);
  return useMemo(() => {
    if (!raw) return null;
    const u = JSON.parse(raw) as HomeUser;
    const home = roleHome(u);
    return home ? { home, track: roleTrack(u) } : null;
  }, [raw]);
}
