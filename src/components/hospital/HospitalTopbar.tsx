'use client';

import { useState, useEffect } from 'react';
import { Bell, Menu } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '@/lib/i18n';
import { useTranslation } from 'react-i18next';

interface Props {
  userName: string;
  roleLabel: string;
  hospitalName: string;
  onMenuClick?: () => void;
}

export default function HospitalTopbar({ userName, roleLabel, hospitalName, onMenuClick }: Props) {
  const { i18n } = useTranslation();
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
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-control hover:bg-canvas transition-colors shrink-0"
          aria-label="Open sidebar"
        >
          <Menu size={18} className="text-muted" />
        </button>
        <div className="min-w-0">
          <p className="text-base font-semibold truncate" style={{ color: 'var(--color-action-press)' }}>{hospitalName}</p>
          <p className="text-xs text-muted hidden sm:block">{roleLabel}</p>
        </div>
      </div>

      {/* Right: langs + bell + avatar — shrink-0 so it never gets squeezed */}
      <div className="flex items-center gap-3 shrink-0 ml-3">
        <div className="hidden md:flex items-center gap-1">
          {SUPPORTED_LANGUAGES.map((lang, i) => (
            <span key={lang.code} className="flex items-center">
              <button
                onClick={() => changeLanguage(lang.code)}
                className={`text-sm font-medium px-0.5 ${mounted && i18n.language === lang.code ? 'text-ink font-semibold' : 'text-muted hover:text-ink'}`}
              >
                {lang.label}
              </button>
              {i < SUPPORTED_LANGUAGES.length - 1 && <span className="text-muted/60 mx-1">|</span>}
            </span>
          ))}
        </div>

        <button className="relative p-2 rounded-full hover:bg-canvas shrink-0" aria-label="Notifications">
          <Bell size={18} className="text-muted" />
        </button>

        <div className="flex items-center gap-2">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center bg-action text-white text-white text-sm font-semibold shrink-0"
            style={{ backgroundColor: 'bg-action' }}
          >
            {initials}
          </div>
          <div className="hidden md:block">
            <p className="text-sm font-semibold text-ink">{userName}</p>
            <p className="text-xs text-muted">{roleLabel}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
