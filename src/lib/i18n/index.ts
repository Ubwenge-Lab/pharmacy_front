// src/lib/i18n/index.ts
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

import { en } from './en';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'fr', label: 'FR', name: 'Français' },
  { code: 'rw', label: 'RW', name: 'Kinyarwanda' },
];

// Only English (the fallback) ships in the main bundle. French and Kinyarwanda are
// separate chunks fetched when that language is first needed (~110 KB raw each).
const lazyBundles = {
  type: 'backend' as const,
  init() {},
  read(language: string, _namespace: string, callback: (err: unknown, data?: object) => void) {
    const lang = language.split('-')[0];
    if (lang === 'fr') import('./fr').then((m) => callback(null, m.fr), (e) => callback(e));
    else if (lang === 'rw') import('./rw').then((m) => callback(null, m.rw), (e) => callback(e));
    else callback(null, {});
  },
};

i18n
  .use(lazyBundles)
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: { en: { translation: en } },
    partialBundledLanguages: true,
    supportedLngs: ['en', 'fr', 'rw'],
    nonExplicitSupportedLngs: true,
    load: 'languageOnly',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
    },
  });

// Two switchers wrote two different keys ('language' by LanguageSwitcher, 'i18nextLng' by the detector and the
// portal switchers), so a language chosen inside the app could be undone by a stale 'language' on public pages
// such as /how-it-works. Whatever the language becomes, keep both keys in step.
if (typeof window !== 'undefined') {
  i18n.on('languageChanged', (lng: string) => {
    const code = (lng || '').split('-')[0];
    if (!['en', 'fr', 'rw'].includes(code)) return;
    try {
      localStorage.setItem('language', code);
    } catch {
      /* storage blocked: the language still applies for this visit */
    }
  });
}

export default i18n;

// 
// Re-export individual translation objects for
// cases where direct typing/autocomplete is needed
// 
export type TranslationKeys = typeof en;