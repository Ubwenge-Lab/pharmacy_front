'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ArrowRightOnRectangleIcon, BellIcon, UserCircleIcon } from '@heroicons/react/24/outline';
import { MenuButton } from '@/components/shell/AppSidebar';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import HelpButton from '@/components/help/HelpButton';
import ThemeToggle from '@/components/shared/ThemeToggle';
import { useAuth } from '@/context/AuthContext';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';
import { countLabel } from '@/lib/paging';

export type AdminPortal = 'super' | 'system';

/** Path segment (second part of /<portal>/<section>) to the translation key and default for the bar title. */
export const ADMIN_SECTIONS: Record<AdminPortal, Record<string, [string, string]>> = {
  super: {
    dashboard: ['adminShell.dashboard', 'Dashboard'],
    pharmacies: ['superAdmin.pharmacies', 'Pharmacies'],
    hospitals: ['pendingApps.navHospitals', 'Hospitals'],
    branches: ['pendingApps.navBranches', 'Branches'],
    patients: ['superAdmin.patients', 'Patients'],
    analytics: ['superAdmin.analytics', 'Analytics'],
    map: ['superAdmin.pharmacyMap', 'Pharmacy map'],
    verification: ['verification.queueNav', 'Verification queue'],
    notifications: ['common.notifications', 'Notifications'],
    profile: ['common.profile', 'Profile'],
  },
  system: {
    dashboard: ['adminShell.dashboard', 'Dashboard'],
    health: ['sysAdmin.nav.health', 'System health'],
    'setup-check': ['sysAdmin.nav.setup', 'Setup check'],
    usage: ['sysAdmin.nav.usage', 'Usage'],
    errors: ['sysAdmin.nav.errors', 'Error lookup'],
    'audit-logs': ['sysAdmin.nav.audit', 'Audit logs'],
    users: ['sysAdmin.nav.users', 'User management'],
    settings: ['sysAdmin.nav.settings', 'Settings'],
  },
};

/** Two letters from the name, else from the e-mail's local part. */
export function adminInitials(firstName: string, lastName: string, email: string, fallback: string): string {
  const fromName = [firstName[0], lastName[0]].filter(Boolean).join('');
  if (fromName) return fromName.toUpperCase();
  const local = (email ?? '').split('@')[0] ?? '';
  return (local.slice(0, 2) || fallback).toUpperCase();
}

const ICON_BTN =
  'relative grid h-11 w-11 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action';

/**
 * One top bar for the super admin and system admin portals. Same construction as the pharmacy and hospital bars:
 * section name + portal label on the left; language, help, theme, notifications and the person menu on the right.
 * Notifications are real (GET /notifications), never placeholders.
 */
export default function AdminTopbar({ portal, onMenuClick }: { portal: AdminPortal; onMenuClick?: () => void }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname() ?? '';
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const { notifications, unreadCount, unreadCapped, hasMore, loadingMore, loadMore } = useUnreadNotifications('admin');

  const isSuper = portal === 'super';
  const section = pathname.split('/')[2] ?? '';
  const entry = ADMIN_SECTIONS[portal][section];
  const portalLabel = isSuper ? t('adminShell.superPortal', 'Super admin portal') : t('adminShell.systemPortal', 'System admin portal');
  const sectionTitle = entry ? t(entry[0], entry[1]) : portalLabel;
  const roleLabel = isSuper ? t('adminShell.roleSuper', 'Super admin') : t('adminShell.roleSystem', 'System admin');

  const firstName = user?.profile?.firstName ?? '';
  const lastName = user?.profile?.lastName ?? '';
  const fullName = [firstName, lastName].filter(Boolean).join(' ') || roleLabel;
  const initials = useMemo(() => adminInitials(firstName, lastName, user?.email ?? '', isSuper ? 'SA' : 'SY'), [firstName, lastName, user?.email, isSuper]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setShowNotifications(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setShowProfile(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
        setShowProfile(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const profileHref = isSuper ? '/super-admin/profile' : '/system-admin/settings';
  const notificationsHref = isSuper ? '/super-admin/notifications' : null;

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center border-b border-rule bg-tile/95 px-4 backdrop-blur lg:px-6">
      <div className="flex w-full items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <MenuButton onClick={onMenuClick} />
          <div className="min-w-0">
            <p className="font-display truncate text-[15px] leading-tight tracking-[-0.01em] text-ink">{sectionTitle}</p>
            <p className="hidden truncate text-[12px] font-semibold uppercase tracking-[0.14em] text-muted sm:block">{portalLabel}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <div className="mr-1 hidden text-muted sm:block">
            <LanguageSwitcher />
          </div>
          <HelpButton role={isSuper ? 'superAdmin' : 'systemAdmin'} />
          <ThemeToggle />

          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setShowNotifications((v) => !v)}
              className={ICON_BTN}
              aria-label={t('common.notifications', 'Notifications')}
              aria-expanded={showNotifications}
            >
              <BellIcon className="h-[18px] w-[18px]" aria-hidden />
              {unreadCount > 0 && (
                <span className="absolute right-1 top-1 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-alert px-1 text-[12px] font-bold leading-none text-white">
                  {countLabel(unreadCount, unreadCapped)}
                </span>
              )}
            </button>
            {showNotifications && (
              <div
                aria-label={t('common.notifications', 'Notifications')}
                className="absolute right-0 z-50 mt-1.5 w-[min(320px,calc(100vw-2rem))] overflow-hidden rounded-tile border border-rule bg-tile py-1 shadow-[0_10px_30px_-14px_rgba(27,33,28,0.35)]"
              >
                <div className="flex items-center justify-between gap-2 border-b border-rule px-3 py-2">
                  <h2 className="text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">{t('common.notifications', 'Notifications')}</h2>
                  {notificationsHref && (
                    <Link
                      href={notificationsHref}
                      onClick={() => setShowNotifications(false)}
                      className="inline-flex min-h-11 items-center text-[14px] font-semibold text-action hover:underline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
                    >
                      {t('adminShell.viewAll', 'View all')}
                    </Link>
                  )}
                </div>
                {notifications.length > 0 ? (
                  <ul className="max-h-[320px] overflow-y-auto">
                    {notifications.map((n, i) => {
                      const item = n as { id?: string; title?: string; message?: string; isRead?: boolean };
                      return (
                        <li key={item.id ?? i} className={`border-b border-rule px-3 py-2 last:border-0 ${item.isRead ? 'opacity-60' : ''}`}>
                          <p className="text-[14px] font-semibold leading-snug text-ink">{item.title || item.message}</p>
                          {item.title && item.message && <p className="mt-0.5 text-[14px] leading-snug text-muted">{item.message}</p>}
                        </li>
                      );
                    })}
                    {hasMore && (
                      <li>
                        <button
                          type="button"
                          onClick={loadMore}
                          disabled={loadingMore}
                          className="min-h-11 w-full px-3 text-[14px] font-semibold text-action hover:bg-canvas disabled:opacity-60"
                        >
                          {loadingMore ? t('common.loading', 'Loading…') : t('common.loadMore', 'Load more')}
                        </button>
                      </li>
                    )}
                  </ul>
                ) : (
                  <p className="px-3 py-6 text-center text-[14px] text-muted">{t('common.noNotifications', 'No notifications')}</p>
                )}
              </div>
            )}
          </div>

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setShowProfile((v) => !v)}
              className="flex min-h-11 items-center gap-2 rounded-control p-1 pr-1.5 transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
              aria-expanded={showProfile}
              aria-label={`${fullName}, ${roleLabel}`}
            >
              <span className="hidden text-right sm:block">
                <span className="block max-w-[150px] truncate text-[14px] font-semibold leading-tight text-ink">{fullName}</span>
                <span className="block text-[12px] leading-tight text-muted">{roleLabel}</span>
              </span>
              <span aria-hidden className="font-display grid h-8 w-8 place-items-center rounded-full bg-action text-[12px] italic text-white">
                {initials}
              </span>
            </button>
            {showProfile && (
              <div className="absolute right-0 z-50 mt-1.5 w-[248px] overflow-hidden rounded-tile border border-rule bg-tile py-1 shadow-[0_10px_30px_-14px_rgba(27,33,28,0.35)]">
                <div className="border-b border-rule px-3 py-2.5">
                  <p className="truncate text-[14px] font-semibold text-ink">{fullName}</p>
                  <p className="truncate text-[12px] text-muted">{user?.email}</p>
                </div>
                <Link
                  href={profileHref}
                  onClick={() => setShowProfile(false)}
                  className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-[14px] text-ink transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action"
                >
                  <UserCircleIcon className="h-4 w-4 text-muted" aria-hidden />
                  <span>{isSuper ? t('common.profile', 'Profile') : t('sysAdmin.nav.settings', 'Settings')}</span>
                </Link>
                <div className="mt-1 border-t border-rule pt-1">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-[14px] text-alert transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action"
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
