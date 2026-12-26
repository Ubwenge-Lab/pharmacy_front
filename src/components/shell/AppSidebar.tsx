'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ComponentType, KeyboardEvent as ReactKeyboardEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRightOnRectangleIcon,
  ChevronDoubleLeftIcon,
  ChevronDoubleRightIcon,
  Bars3Icon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { BrandMark } from '@/components/brand/BrandMark';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import { useTranslation } from 'react-i18next';

/**
 * The one sidebar every portal uses.
 *
 * Expanded: 240px, icon + label, grouped under small-caps headings.
 * Collapsed (desktop only, remembered by the shell): 64px icon rail with tooltips.
 * Below 1024px it is an off-canvas drawer with a focus trap, Escape to close and
 * focus returned to the menu button.
 *
 * Portals differ only in the data they pass in; nothing here knows about roles.
 */

export type NavIcon = ComponentType<{ className?: string }>;

export interface NavItem {
  href: string;
  label: string;
  icon: NavIcon;
  /** Small trailing marker, e.g. an unread count or a lock. */
  badge?: string | number;
}

export interface NavGroup {
  title?: string;
  items: NavItem[];
}

export interface SidebarIdentity {
  name: string;
  subtitle?: string;
  initials?: string;
}

export interface AppSidebarProps {
  portalLabel: string;
  homeHref: string;
  groups: NavGroup[];
  identity: SidebarIdentity;
  onSignOut: () => void;
  signOutLabel?: string;
  open?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

const ring = 'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action';

function initialsOf(name: string, given?: string) {
  if (given) return given;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const two = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
  return (two || 'U').toUpperCase();
}

export default function AppSidebar({
  portalLabel,
  homeHref,
  groups,
  identity,
  onSignOut,
  signOutLabel,
  open = false,
  onClose,
  collapsed = false,
  onToggleCollapse,
}: AppSidebarProps) {
  const { t } = useTranslation();
  const signOutLabelText = signOutLabel ?? t('lfAppSidebar.signOut', 'Sign out');
  const pathname = usePathname() ?? '';
  const asideRef = useRef<HTMLElement>(null);
  const [tip, setTip] = useState<{ label: string; top: number } | null>(null);

  const visibleGroups = groups.filter((g) => g.items.length > 0);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  // Drawer behaviour: move focus in, trap Tab, close on Escape, hand focus back.
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const first = asideRef.current?.querySelector<HTMLElement>('[data-autofocus]');
    first?.focus();
    return () => previous?.focus?.();
  }, [open]);

  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      if (!open) return;
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose?.();
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = Array.from(asideRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter(
        (n) => n.offsetParent !== null,
      );
      if (nodes.length === 0) return;
      const firstNode = nodes[0];
      const lastNode = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === firstNode) {
        event.preventDefault();
        lastNode.focus();
      } else if (!event.shiftKey && document.activeElement === lastNode) {
        event.preventDefault();
        firstNode.focus();
      }
    },
    [open, onClose],
  );

  // Never leave the drawer open when the viewport grows into the fixed layout.
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = () => mq.matches && onClose?.();
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, [open, onClose]);

  const showTip = (label: string, el: HTMLElement) => {
    if (!collapsed) return;
    const rect = el.getBoundingClientRect();
    setTip({ label, top: rect.top + rect.height / 2 });
  };
  const hideTip = () => setTip(null);

  const rowBase = `relative flex min-h-[44px] w-full items-center gap-3 rounded-control px-3 py-1.5 text-[14px] transition-colors duration-[120ms] lg:min-h-[40px] ${ring}`;
  const rowRail = collapsed ? 'lg:justify-center lg:px-0' : '';
  const hideWhenRail = collapsed ? 'lg:hidden' : '';

  return (
    <>
      {open && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          className="fixed inset-0 z-40 bg-ink/40 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        ref={asideRef}
        onKeyDown={onKeyDown}
        aria-label={t('shared.portallabelNavigation', { defaultValue: '{{portalLabel}} navigation', portalLabel })}
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
        className={`app-side fixed inset-y-0 left-0 z-50 flex flex-col overflow-hidden border-r border-rule bg-tile ${
          collapsed ? 'is-collapsed' : ''
        } ${open ? 'translate-x-0 shadow-xl lg:shadow-none' : 'max-lg:invisible -translate-x-full lg:translate-x-0'}`}
      >
        {/* Logo lockup: the mark never moves; the wordmark only exists when there is room. */}
        <div className={`flex h-[60px] shrink-0 items-center gap-2 border-b border-rule ${collapsed ? 'lg:justify-center lg:px-0' : ''} px-3`}>
          <Link
            href={homeHref}
            onClick={onClose}
            aria-label={`E-Vuze ${portalLabel}`}
            className={`flex min-w-0 items-center gap-2.5 rounded-control ${ring}`}
          >
            <BrandMark plate className="h-8 w-8 shrink-0 rounded-[8px]" />
            <span className={`min-w-0 leading-none ${hideWhenRail}`}>
              <span className="block truncate font-display text-[17px] tracking-[-0.01em] text-ink">E-Vuze</span>
              <span className="mt-1 block break-words text-[12px] font-semibold uppercase tracking-[0.14em] text-muted">
                {portalLabel}
              </span>
            </span>
          </Link>
          <button
            type="button"
            data-autofocus
            onClick={onClose}
            aria-label={t('shared.closeMenu', 'Close menu')}
            className={`ml-auto grid h-11 w-11 shrink-0 place-items-center rounded-control text-muted hover:bg-canvas hover:text-ink lg:hidden ${ring}`}
          >
            <XMarkIcon className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <nav aria-label={t('shared.portallabelSections', { defaultValue: '{{portalLabel}} sections', portalLabel })} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 py-3">
          {visibleGroups.map((group, gi) => (
            <div key={group.title ?? gi} className={gi === 0 ? '' : 'mt-4'}>
              {group.title && (
                <p
                  className={`px-3 pb-1.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-muted ${hideWhenRail}`}
                >
                  {group.title}
                </p>
              )}
              {gi > 0 && collapsed && <div className="mx-3 mb-2 hidden border-t border-rule lg:block" aria-hidden />}
              <ul className="space-y-0.5">
                {group.items.map(({ href, label, icon: Icon, badge }) => {
                  const active = isActive(href);
                  return (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={onClose}
                        aria-current={active ? 'page' : undefined}
                        aria-label={collapsed ? label : undefined}
                        onMouseEnter={(e) => showTip(label, e.currentTarget)}
                        onMouseLeave={hideTip}
                        onFocus={(e) => showTip(label, e.currentTarget)}
                        onBlur={hideTip}
                        className={`ev-navlink ${rowBase} ${rowRail} ${
                          active ? 'bg-wash font-semibold text-action' : 'text-muted hover:bg-canvas hover:text-ink'
                        }`}
                      >
                        <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                        <span className={`min-w-0 flex-1 break-words leading-tight ${hideWhenRail}`}>{label}</span>
                        {badge !== undefined && badge !== '' && (
                          <span
                            className={`ml-auto shrink-0 rounded-full bg-accent-wash px-1.5 text-[14px] font-semibold leading-[18px] text-alert ${hideWhenRail}`}
                          >
                            {badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-rule p-2">
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? t('shared.expandSidebar', 'Expand sidebar') : t('shared.collapseSidebar', 'Collapse sidebar')}
              aria-expanded={!collapsed}
              onMouseEnter={(e) => showTip(t('lfAppSidebar.expandSidebar', 'Expand sidebar'), e.currentTarget)}
              onMouseLeave={hideTip}
              onFocus={(e) => showTip(t('lfAppSidebar.expandSidebar', 'Expand sidebar'), e.currentTarget)}
              onBlur={hideTip}
              className={`${rowBase} ${rowRail} mb-1 hidden text-muted hover:bg-canvas hover:text-ink lg:flex`}
            >
              {collapsed ? (
                <ChevronDoubleRightIcon className="h-[18px] w-[18px] shrink-0" aria-hidden />
              ) : (
                <>
                  <ChevronDoubleLeftIcon className="h-[18px] w-[18px] shrink-0" aria-hidden />
                  <span>{t('shared.collapse', 'Collapse')}</span>
                </>
              )}
            </button>
          )}

          {/* On phones the top bar has no room for the switcher, so it lives in the menu (one tap away). */}
          <div className="flex items-center justify-between px-1.5 sm:hidden">
            <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">
              {t('common.language', 'Language')}
            </span>
            <div className="text-ink">
              <LanguageSwitcher touch />
            </div>
          </div>

          <div className={`flex items-center gap-2.5 px-1.5 py-1.5 ${collapsed ? 'lg:flex-col lg:px-0' : ''}`}>
            <span
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-wash text-[12px] font-semibold text-action"
              aria-hidden
            >
              {initialsOf(identity.name, identity.initials)}
            </span>
            <div className={`min-w-0 flex-1 ${hideWhenRail}`}>
              <p className="truncate text-[14px] font-semibold leading-tight text-ink">{identity.name}</p>
              {identity.subtitle && <p className="break-words text-[12px] leading-tight text-muted">{identity.subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onSignOut}
              aria-label={signOutLabelText}
              onMouseEnter={(e) => showTip(signOutLabelText, e.currentTarget)}
              onMouseLeave={hideTip}
              onFocus={(e) => showTip(signOutLabelText, e.currentTarget)}
              onBlur={hideTip}
              className={`grid h-11 w-11 shrink-0 place-items-center rounded-control text-muted hover:bg-canvas hover:text-alert lg:h-10 lg:w-10 ${ring}`}
            >
              <ArrowRightOnRectangleIcon className="h-[18px] w-[18px]" aria-hidden />
            </button>
          </div>
        </div>

      </aside>

      {collapsed && tip && (
        <span
          role="tooltip"
          style={{ top: tip.top }}
          className="pointer-events-none fixed left-[72px] z-[60] hidden -translate-y-1/2 whitespace-nowrap rounded-control bg-ink px-2.5 py-1.5 text-[14px] text-canvas shadow-lg lg:block"
        >
          {tip.label}
        </span>
      )}
    </>
  );
}

/** The 44px button every top bar uses to open the drawer below 1024px. */
export function MenuButton({ onClick, className = '' }: { onClick?: () => void; className?: string }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t('shared.openMenu', 'Open menu')}
      aria-haspopup="dialog"
      className={`-ml-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-control text-muted transition-colors hover:bg-canvas hover:text-ink lg:hidden ${ring} ${className}`}
    >
      <Bars3Icon className="h-5 w-5" aria-hidden />
    </button>
  );
}
