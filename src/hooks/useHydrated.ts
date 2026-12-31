import { useMemo, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';

const subscribe = () => () => {};

/**
 * False while the server HTML is being hydrated, true afterwards (and always true in a plain client render).
 * The language is read from the browser before the first client render, so a screen that shows translated text
 * and is also pre-rendered on the server would otherwise hydrate English HTML with French text (React error 418).
 * Rendering the translated part only once this is true avoids the mismatch.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}

/**
 * `t` for pre-rendered public pages: English until hydration is done, then the chosen language.
 * Returns `lang` too (the code that `t` is using).
 */
export function useStaticT() {
  const { t, i18n } = useTranslation();
  const hydrated = useHydrated();
  const en = useMemo(() => (typeof i18n.getFixedT === 'function' ? i18n.getFixedT('en') : t), [i18n, t]);
  const lang = hydrated ? (i18n.resolvedLanguage || i18n.language || 'en').slice(0, 2) : 'en';
  // Until hydration, `i18n.language` also reads English so language-dependent rendering matches the server HTML.
  const view = useMemo(() => Object.create(i18n, { language: { value: 'en' }, resolvedLanguage: { value: 'en' } }) as typeof i18n, [i18n]);
  return { t: hydrated ? t : en, i18n: hydrated ? i18n : view, lang, hydrated };
}
