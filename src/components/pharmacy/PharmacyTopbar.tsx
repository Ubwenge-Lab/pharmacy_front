'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  Bars3Icon,
  BellIcon,
  ChatBubbleOvalLeftEllipsisIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import ThemeToggle from '@/components/shared/ThemeToggle';
import { cn } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';

interface PharmacyTopbarProps {
  onMenuClick?: () => void;
  onSupport?: () => void;
}

export default function PharmacyTopbar({ onMenuClick, onSupport }: PharmacyTopbarProps) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { unreadCount } = useUnreadNotifications('pharmacy');
  const [showProfile, setShowProfile] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  const firstName = user?.profile?.firstName ?? '';
  const lastName = user?.profile?.lastName ?? '';
  const fullName =
    [firstName, lastName].filter(Boolean).join(' ') ||
    (user as { pharmacyName?: string } | null)?.pharmacyName ||
    'Pharmacy';
  const initials = useMemo(() => {
    const fromName = [firstName[0], lastName[0]].filter(Boolean).join('');
    if (fromName) return fromName.toUpperCase();
    const local = (user?.email ?? '').split('@')[0] ?? '';
    return (local.slice(0, 2) || 'PH').toUpperCase();
  }, [firstName, lastName, user?.email]);

  // The sidebar carries the product name, so the bar names the section - otherwise
  // every screen is titled "E-Vuze Healthcare Platform" and location is lost.
  const sectionTitle = useMemo(() => {
    const section = pathname.split('/')[2] ?? '';
    const map: Record<string, string> = {
      dashboard: t('pharmacyOwner.dashboard', 'Dashboard'),
      orders: t('pharmacyOwner.orderOverview', 'Orders'),
      branches: t('pharmacyOwner.branchManagement', 'Branches'),
      inventory: t('pharmacyOwner.inventory', 'Inventory'),
      patients: t('pharmacyOwner.patients', 'Patients'),
      analytics: t('pharmacyOwner.analytics', 'Analytics'),
      leave: t('pharmacyOwner.leave', 'Leave'),
      notifications: t('pharmacyOwner.notifications', 'Notifications'),
      profile: t('pharmacyOwner.profile', 'Profile'),
      map: t('pharmacyOwner.branchMap', 'Branch map'),
    };
    return map[section] ?? t('pharmacyOwner.portal', 'Pharmacy portal');
  }, [pathname, t]);

  useEffect(() => {
    const onClickOutside = (event: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) setShowProfile(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center border-b border-rule bg-tile/95 px-4 backdrop-blur lg:px-6">
      <div className="flex w-full items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={onMenuClick}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink lg:hidden"
            aria-label="Open sidebar"
          >
            <Bars3Icon className="h-[18px] w-[18px]" aria-hidden />
          </button>
          <div className="min-w-0">
            <h1 className="font-display truncate text-[13px] leading-tight tracking-[-0.01em] text-ink">{fullName}</h1>
            <p className="hidden truncate text-[9px] font-semibold uppercase tracking-[0.14em] text-muted sm:block">
              {t('pharmacyOwner.portal', 'Pharmacy portal')}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="mr-1 hidden text-muted sm:block">
            <LanguageSwitcher />
          </div>

          <ThemeToggle />

          {onSupport && (
            <button
              onClick={onSupport}
              className="grid h-9 w-9 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
              aria-label={t('supportBot.contactSupport', 'Contact support')}
              title={t('supportBot.contactSupport', 'Contact support')}
            >
              <ChatBubbleOvalLeftEllipsisIcon className="h-[18px] w-[18px]" aria-hidden />
            </button>
          )}

          <Link
            href="/pharmacy/notifications"
            className="relative grid h-9 w-9 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
            aria-label={t('common.notifications', 'Notifications')}
          >
            <BellIcon className="h-[18px] w-[18px]" aria-hidden />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-alert px-1 text-[8.5px] font-bold leading-none text-white">
                {unreadCount}
              </span>
            )}
          </Link>

          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setShowProfile(!showProfile)}
              className="flex items-center gap-2 rounded-control p-1 pr-1.5 transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
              aria-expanded={showProfile}
              aria-haspopup="menu"
            >
              <span className="hidden text-right sm:block">
                <span className="block max-w-[150px] truncate text-[11.5px] font-semibold leading-tight text-ink">
                  {fullName}
                </span>
                <span className="block text-[9.5px] leading-tight text-muted">
                  {t('pharmacyOwner.role', 'Pharmacy owner')}
                </span>
              </span>
              <span className="font-display grid h-7 w-7 place-items-center rounded-full bg-action text-[10px] italic text-white">
                {initials}
              </span>
            </button>

            {showProfile && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-1.5 w-[248px] overflow-hidden rounded-tile border border-rule bg-tile py-1 shadow-[0_10px_30px_-14px_rgba(27,33,28,0.35)]"
              >
                <div className="border-b border-rule px-3 py-2.5">
                  <p className="truncate text-[12px] font-semibold text-ink">{fullName}</p>
                  <p className="truncate text-[10.5px] text-muted">{user?.email}</p>
                </div>

                {/* the bar has no room for the switcher on a phone */}
                <div className="flex items-center justify-between border-b border-rule px-3 py-1.5 sm:hidden">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Language</span>
                  <div className="text-ink">
                    <LanguageSwitcher />
                  </div>
                </div>

                <button
                  role="menuitem"
                  onClick={() => {
                    router.push('/pharmacy/profile');
                    setShowProfile(false);
                  }}
                  className="flex min-h-[36px] w-full items-center gap-2 px-3 text-left text-[12px] text-ink transition-colors hover:bg-canvas"
                >
                  <UserCircleIcon className="h-4 w-4 text-muted" aria-hidden />
                  <span>{t('common.profile', 'Profile')}</span>
                </button>

                <div className="mt-1 border-t border-rule pt-1">
                  <button
                    role="menuitem"
                    onClick={handleLogout}
                    className={cn(
                      'flex min-h-[36px] w-full items-center gap-2 px-3 text-left text-[12px] text-alert transition-colors hover:bg-canvas',
                    )}
                  >
                    <ArrowRightOnRectangleIcon className="h-4 w-4" aria-hidden />
                    <span>{t('common.logout', 'Log out')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
