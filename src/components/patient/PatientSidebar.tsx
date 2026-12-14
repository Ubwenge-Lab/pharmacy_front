// src/components/patient/PatientSidebar.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Squares2X2Icon,
  MagnifyingGlassIcon,
  MapPinIcon,
  ShoppingCartIcon,
  ClipboardDocumentListIcon,
  BellIcon,
  UserCircleIcon,
  ChatBubbleLeftRightIcon,
  ArrowRightOnRectangleIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { useAuth } from '@/context/AuthContext';

/**
 * Patient sidebar — same frame as staff and hospital: 236px labelled, 64px rail,
 * grouped nav, identity and sign-out in the footer.
 *
 * The patient area previously used a 216px flat list with a truncated label
 * ("Find Pharmacy and Me…"), which is why it read as a different product.
 */

interface PatientSidebarProps {
  open?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

type Item = { href: string; label: string; icon: typeof Squares2X2Icon };

export default function PatientSidebar({ open = false, onClose, collapsed = false, onToggleCollapse }: PatientSidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const groups: { title: string; items: Item[] }[] = [
    {
      title: 'Overview',
      items: [{ href: '/patient/dashboard', label: 'Dashboard', icon: Squares2X2Icon }],
    },
    {
      title: 'Care',
      items: [
        { href: '/patient/find', label: 'Find medicine', icon: MagnifyingGlassIcon },
        { href: '/patient/search', label: 'Pharmacies', icon: MapPinIcon },
        { href: '/patient/orders', label: 'Orders', icon: ClipboardDocumentListIcon },
        { href: '/patient/cart', label: 'Cart', icon: ShoppingCartIcon },
        { href: '/patient/messages', label: 'Messages', icon: ChatBubbleLeftRightIcon },
      ],
    },
    {
      title: 'Account',
      items: [
        { href: '/patient/notifications', label: 'Notifications', icon: BellIcon },
        { href: '/patient/profile', label: 'Profile', icon: UserCircleIcon },
      ],
    },
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const initials = `${user?.profile?.firstName?.charAt(0) ?? ''}${user?.profile?.lastName?.charAt(0) ?? ''}` || 'U';

  return (
    <>
      {open && <button className="fixed inset-0 z-40 bg-ink/30 lg:hidden" aria-label="Close menu" onClick={onClose} />}

      <aside
        className={`app-side fixed inset-y-0 left-0 z-50 flex flex-col border-r border-rule bg-tile ${
          open ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 ${collapsed ? 'is-collapsed' : ''}`}
      >
        <div className="flex h-[54px] shrink-0 items-center gap-2 border-b border-rule px-3">
          <Link href="/patient/dashboard" className="flex min-w-0 items-center gap-2">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[6px] bg-action text-[11px] font-semibold text-white">E</span>
            <span className="rail-label min-w-0">
              <span className="block font-display text-[14px] leading-tight tracking-[-0.01em] text-ink">E-Vuze</span>
              <span className="block text-[8px] uppercase tracking-[0.14em] text-muted">Patient portal</span>
            </span>
          </Link>
          <button onClick={onClose} className="ml-auto rounded-control p-1 text-muted lg:hidden" aria-label="Close menu">
            <XMarkIcon className="h-4 w-4" />
          </button>
          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              className="rail-toggle hidden rounded-control p-1 text-muted hover:text-ink lg:grid"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronDoubleRightIcon className="h-3.5 w-3.5" /> : <ChevronDoubleLeftIcon className="h-3.5 w-3.5" />}
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-2 py-3">
          {groups.map((group) => (
            <div key={group.title} className="mb-3">
              <p className="rail-label px-2 pb-1 text-[8px] font-semibold uppercase tracking-[0.16em] text-muted">{group.title}</p>
              {group.items.map(({ href, label, icon: Icon }) => {
                const active = isActive(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={onClose}
                    aria-current={active ? 'page' : undefined}
                    className={`mb-0.5 flex h-8 items-center gap-2 rounded-control px-2 text-[11.5px] ${
                      active ? 'bg-wash font-semibold text-action' : 'text-muted hover:bg-canvas hover:text-ink'
                    }`}
                    title={label}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden />
                    <span className="rail-label truncate">{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-rule p-2">
          <div className="flex items-center gap-2 px-1 py-1">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-wash text-[9px] font-semibold uppercase text-action">
              {initials}
            </span>
            <div className="rail-label min-w-0 flex-1">
              <p className="truncate text-[11px] font-semibold text-ink">
                {[user?.profile?.firstName, user?.profile?.lastName].filter(Boolean).join(' ') || 'Patient'}
              </p>
              <p className="truncate text-[9px] text-muted">Patient</p>
            </div>
            <button
              onClick={() => logout()}
              className="rail-label rounded-control p-1 text-muted hover:text-ink"
              aria-label="Sign out"
              title="Sign out"
            >
              <ArrowRightOnRectangleIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
