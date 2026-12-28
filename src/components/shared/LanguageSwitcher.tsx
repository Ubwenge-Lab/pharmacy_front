// frontend/src/components/shared/LanguageSwitcher.tsx

'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher({ touch = false, tone = 'light' }: { touch?: boolean; tone?: 'light' | 'dark' }) {
  // `dark` is for the forest band on the auth pages: cream text instead of ink and muted.
  const dark = tone === 'dark';
  const { i18n } = useTranslation();
  const [mounted, setMounted] = useState(false);

  const languages = [
    { code: 'en', name: 'EN' },
    { code: 'fr', name: 'FR' },
    { code: 'rw', name: 'RW' }
  ];

  const changeLanguage = (langCode: string) => {
    i18n.changeLanguage(langCode);
    localStorage.setItem('language', langCode);
  };

  // Load saved language and set mounted on client
  useEffect(() => {
    setMounted(true);
    // The detector already chose from 'i18nextLng' (set by every switcher in the app). Only fall back to the
    // older 'language' key when that one is missing, so a stale value cannot override the user's latest choice.
    const savedLang = localStorage.getItem('i18nextLng') ? null : localStorage.getItem('language');
    if (savedLang && ['en', 'fr', 'rw'].includes(savedLang)) {
      i18n.changeLanguage(savedLang);
    }
  }, [i18n]);

  if (!mounted) {
    return (
      <div className="flex items-center gap-1">
        {languages.map((lang, index) => (
          <div key={lang.code} className="flex items-center">
            <button
              type="button"
              disabled
              className="px-2 py-1 text-sm font-semibold text-muted cursor-default"
            >
              {lang.name}
            </button>
            {index < languages.length - 1 && (
              <span className="text-muted">|</span>
            )}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-center">
      {languages.map((lang, index) => (
        <div key={lang.code} className="flex items-center">
          <button
            type="button"
            onClick={() => changeLanguage(lang.code)}
            aria-current={i18n.language === lang.code ? 'true' : undefined}
            className={`${touch ? 'min-h-[48px] min-w-[44px] px-2 text-[14px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-action' : 'px-1.5 py-1 text-[12px]'} font-semibold uppercase tracking-[0.08em] transition-opacity ${
              i18n.language === lang.code
                ? `${dark ? 'text-on-invert' : 'text-ink'} underline decoration-brass decoration-2 underline-offset-[6px]`
                : dark
                  ? 'text-on-invert/75 hover:text-on-invert'
                  : 'text-muted hover:text-ink'
            }`}
          >
            {lang.name}
          </button>
          {index < languages.length - 1 && <span className={`opacity-25 ${dark ? 'text-on-invert' : ''}`}>|</span>}
        </div>
      ))}
    </div>
  );
}