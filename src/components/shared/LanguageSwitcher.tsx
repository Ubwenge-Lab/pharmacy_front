// frontend/src/components/shared/LanguageSwitcher.tsx

'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export default function LanguageSwitcher() {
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
    const savedLang = localStorage.getItem('language');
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
              disabled
              className="px-2 py-1 text-sm font-semibold text-gray-400 dark:text-gray-500 cursor-default"
            >
              {lang.name}
            </button>
            {index < languages.length - 1 && (
              <span className="text-gray-300 dark:text-gray-600">|</span>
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
            onClick={() => changeLanguage(lang.code)}
            aria-current={i18n.language === lang.code ? 'true' : undefined}
            className={`px-1.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] transition-opacity ${
              i18n.language === lang.code ? 'opacity-100' : 'opacity-50 hover:opacity-90'
            }`}
          >
            {lang.name}
          </button>
          {index < languages.length - 1 && <span className="opacity-25">|</span>}
        </div>
      ))}
    </div>
  );
}