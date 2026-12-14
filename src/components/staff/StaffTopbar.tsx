'use client';

import { useTranslation } from 'react-i18next';
import { Bars3Icon } from '@heroicons/react/24/outline';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useStaffIdentity } from '@/hooks/useStaffIdentity';

/**
 * Staff top bar.
 *
 * The account block used to print the signed-in email as the user's identity.
 * An email is a credential, not a name — the bar now shows the person and their
 * role, and sign-out lives in the sidebar footer where it belongs.
 */

interface StaffTopbarProps {
  onMenuClick?: () => void;
}

export default function StaffTopbar({ onMenuClick }: StaffTopbarProps) {
  const { t } = useTranslation();
  const { name: displayName, initials, role: roleLabel } = useStaffIdentity();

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
            {t('topbar.eVuzeHealthcare', 'E-Vuze healthcare')}
            <span className="mx-1.5 text-rule">/</span>
            <span className="text-ink">{t('topbar.staffPortal', 'Staff portal')}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <LanguageSwitcher />
          <div className="flex items-center gap-2 rounded-control border border-rule bg-tile px-2 py-1">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-wash text-[9px] font-semibold text-action">
              {initials}
            </span>
            <span className="hidden min-w-0 sm:block">
              <span className="block max-w-[160px] truncate text-[11px] font-semibold leading-tight text-ink">{displayName}</span>
              <span className="block text-[9px] leading-tight text-muted">{roleLabel}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
