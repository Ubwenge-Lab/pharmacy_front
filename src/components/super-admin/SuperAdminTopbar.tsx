'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import {
  BellIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import ThemeToggle from '@/components/shared/ThemeToggle';
import { cn } from '@/components/ui';

interface SuperAdminTopbarProps {
  onMenuClick?: () => void;
}

export default function SuperAdminTopbar({ onMenuClick }: SuperAdminTopbarProps) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const notifications = [
    { id: 1, type: 'pharmacy', message: t('superAdmin.topbar.newPharmacy'), time: '10 min ago' },
    { id: 2, type: 'system', message: t('superAdmin.topbar.systemAlert'), time: '1 hour ago' },
    { id: 3, type: 'report', message: t('superAdmin.topbar.weeklyReport'), time: '3 hours ago' },
  ];

  // The sidebar already carries the product name; the bar names the section.
  const sectionTitle = useMemo(() => {
    const section = pathname.split('/')[2] ?? '';
    const map: Record<string, string> = {
      dashboard: t('superAdmin.dashboard'),
      pharmacies: t('superAdmin.pharmacies'),
      patients: t('superAdmin.patients'),
      analytics: t('superAdmin.analytics'),
      map: t('superAdmin.pharmacyMap'),
      audit: t('superAdmin.audit.title'),
      notifications: t('common.notifications'),
      profile: t('common.profile'),
    };
    return map[section] ?? t('superAdmin.portal');
  }, [pathname, t]);

  const initials = useMemo(() => {
    const local = (user?.email ?? '').split('@')[0] ?? '';
    const parts = local.split(/[._-]+/).filter(Boolean);
    const raw = parts.length > 1 ? parts[0][0] + parts[1][0] : local.slice(0, 2);
    return (raw || 'SA').toUpperCase();
  }, [user?.email]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setShowProfile(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center border-b border-rule bg-tile/95 px-4 backdrop-blur lg:px-6">
      <div className="flex w-full items-center justify-between gap-3">
        {/* Left - section name */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            onClick={onMenuClick}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink lg:hidden"
            aria-label="Open sidebar"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="min-w-0">
            <h1 className="font-display truncate text-[15px] leading-tight tracking-[-0.01em] text-ink">
              {sectionTitle}
            </h1>
            <p className="hidden truncate text-[9px] font-semibold uppercase tracking-[0.14em] text-muted sm:block">
              {t('superAdmin.topbar.subtitle')}
            </p>
          </div>
        </div>

        {/* Right - actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="mr-1 hidden text-muted sm:block">
            <LanguageSwitcher />
          </div>

          <ThemeToggle />

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative grid h-8 w-8 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
              aria-label={t('common.notifications')}
              aria-expanded={showNotifications}
              aria-haspopup="menu"
            >
              <BellIcon className="h-[18px] w-[18px]" aria-hidden />
              {notifications.length > 0 && (
                <span className="absolute right-1 top-1 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-alert px-1 text-[8.5px] font-bold leading-none text-white">
                  {notifications.length}
                </span>
              )}
            </button>

            {showNotifications && (
              <div
                role="menu"
                className="absolute right-0 z-50 mt-1.5 w-[292px] overflow-hidden rounded-tile border border-rule bg-tile py-1 shadow-[0_10px_30px_-14px_rgba(27,33,28,0.35)]"
              >
                <div className="border-b border-rule px-3 py-2">
                  <h2 className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                    {t('common.notifications')}
                  </h2>
                </div>
                {notifications.length > 0 ? (
                  <div className="max-h-[320px] overflow-y-auto">
                    {notifications.map((notif) => (
                      <button
                        key={notif.id}
                        role="menuitem"
                        className="block w-full border-b border-rule px-3 py-2 text-left transition-colors last:border-0 hover:bg-canvas"
                      >
                        <p className="text-[12px] leading-snug text-ink">{notif.message}</p>
                        <p className="mt-0.5 text-[10px] text-muted">{notif.time}</p>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="px-3 py-6 text-center text-[12px] text-muted">
                    {t('common.noNotifications')}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Profile */}
          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setShowProfile(!showProfile)}
              className="flex items-center gap-2 rounded-control p-1 pr-1.5 transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
              aria-expanded={showProfile}
              aria-haspopup="menu"
            >
              <span className="hidden text-right sm:block">
                <span className="block text-[11.5px] font-semibold leading-tight text-ink">
                  Super Admin
                </span>
                <span className="block text-[9.5px] leading-tight text-muted">
                  {t('superAdmin.role')}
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
                  <p className="text-[12px] font-semibold text-ink">Super Admin</p>
                  <p className="truncate text-[10.5px] text-muted">{user?.email}</p>
                </div>

                {/* on phones the bar has no room for the switcher */}
                <div className="flex items-center justify-between border-b border-rule px-3 py-1.5 sm:hidden">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">
                    Language
                  </span>
                  <div className="text-ink">
                    <LanguageSwitcher />
                  </div>
                </div>

                <button
                  role="menuitem"
                  onClick={() => {
                    router.push('/super-admin/profile');
                    setShowProfile(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-ink transition-colors hover:bg-canvas"
                >
                  <UserCircleIcon className="h-4 w-4 text-muted" aria-hidden />
                  <span>{t('common.profile')}</span>
                </button>

                <div className="mt-1 border-t border-rule pt-1">
                  <button
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-alert transition-colors hover:bg-canvas"
                  >
                    <ArrowRightOnRectangleIcon className="h-4 w-4" aria-hidden />
                    <span>{t('common.logout')}</span>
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
