'use client';
import { useTranslation } from 'react-i18next';
import { BellIcon, Bars3Icon } from '@heroicons/react/24/outline';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useAuth } from '@/context/AuthContext';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';
import WorkspaceSwitcher from '@/components/branch/WorkspaceSwitcher';
import UserAccountBlock from '@/components/shared/UserAccountBlock';
import Link from 'next/link';

interface Props {
  pharmacyName?: string;
  onMenuClick?: () => void;
}

export default function BranchTopbar({ pharmacyName = 'E-Vuze Pharmacy', onMenuClick }: Props) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { unreadCount } = useUnreadNotifications('branch');

  const isStaff = user?.role === 'PHARMACIST' || user?.role === 'CASHIER' || user?.role === 'NURSE';

  return (
    <header className="sticky top-0 z-30 h-16 bg-tile border-b border-rule flex items-center justify-between px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-control hover:bg-canvas transition-colors"
          aria-label="Open sidebar"
        >
          <Bars3Icon className="w-[18px] h-[18px] text-muted" />
        </button>
        <div>
          <p className="text-base font-semibold text-action">{pharmacyName}</p>
          <p className="text-xs text-muted hidden sm:block">{isStaff ? t('branch.counter') : t('branch.portal')}</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <WorkspaceSwitcher />
        <LanguageSwitcher />

        <Link href="/branch/notifications">
          <button className="relative p-2 rounded-full hover:bg-canvas" aria-label="Notifications">
            <BellIcon className="w-[18px] h-[18px] text-muted" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--color-accent)' }} />
            )}
          </button>
        </Link>

        <UserAccountBlock />
      </div>
    </header>
  );
}
