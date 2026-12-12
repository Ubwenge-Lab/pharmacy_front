'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import {
  HomeIcon, MagnifyingGlassIcon, ShoppingCartIcon,
  ClipboardDocumentListIcon, BellIcon, UserCircleIcon,
  ArrowRightOnRectangleIcon, XMarkIcon,
  ChevronDoubleLeftIcon, ChevronDoubleRightIcon,
} from '@heroicons/react/24/outline';
import Image from 'next/image';

const menuItems = [
  { id: 'dashboard', nameKey: 'patient.dashboard', href: '/patient/dashboard', icon: HomeIcon },
  { id: 'search', nameKey: 'patient.findPharmacyAndMedicine', href: '/patient/search', icon: MagnifyingGlassIcon },
  { id: 'cart', nameKey: 'cart.title', href: '/patient/cart', icon: ShoppingCartIcon },
  { id: 'orders', nameKey: 'patient.myOrders', href: '/patient/orders', icon: ClipboardDocumentListIcon },
  { id: 'notifications', nameKey: 'common.notifications', href: '/patient/notifications', icon: BellIcon },
  { id: 'profile', nameKey: 'patient.myProfile', href: '/patient/profile', icon: UserCircleIcon },
];

interface PatientSidebarProps {
  open?: boolean;
  onClose?: () => void;
  onOpenSupport?: () => void; // kept for layout compat
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

export default function PatientSidebar({ open = false, onClose, collapsed = false, onToggleCollapsed }: PatientSidebarProps) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();

  const handleLogout = () => { logout(); router.push('/login'); };
  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex flex-col w-64 transition-all duration-300 border-r border-rule bg-tile ${collapsed ? 'lg:w-20' : ''} ${open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
    >
      {/* Header */}
      <div className={`py-6 border-b border-rule flex items-center justify-between shrink-0 ${collapsed ? 'lg:flex-col lg:gap-3 lg:px-0 lg:justify-center' : 'px-6'}`}>
        <div className={collapsed ? 'lg:hidden' : ''}>
          <p className="font-display text-[20px] tracking-[-0.02em] text-ink">E-Vuze</p>
          <p className="mt-0.5 text-[11px] text-muted">{t('patient.portal')}</p>
        </div>
        {collapsed && (
          <div className="hidden h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-control border border-rule bg-tile lg:flex">
            <Image src="/E-Vuze Logo.svg" alt="E-Vuze" width={28} height={28} className="object-contain" />
          </div>
        )}
        <div className="flex items-center gap-1">
          <button onClick={onClose} className="lg:hidden rounded-control p-1 hover:bg-canvas" aria-label="Close sidebar">
            <XMarkIcon className="h-[18px] w-[18px] text-muted" />
          </button>
          <button
            onClick={onToggleCollapsed}
            className="hidden lg:flex rounded-control p-1.5 hover:bg-canvas"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronDoubleRightIcon className="h-[18px] w-[18px] text-muted" />
            ) : (
              <ChevronDoubleLeftIcon className="h-[18px] w-[18px] text-muted" />
            )}
          </button>
        </div>
      </div>

      {/* Nav */}
      <nav className={`flex-1 py-5 space-y-0.5 ${collapsed ? 'lg:px-2.5' : 'px-4'}`}>
        {menuItems.map(({ href, nameKey, icon: Icon }) => {
          const active = isActive(href);
          const label = t(nameKey);
          return (
            <Link key={href} href={href} onClick={onClose}
              title={collapsed ? label : undefined}
              className={`flex items-center gap-2.5 rounded-control px-3 py-2 text-[12.5px] transition-colors ${collapsed ? 'lg:justify-center lg:px-0' : ''} ${active ? 'bg-wash font-semibold text-action' : 'text-muted hover:bg-canvas hover:text-ink'}`}
            >
              <Icon className="w-[18px] h-[18px] shrink-0" />
              <span className={collapsed ? 'lg:hidden' : ''}>{label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer — logout */}
      <div className={`pb-5 shrink-0 ${collapsed ? 'lg:px-2.5' : 'px-4'}`}>
        <button
          onClick={handleLogout}
          title={collapsed ? t('common.logout') : undefined}
          className={`flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-[12.5px] text-muted transition-colors hover:bg-canvas hover:text-ink ${collapsed ? 'lg:justify-center lg:px-0' : ''}`}
        >
          <ArrowRightOnRectangleIcon className="w-[18px] h-[18px] shrink-0" />
          <span className={collapsed ? 'lg:hidden' : ''}>{t('common.logout')}</span>
        </button>
      </div>
    </aside>
  );
}
