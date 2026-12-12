'use client';

/**
 * The patient frame: a bottom tab bar on phones, a slim rail on desktop.
 *
 * The old frame was a 16:9 sidebar with a gradient topbar: on a 390px screen it
 * cost a tap to open, covered the page when open, and took a fixed 256px away
 * from every page at 1024px for six links. Six destinations is exactly what a
 * bottom bar is for, so phones get thumb-reach and desktop gets a 200px rail
 * that shows the same order.
 *
 * The bar is fixed, so it reserves its own height below (pb-…) and follows the
 * iOS home indicator with env(safe-area-inset-bottom).
 */

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import {
  HomeIcon,
  MagnifyingGlassIcon,
  ShoppingCartIcon,
  ClipboardDocumentListIcon,
  BellIcon,
  UserCircleIcon,
  ArrowRightOnRectangleIcon,
} from '@heroicons/react/24/outline';
import { useCart } from '@/context/CartContext';
import { useUnreadNotifications } from '@/hooks/useUnreadNotifications';
import { cn } from '@/components/ui';
import SupportButton from '@/components/patient/SupportButton';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';

const DESTINATIONS = [
  { id: 'dashboard', nameKey: 'patient.dashboard', href: '/patient/dashboard', icon: HomeIcon },
  { id: 'search', nameKey: 'patient.findPharmacyAndMedicine', href: '/patient/search', icon: MagnifyingGlassIcon },
  { id: 'cart', nameKey: 'cart.title', href: '/patient/cart', icon: ShoppingCartIcon },
  { id: 'orders', nameKey: 'patient.myOrders', href: '/patient/orders', icon: ClipboardDocumentListIcon },
  { id: 'notifications', nameKey: 'common.notifications', href: '/patient/notifications', icon: BellIcon },
  { id: 'profile', nameKey: 'patient.myProfile', href: '/patient/profile', icon: UserCircleIcon },
] as const;

/** search and medications are one destination; the tab lights on both. */
const SHORTCUTS: Record<string, string> = {
  'patient.portal': 'portal',
  'patient.findPharmacyAndMedicine': 'Find medicine',
  'patient.myOrders': 'Orders',
  'common.notifications': 'Alerts',
  'patient.myProfile': 'Profile',
  'cart.title': 'Cart',
  'patient.dashboard': 'Home',
};

function shortLabel(t: (k: string) => string, key: string) {
  const label = t(key);
  return label && label !== key ? label : (SHORTCUTS[key] ?? key);
}

export function PatientNav({ variant }: { variant: 'rail' | 'tabs' }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const { getItemCount } = useCart();
  const { unreadCount } = useUnreadNotifications('patient');
  // Both hooks lived inside the `variant === 'rail'` branch, so the number of
  // hooks called changed with the prop. Hoisted here.
  const { user, logout } = useAuth();
  const router = useRouter();
  const cartCount = getItemCount();

  const isActive = (href: string) =>
    pathname === href ||
    pathname.startsWith(href + '/') ||
    (href === '/patient/search' && pathname.startsWith('/patient/medications'));

  const badge = (id: string) =>
    id === 'cart' && cartCount > 0 ? cartCount : id === 'notifications' && unreadCount > 0 ? unreadCount : 0;

  if (variant === 'rail') {
    return (
      <nav aria-label={t('patient.portal') !== 'patient.portal' ? t('patient.portal') : 'Patient portal'} className="flex h-full flex-col">
        <Link href="/patient/dashboard" className="flex min-h-[64px] items-center gap-2.5 border-b border-rule px-4">
          <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-canvas">
            <Image src="/E-Vuze Logo.svg" alt="" width={24} height={24} className="object-contain" />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-[15px] leading-none text-ink">E-Vuze</span>
            <span className="mt-1 block truncate text-[10px] uppercase tracking-[0.12em] text-muted">
              {shortLabel(t, 'patient.portal') === 'portal' ? 'Patient portal' : shortLabel(t, 'patient.portal')}
            </span>
          </span>
        </Link>

        <ul className="flex-1 space-y-0.5 overflow-y-auto py-3">
          {DESTINATIONS.map(({ id, nameKey, href, icon: Icon }) => {
            const active = isActive(href);
            const count = badge(id);
            const label = shortLabel(t, nameKey);
            return (
              <li key={id}>
                <Link
                  href={href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'mx-2 flex min-h-11 items-center gap-2.5 rounded-control px-2.5 text-[12.5px] transition-colors',
                    active ? 'bg-wash font-semibold text-action-press' : 'text-muted hover:bg-canvas hover:text-ink',
                  )}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', active && 'text-action')} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{label}</span>
                  {count > 0 && (
                    <span className="shrink-0 rounded-full bg-action px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-white">
                      {count > 99 ? '99+' : count}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="border-t border-rule p-3">
          <button
            type="button"
            onClick={() => {
              logout();
              router.push('/login');
            }}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-control px-2.5 text-[12.5px] text-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <ArrowRightOnRectangleIcon className="h-4 w-4 shrink-0" aria-hidden />
            {t('common.logout') !== 'common.logout' ? t('common.logout') : 'Log out'}
          </button>
        </div>
      </nav>
    );
  }

  // Phone: a 6-item dock. Labels are 9.5px but every target is 44px tall.
  return (
    <nav
      aria-label={t('patient.portal') !== 'patient.portal' ? t('patient.portal') : 'Patient portal'}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-rule bg-tile pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-6">
        {DESTINATIONS.map(({ id, nameKey, href, icon: Icon }) => {
          const active = isActive(href);
          const count = badge(id);
          return (
            <li key={id}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative flex min-h-[52px] flex-col items-center justify-center gap-1 px-0.5 pb-1.5 pt-2',
                  'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action',
                  active ? 'text-action-press' : 'text-muted',
                )}
              >
                <span className="relative">
                  <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2 : 1.6} aria-hidden />
                  {count > 0 && (
                    <span className="absolute -right-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[9.5px] font-bold tabular-nums text-white">
                      {count > 9 ? '9+' : count}
                    </span>
                  )}
                </span>
                <span className={cn('max-w-full truncate text-[9.5px] leading-none', active ? 'font-semibold' : 'font-medium')}>
                  {shortLabel(t, nameKey)}
                </span>
                {active && <span aria-hidden className="absolute inset-x-3 top-0 h-0.5 rounded-b bg-action" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function PatientTopbar({ title }: { title?: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <header className="sticky top-0 z-20 flex min-h-14 items-center justify-between gap-3 border-b border-rule bg-canvas/90 px-4 backdrop-blur-sm lg:hidden">
      <Link href="/patient/dashboard" className="flex min-h-11 min-w-0 items-center gap-2">
        <Image src="/E-Vuze Logo.svg" alt="E-Vuze" width={22} height={22} className="shrink-0 object-contain" />
        <span className="truncate font-display text-[15px] leading-none text-ink">{title ?? 'E-Vuze'}</span>
      </Link>
      <div className="flex shrink-0 items-center gap-1">
        <SupportButton />
        <LanguageSwitcher />
      </div>
    </header>
  );
}

/** Page title block used by every patient screen: display face, one line of context. */
export function PageHeading({
  title,
  lede,
  action,
  className,
}: {
  title: string;
  lede?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-3', className)}>
      <div className="min-w-0">
        <h1 className="font-display text-[24px] leading-[1.15] tracking-[-0.02em] text-ink lg:text-[28px]">{title}</h1>
        {lede && <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{lede}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
