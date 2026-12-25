import i18next from 'i18next';
import { timeLang, type TimeLang } from '@/lib/time';

/**
 * Translation for module-level helpers that run outside React components.
 * They are called while rendering, so the component's own useTranslation() subscription
 * already re-renders them on a language change. Falls back to the English default when
 * i18next is not initialised (unit tests, server render before init).
 */
export function tr(key: string, fallback: string, vars?: Record<string, unknown>): string {
  if (!i18next.isInitialized) return fallback.replace(/\{\{(\w+)\}\}/g, (_m, k: string) => String(vars?.[k] ?? ''));
  return String(i18next.t(key, { defaultValue: fallback, ...(vars ?? {}) }));
}

/** Current UI language as 'en' | 'fr' | 'rw'. */
export function uiLang(): TimeLang {
  return timeLang(i18next.language);
}

/** Intl locale for toLocaleDateString and friends, following the UI language. */
export function intlLocale(): string {
  const l = uiLang();
  return l === 'fr' ? 'fr-FR' : l === 'rw' ? 'rw-RW' : 'en-GB';
}
