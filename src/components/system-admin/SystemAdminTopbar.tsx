'use client';

import { MenuButton } from '@/components/shell/AppSidebar';
import { countLabel } from '@/lib/paging';
import { useState, useRef, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTranslation } from 'react-i18next';
import {
  BellIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';
import HelpButton from '@/components/help/HelpButton';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';

interface SystemAdminTopbarProps {
  onMenuClick?: () => void;
}

export default function SystemAdminTopbar({ onMenuClick }: SystemAdminTopbarProps) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const { notifications, unreadCount, unreadCapped, hasMore, loadingMore, loadMore } = useUnreadNotifications('admin'); // Reusing admin notifs for now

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

  // The sidebar carries the product name; the bar names the section.
  const section = pathname.split('/')[2] ?? '';
  const sectionTitle =
    {
      dashboard: t('sysAdmin.nav.dashboard', 'Dashboard'),
      health: t('sysAdmin.nav.health', 'System health'),
      'setup-check': t('sysAdmin.nav.setup', 'Setup check'),
      usage: t('sysAdmin.nav.usage', 'Usage'),
      errors: t('sysAdmin.nav.errors', 'Error lookup'),
      'audit-logs': t('sysAdmin.nav.audit', 'Audit logs'),
      users: t('sysAdmin.nav.users', 'User management'),
      settings: t('sysAdmin.nav.settings', 'Settings'),
    }[section] ?? t('sysAdmin.nav.portal', 'Engineer portal');

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <div className="sticky top-0 z-40 border-b border-rule bg-tile/95 px-4 py-2 backdrop-blur lg:px-6">
    <div className="flex min-h-10 items-center justify-between">
      {/* Left: section name */}
        <div className="flex min-w-0 items-center gap-3">
        <MenuButton onClick={onMenuClick} />
        <div className="min-w-0">
          <h2 className="font-display truncate text-[15px] leading-tight tracking-[-0.01em] text-ink">
            {sectionTitle}
          </h2>
          <p className="hidden truncate text-[12px] font-semibold uppercase tracking-[0.14em] text-muted sm:block">
            {t('sysAdmin.nav.portal', 'Engineer portal')}
          </p>
        </div>
      </div>

      {/* Right: Actions */}
        <div className="flex items-center gap-4">
        {/* Language Switcher */}
          <div className="hidden sm:block"><LanguageSwitcher /></div>
          <HelpButton role="admin" />

        {/* Notifications */}
          <div className="relative" ref={notifRef}>
          <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="relative grid h-11 w-11 place-items-center text-muted hover:bg-canvas rounded-control transition-all"
              aria-label="Notifications"
            >
            <BellIcon className="w-6 h-6" />
            {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-[12px] font-bold bg-alert text-white rounded-full">
                  {countLabel(unreadCount, unreadCapped)}
                </span>
            )}
            </button>

          {/* Notifications Dropdown */}
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 bg-tile rounded-control shadow-sm border border-rule py-2 z-50">
              <div className="px-4 py-3 border-b border-rule">
                <h3 className="font-bold text-ink">
                  {t('common.notifications')}
                </h3>
              </div>
              <div className="max-h-96 overflow-y-auto">
                {notifications.length > 0 ? (
                    notifications.map((notif: any) => (
                      <div
                        key={notif.id}
                        className={`px-4 py-3 hover:bg-canvas cursor-pointer transition-colors border-b border-rule last:border-0 ${notif.isRead ? 'opacity-60' : ''}`}
                      >
                      <p className="text-sm text-ink font-medium">
                        {notif.title || notif.message}
                      </p>
                      <p className="text-xs text-muted mt-1">
                        {notif.message && notif.title ? notif.message : (notif.time || new Date(notif.createdAt).toLocaleDateString())}
                      </p>
                    </div>
                  ))
                  ) : (
                    <div className="px-4 py-8 text-center">
                    <p className="text-muted">
                      {t('common.noNotifications')}
                    </p>
                  </div>
                )}
                {hasMore && (
                  <button
                    type="button"
                    onClick={loadMore}
                    disabled={loadingMore}
                    className="w-full px-4 py-2.5 text-xs font-semibold text-action hover:bg-canvas disabled:opacity-60"
                  >
                    {loadingMore ? t('common.loading', 'Loading…') : t('common.loadMore', 'Load more')}
                  </button>
                )}
              </div>
            </div>
          )}
          </div>

        {/* Profile */}
          <div className="relative" ref={profileRef}>
          <button
              onClick={() => setShowProfile(!showProfile)}
              className="flex items-center gap-3 p-2 hover:bg-canvas rounded-control transition-all"
            >
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-ink">
                System Admin
              </p>
              <p className="text-xs text-muted">
                Engineer
              </p>
            </div>
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: 'var(--color-action)' }}>
              SA
            </div>
          </button>

          {/* Profile Dropdown */}
            {showProfile && (
              <div className="absolute right-0 mt-2 w-64 bg-tile rounded-control shadow-sm border border-rule py-2 z-50">
              <div className="px-4 py-3 border-b border-rule">
                <p className="font-bold text-ink">System Admin</p>
                <p className="text-sm text-muted">{user?.email}</p>
              </div>

              <div className="border-t border-rule mt-2 pt-2">
                <button
                    onClick={handleLogout}
                    className="w-full px-4 py-3 text-left hover:bg-accent-wash transition-colors flex items-center gap-3 text-alert"
                  >
                  <ArrowRightOnRectangleIcon className="w-5 h-5" />
                  <span>{t('common.logout')}</span>
                </button>
              </div>
            </div>
          )}
          </div>
      </div>
    </div>
  </div>
);
}
