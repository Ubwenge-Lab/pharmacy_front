// src/components/patient/PatientTopbar.tsx
'use client';

import { Bars3Icon } from '@heroicons/react/24/outline';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAuth } from '@/context/AuthContext';

/**
 * Patient top bar — name and role, never the email.
 * Sign-out lives in the sidebar footer, as on the other portals.
 */
export default function PatientTopbar({ onMenuClick }: { onMenuClick?: () => void }) {
  const { user } = useAuth();
  const name = [user?.profile?.firstName, user?.profile?.lastName].filter(Boolean).join(' ') || 'Patient';
  const initials = `${user?.profile?.firstName?.charAt(0) ?? ''}${user?.profile?.lastName?.charAt(0) ?? ''}` || 'U';

  return (
    <div className="sticky top-0 z-30 flex h-14 items-center border-b border-rule bg-canvas/90 px-4 backdrop-blur-sm lg:px-6">
      <div className="flex w-full items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={onMenuClick}
            className="rounded-control p-1.5 text-muted transition-colors hover:bg-tile lg:hidden"
            aria-label="Open menu"
          >
            <Bars3Icon className="h-5 w-5" />
          </button>
          <p className="truncate text-[11px] text-muted">
            E-Vuze healthcare<span className="mx-1.5 text-rule">/</span>
            <span className="text-ink">Patient portal</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <div className="flex items-center gap-2 rounded-control border border-rule bg-tile px-2 py-1">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-wash text-[9px] font-semibold uppercase text-action">
              {initials}
            </span>
            <span className="hidden min-w-0 sm:block">
              <span className="block max-w-[150px] truncate text-[10.5px] font-semibold leading-tight text-ink">{name}</span>
              <span className="block text-[8.5px] uppercase tracking-[0.1em] text-muted">Patient</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
