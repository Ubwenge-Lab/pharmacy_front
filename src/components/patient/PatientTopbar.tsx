'use client';

import { useTranslation } from 'react-i18next';
import { BellIcon, ShoppingCartIcon, Bars3Icon } from '@heroicons/react/24/outline';
import Link from 'next/link';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import UserAccountBlock from '@/components/shared/UserAccountBlock';
import { useCart } from '@/context/CartContext';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';
import SupportButton from '@/components/patient/SupportButton';

interface PatientTopbarProps {
  onMenuClick?: () => void;
}

export default function PatientTopbar({ onMenuClick }: PatientTopbarProps) {
  const { t } = useTranslation();
  const { getItemCount } = useCart();
  const { unreadCount } = useUnreadNotifications('patient');

  const cartCount = getItemCount();

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-rule bg-canvas flex items-center justify-between px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden rounded-control p-2 hover:bg-tile transition-colors"
          aria-label="Open sidebar"
        >
          <Bars3Icon className="h-[18px] w-[18px] text-muted" />
        </button>
        <p className="font-display text-[15px] tracking-[-0.01em] text-ink">
          {t('topbar.eVuzeHealthcare')}
        </p>
      </div>

      <div className="flex items-center gap-2 lg:gap-3">
        {/* Support lives here, not in a floating bubble: above a bottom dock there
            is no corner of a phone screen that stays clear of content. */}
        <SupportButton />

        <LanguageSwitcher />

        <Link href="/patient/cart">
          <button
            className="relative rounded-control p-2 hover:bg-tile transition-colors"
            aria-label="View shopping cart"
          >
            <ShoppingCartIcon className="h-[18px] w-[18px] text-muted" />
            {cartCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold tabular-nums text-white">
                {cartCount}
              </span>
            )}
          </button>
        </Link>

        <Link href="/patient/notifications">
          <button
            className="relative rounded-control p-2 hover:bg-tile transition-colors"
            aria-label="Notifications"
          >
            <BellIcon className="h-[18px] w-[18px] text-muted" />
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
