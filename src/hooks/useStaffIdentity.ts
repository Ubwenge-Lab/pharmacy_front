'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { fetchStaffProfile } from '@/services/staffProfile';

/**
 * The signed-in staff member's display identity.
 *
 * The login payload carries an email and a role, but no name — names live on the
 * staff profile. This resolves the name once per session and shares it between
 * the sidebar and the top bar, so neither has to fall back to showing an email
 * address as if it were a person.
 */

interface Identity {
  name: string;
  role: string;
  initials: string;
}

interface ProfileShape {
  firstName?: string;
  lastName?: string;
}

let cached: Identity | null = null;
let inflight: Promise<Identity | null> | null = null;

function load(): Promise<Identity | null> {
  if (cached) return Promise.resolve(cached);
  if (!inflight) {
    inflight = fetchStaffProfile<ProfileShape>()
      .then((profile) => {
        const name = `${profile?.firstName ?? ''} ${profile?.lastName ?? ''}`.trim();
        if (!name) return null;
        const initials =
          `${(profile.firstName ?? '').charAt(0)}${(profile.lastName ?? '').charAt(0)}`.toUpperCase() ||
          name.slice(0, 2).toUpperCase();
        cached = { name, role: '', initials };
        return cached;
      })
      .catch(() => null)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function useStaffIdentity(): Identity {
  const { user } = useAuth();
  const [identity, setIdentity] = useState<Identity | null>(cached);

  // Managers have no staff profile (the endpoint answers 403), so do not ask.
  const hasStaffProfile = user?.role !== 'BRANCH_MANAGER';

  useEffect(() => {
    if (!hasStaffProfile) return;
    if (cached) {
      setIdentity(cached);
      return;
    }
    let alive = true;
    load().then((found) => {
      if (alive && found) setIdentity(found);
    });
    return () => {
      alive = false;
    };
  }, [hasStaffProfile]);

  const role = user?.role ? user.role.charAt(0) + user.role.slice(1).toLowerCase() : '';

  if (hasStaffProfile && identity) return { ...identity, role };

  const fallbackName = user?.email?.split('@')[0] ?? 'Staff';
  return {
    name: fallbackName,
    role,
    initials: fallbackName.slice(0, 2).toUpperCase(),
  };
}
