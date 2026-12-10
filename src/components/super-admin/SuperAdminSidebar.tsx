'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/components/ui';
import { BrandMark } from '@/components/brand/BrandMark';
import {
  Squares2X2Icon,
  BuildingStorefrontIcon,
  UserGroupIcon,
  ChartBarIcon,
  BellIcon,
  UserCircleIcon,
  XMarkIcon,
  MapPinIcon,
  ArrowRightOnRectangleIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';

interface SuperAdminSidebarProps {
  open?: boolean;
  onClose?: () => void;
  onOpenSupport?: () => void;
}

export default function SuperAdminSidebar({ open = false, onClose }: SuperAdminSidebarProps) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  const navigation = [
    { name: t('superAdmin.dashboard'), href: '/super-admin/dashboard', icon: Squares2X2Icon },
    { name: t('superAdmin.pharmacies'), href: '/super-admin/pharmacies', icon: BuildingStorefrontIcon },
    { name: t('superAdmin.patients'), href: '/super-admin/patients', icon: UserGroupIcon },
    { name: t('superAdmin.analytics'), href: '/super-admin/analytics', icon: ChartBarIcon },
    { name: t('superAdmin.pharmacyMap'), href: '/super-admin/map', icon: MapPinIcon },
    { name: t('superAdmin.audit.title'), href: '/super-admin/audit', icon: ShieldCheckIcon },
    { name: t('common.notifications'), href: '/super-admin/notifications', icon: BellIcon },
    { name: t('common.profile'), href: '/super-admin/profile', icon: UserCircleIcon },
  ];

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  return (
    <aside
      className={cn(
        'fixed inset-y-0 left-0 z-40 flex w-[236px] flex-col border-r border-rule bg-tile',
        'transition-transform duration-200 ease-out',
        open ? 'translate-x-0' : '-translate-x-full',
        'lg:sticky lg:top-0 lg:min-h-screen lg:translate-x-0 lg:self-start',
      )}
    >
      {/* Brand — type-led mark until there is a real vector logo */}
      <div className="flex items-center gap-2.5 px-4 pb-3.5 pt-4">
        <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] bg-action text-white">
          <BrandMark className="h-[17px] w-[17px]" />
        </span>
        <div className="min-w-0 leading-none">
          <div className="font-display truncate text-[16.5px] tracking-[-0.01em] text-ink">E·Vuze</div>
          <div className="mt-1 text-[8.5px] font-semibold uppercase tracking-[0.16em] text-muted">
            {t('superAdmin.portal')}
          </div>
        </div>
        <button
          onClick={onClose}
          className="ml-auto grid h-8 w-8 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink lg:hidden"
          aria-label="Close sidebar"
        >
          <XMarkIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-2.5 pb-2" aria-label="Main">
        <ul className="space-y-0.5">
          {navigation.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onClose}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-[36px] items-center gap-2.5 rounded-control px-2.5 text-[12.5px] transition-colors',
                    'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action',
                    isActive
                      ? 'bg-accent-wash font-semibold text-action'
                      : 'text-muted hover:bg-canvas hover:text-ink',
                  )}
                >
                  <Icon
                    className={cn('h-4 w-4 shrink-0', isActive ? 'text-action' : 'text-muted')}
                    aria-hidden
                  />
                  <span className="truncate">{item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* Footer */}
      <div className="border-t border-rule p-2.5">
        <button
          onClick={handleLogout}
          className="flex min-h-[36px] w-full items-center gap-2.5 rounded-control px-2.5 text-[12.5px] text-muted transition-colors hover:bg-canvas hover:text-alert focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
        >
          <ArrowRightOnRectangleIcon className="h-4 w-4 shrink-0" aria-hidden />
          <span>{t('common.logout')}</span>
        </button>
      </div>
    </aside>
  );
}
