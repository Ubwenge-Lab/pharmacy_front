'use client';
import { MenuButton } from '@/components/shell/AppSidebar';
import { useTranslation } from 'react-i18next';
import { BellIcon } from '@heroicons/react/24/outline';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAuth } from '@/context/AuthContext';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';
import WorkspaceSwitcher from '@/components/branch/WorkspaceSwitcher';
import { useStaffIdentity } from '@/hooks/useStaffIdentity';
import Link from 'next/link';
import HelpButton from '@/components/help/HelpButton';

interface Props {
  pharmacyName?: string;
  onMenuClick?: () => void;
}

export default function BranchTopbar({ pharmacyName = 'E-Vuze Pharmacy', onMenuClick }: Props) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { unreadCount } = useUnreadNotifications('branch');
  const identity = useStaffIdentity();

  const isStaff = user?.role === 'PHARMACIST' || user?.role === 'CASHIER' || user?.role === 'NURSE';

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-rule bg-canvas/90 px-4 backdrop-blur-sm lg:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <MenuButton onClick={onMenuClick} />
        <p className="truncate text-[12px] text-muted">
          <span className="hidden sm:inline">{pharmacyName}</span>
          <span className="mx-1.5 hidden text-rule sm:inline">/</span>
          <span className="text-ink">{isStaff ? t('branch.counter') : t('branch.portal')}</span>
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <WorkspaceSwitcher />
        <div className="hidden sm:block"><LanguageSwitcher /></div>

        <HelpButton role="branch" />
        <Link href="/branch/notifications">
          <button className="relative p-2 rounded-full hover:bg-canvas" aria-label={t('bPg.notifications', 'Notifications')}>
            <BellIcon className="w-[18px] h-[18px] text-muted" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-accent)' }} />
            )}
          </button>
        </Link>

        <div className="flex items-center gap-2 rounded-control border border-rule bg-tile px-1.5 py-1 sm:px-2">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-wash text-[12px] font-semibold text-action">{identity.initials}</span>
          <span className="hidden max-w-[160px] truncate text-[12px] font-semibold text-ink sm:block">{identity.name}</span>
        </div>
      </div>
    </header>
  );
}
