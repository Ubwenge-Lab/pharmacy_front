import { useSyncExternalStore } from 'react';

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
