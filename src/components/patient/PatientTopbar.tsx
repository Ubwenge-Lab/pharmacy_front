// src/components/patient/PatientTopbar.tsx
'use client';

import { useTranslation } from 'react-i18next';
import { MenuButton } from '@/components/shell/AppSidebar';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAuth } from '@/context/AuthContext';
import HelpButton from '@/components/help/HelpButton';
import NotificationBell from '@/components/patient/NotificationBell';

/**
 * Patient top bar — name and role, never the email.
 * Sign-out lives in the sidebar footer, as on the other portals.
 */
export default function PatientTopbar({ onMenuClick }: { onMenuClick?: () => void }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const name = [user?.profile?.firstName, user?.profile?.lastName].filter(Boolean).join(' ') || t('ptPatientTopbar.patient', 'Patient');
  const initials = `${user?.profile?.firstName?.charAt(0) ?? ''}${user?.profile?.lastName?.charAt(0) ?? ''}` || 'U';

  return (
    <div className="sticky top-0 z-30 flex h-14 items-center border-b border-rule bg-canvas/90 px-4 backdrop-blur-sm lg:px-6">
      <div className="flex w-full items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <MenuButton onClick={onMenuClick} />
          <p className="truncate text-[12px] text-muted">
            <span className="hidden sm:inline">{t('ptPatientTopbar.eVuzeHealthcare', 'E-Vuze healthcare')}</span>
            <span className="mx-1.5 hidden text-rule sm:inline">/</span>
            <span className="text-ink">{t('ptPatientTopbar.patientPortal', 'Patient portal')}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden sm:block"><LanguageSwitcher /></div>
          <HelpButton role="patient" />
          <NotificationBell />
          <div className="flex items-center gap-2 rounded-control border border-rule bg-tile px-2 py-1">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-wash text-[12px] font-semibold uppercase text-action">
              {initials}
            </span>
            <span className="hidden min-w-0 sm:block">
              <span className="block max-w-[150px] truncate text-[12px] font-semibold leading-tight text-ink">{name}</span>
              <span className="block text-[12px] uppercase tracking-[0.1em] text-muted">{t('ptPatientTopbar.patient', 'Patient')}</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
