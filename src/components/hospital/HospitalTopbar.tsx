'use client';

import { MenuButton } from '@/components/shell/AppSidebar';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '@/lib/i18n';
import HelpButton from '@/components/help/HelpButton';
import { useTranslation } from 'react-i18next';
import { hospitalRoleCaption } from '@/lib/hospital';

interface Props {
  userName: string;
  roleLabel: string;
  hospitalName: string;
  onMenuClick?: () => void;
  /** The role's existing notifications page. Without one there is nothing to open, so no bell is drawn. */
  notificationsHref?: string;
}

export default function HospitalTopbar({ userName, roleLabel, hospitalName, onMenuClick, notificationsHref }: Props) {
  const { t, i18n } = useTranslation();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const changeLanguage = (code: string) => {
    i18n.changeLanguage(code);
    localStorage.setItem('i18nextLng', code);
  };

  const initials = userName
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <header className="sticky top-0 z-30 h-14 bg-tile border-b border-rule flex items-center justify-between px-4 lg:px-6">
      {/* Left: menu + hospital name */}
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <MenuButton onClick={onMenuClick} />
        <div className="min-w-0">
          {/* Long names wrap to two lines on phones instead of being cut off. */}
          <p className="line-clamp-2 text-[14px] font-semibold leading-tight sm:line-clamp-1 sm:text-base" style={{ color: 'var(--color-action-press)' }} title={hospitalName}>{hospitalName}</p>
          <p className="text-xs text-muted hidden sm:block">{hospitalRoleCaption(t, roleLabel)}</p>
        </div>
      </div>

      {/* Right: langs + bell + avatar — shrink-0 so it never gets squeezed */}
      <div className="flex items-center gap-3 shrink-0 ml-3">
        <div className="hidden sm:flex items-center gap-1">
          {SUPPORTED_LANGUAGES.map((lang, i) => (
            <span key={lang.code} className="flex items-center">
              <button
                onClick={() => changeLanguage(lang.code)}
                className={`text-sm font-medium px-0.5 ${mounted && i18n.language === lang.code ? 'text-ink font-semibold' : 'text-muted hover:text-ink'}`}
              >
                {lang.label}
              </button>
              {i < SUPPORTED_LANGUAGES.length - 1 && <span className="text-muted mx-1">|</span>}
            </span>
          ))}
        </div>

        <HelpButton role="hospital" />

        {notificationsHref && (
          <Link
            href={notificationsHref}
            aria-label={t('common.notifications', 'Notifications')}
            className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-action"
          >
            <Bell size={18} className="text-muted" aria-hidden />
          </Link>
        )}

        <div className="flex items-center gap-2">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center bg-action text-white text-white text-sm font-semibold shrink-0"
            style={{ backgroundColor: 'bg-action' }}
          >
            {initials}
          </div>
          <div className="hidden md:block">
            <p className="text-sm font-semibold text-ink">{userName}</p>
            <p className="text-xs text-muted">{hospitalRoleCaption(t, roleLabel)}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
